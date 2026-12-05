#!/usr/bin/env bash
# Verifies the schema end-to-end on a throwaway local PostgreSQL database:
#   1. creates a fresh database
#   2. loads the Supabase auth stub (database/local/supabase-stub.sql)
#   3. applies every migration, the reference seeds and the demo seed twice
#      (idempotency), and checks that the demo purge leaves no demo rows
#   4. runs the database integration tests (tests/integration/database)
#
# Usage: ADMIN_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres npm run test:db
set -euo pipefail

ADMIN_URL="${ADMIN_DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/postgres}"
DB_NAME="${VERIFY_DB_NAME:-nashat_verify}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

# Build the target URL by swapping the database name in the admin URL.
TARGET_URL="$(node -e 'const u=new URL(process.argv[1]); u.pathname="/"+process.argv[2]; console.log(u.toString())' "$ADMIN_URL" "$DB_NAME")"

echo "→ recreating database $DB_NAME"
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 --quiet -c "drop database if exists $DB_NAME with (force)"
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 --quiet -c "create database $DB_NAME"

echo "→ loading Supabase stub"
psql "$TARGET_URL" -v ON_ERROR_STOP=1 --quiet -f "$ROOT_DIR/database/local/supabase-stub.sql"

DATABASE_URL="$TARGET_URL" bash "$ROOT_DIR/scripts/db/apply.sh" --seed --demo
echo "→ re-running seeds to prove idempotency"
for file in "$ROOT_DIR"/database/seeds/*.sql "$ROOT_DIR"/database/seeds/demo/[0-9]*.sql; do
  psql "$TARGET_URL" -v ON_ERROR_STOP=1 --quiet -f "$file"
done

echo "→ checking the demo purge (on a scratch copy)"
PURGE_DB="${DB_NAME}_purge"
PURGE_URL="$(node -e 'const u=new URL(process.argv[1]); u.pathname="/"+process.argv[2]; console.log(u.toString())' "$ADMIN_URL" "$PURGE_DB")"
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 --quiet -c "drop database if exists $PURGE_DB with (force)"
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 --quiet -c "create database $PURGE_DB template $DB_NAME"
psql "$PURGE_URL" -v ON_ERROR_STOP=1 --quiet -f "$ROOT_DIR/database/seeds/demo/purge_demo_data.sql"
LEFT="$(psql "$PURGE_URL" -tA -c "select (select count(*) from public.users where is_demo) + (select count(*) from public.courses where id::text like 'd0000000-%')")"
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 --quiet -c "drop database $PURGE_DB with (force)"
if [[ "$LEFT" != "0" ]]; then echo "✗ demo purge left $LEFT rows" >&2; exit 1; fi
echo "✓ demo purge removes every demo row"

echo "→ running database integration tests"
TEST_DATABASE_URL="$TARGET_URL" npx vitest run tests/integration/database
