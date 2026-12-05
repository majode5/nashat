#!/usr/bin/env bash
# Verifies the schema end-to-end on a throwaway local PostgreSQL database:
#   1. creates a fresh database
#   2. loads the Supabase auth stub (database/local/supabase-stub.sql)
#   3. applies every migration, then the reference seeds twice (idempotency)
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

DATABASE_URL="$TARGET_URL" bash "$ROOT_DIR/scripts/db/apply.sh" --seed
echo "→ re-running seeds to prove idempotency"
for file in "$ROOT_DIR"/database/seeds/*.sql; do
  psql "$TARGET_URL" -v ON_ERROR_STOP=1 --quiet -f "$file"
done

echo "→ running database integration tests"
TEST_DATABASE_URL="$TARGET_URL" npx vitest run tests/integration/database
