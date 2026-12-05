#!/usr/bin/env bash
# Loads or removes the DEMONSTRATION data (fictional instructors, parents,
# courses, bookings and reviews; every row has is_demo = true).
#
# Usage:
#   DATABASE_URL=postgresql://... npm run db:demo         # purge + seed again
#   DATABASE_URL=postgresql://... npm run db:demo:purge   # remove demo data
#
# Never run against production: demo accounts must not reach real parents.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must be set}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --quiet --no-psqlrc)

echo "→ removing existing demo data"
"${PSQL[@]}" -f "$ROOT_DIR/database/seeds/demo/purge_demo_data.sql"

if [[ "${1:-seed}" == "seed" ]]; then
  for file in "$ROOT_DIR"/database/seeds/demo/[0-9]*.sql; do
    echo "→ demo seed $(basename "$file")"
    "${PSQL[@]}" -f "$file"
  done
  echo "✓ demo data loaded"
else
  echo "✓ demo data removed"
fi
