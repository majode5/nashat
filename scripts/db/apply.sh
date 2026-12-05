#!/usr/bin/env bash
# Applies all migrations (and optionally the reference seeds) in order.
#
# Usage:
#   DATABASE_URL=postgresql://... npm run db:apply            # migrations only
#   DATABASE_URL=postgresql://... npm run db:apply -- --seed  # + reference seeds
#   DATABASE_URL=postgresql://... npm run db:apply -- --seed --demo  # + DEMO data
#
# For a Supabase project prefer the Supabase CLI (see docs/DEVELOPMENT.md);
# this script exists for plain PostgreSQL environments and CI.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must be set}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --quiet --no-psqlrc)

for file in "$ROOT_DIR"/database/migrations/*.sql; do
  echo "→ migration $(basename "$file")"
  "${PSQL[@]}" -f "$file"
done

WITH_SEED=false
WITH_DEMO=false
for arg in "$@"; do
  case "$arg" in
    --seed) WITH_SEED=true ;;
    --demo) WITH_DEMO=true ;;
    *) echo "unknown option: $arg" >&2; exit 1 ;;
  esac
done

if [[ "$WITH_SEED" == true ]]; then
  for file in "$ROOT_DIR"/database/seeds/*.sql; do
    echo "→ seed $(basename "$file")"
    "${PSQL[@]}" -f "$file"
  done
fi

# Demonstration data — NEVER run against production (see docs/DEVELOPMENT.md).
if [[ "$WITH_DEMO" == true ]]; then
  for file in "$ROOT_DIR"/database/seeds/demo/[0-9]*.sql; do
    echo "→ demo seed $(basename "$file")"
    "${PSQL[@]}" -f "$file"
  done
fi

echo "✓ database up to date"
