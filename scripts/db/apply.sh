#!/usr/bin/env bash
# Applies all migrations (and optionally the reference seeds) in order.
#
# Usage:
#   DATABASE_URL=postgresql://... npm run db:apply            # migrations only
#   DATABASE_URL=postgresql://... npm run db:apply -- --seed  # + reference seeds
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

if [[ "${1:-}" == "--seed" ]]; then
  for file in "$ROOT_DIR"/database/seeds/*.sql; do
    echo "→ seed $(basename "$file")"
    "${PSQL[@]}" -f "$file"
  done
fi

echo "✓ database up to date"
