#!/usr/bin/env bash
# Fails if the browser bundle (.next/static, produced by `npm run build`)
# mentions a server-only secret: the variable names, a connection string, a
# private key, or the value of any secret set in the current environment.
# Usage: npm run build && npm run security:bundle
set -euo pipefail

DIR="${1:-.next/static}"
if [[ ! -d "$DIR" ]]; then echo "✗ $DIR not found — run npm run build first" >&2; exit 2; fi

patterns=(
  SUPABASE_SERVICE_ROLE_KEY AUTH_SECRET CRON_SECRET PAYMENT_WEBHOOK_SECRET DATABASE_URL
  "postgres://" "postgresql://" "BEGIN PRIVATE KEY" "BEGIN RSA PRIVATE KEY"
)
# Values of secrets present while building (only long enough to be meaningful).
for name in SUPABASE_SERVICE_ROLE_KEY AUTH_SECRET CRON_SECRET PAYMENT_WEBHOOK_SECRET DATABASE_URL; do
  value="${!name:-}"
  if [[ ${#value} -ge 12 ]]; then patterns+=("$value"); fi
done

found=0
for pattern in "${patterns[@]}"; do
  if grep -rlF -- "$pattern" "$DIR" >/dev/null 2>&1; then
    # Never print a secret value; name the variable or pattern only.
    label="$pattern"
    for name in SUPABASE_SERVICE_ROLE_KEY AUTH_SECRET CRON_SECRET PAYMENT_WEBHOOK_SECRET DATABASE_URL; do
      [[ "${!name:-}" == "$pattern" ]] && label="value of $name"
    done
    echo "✗ client bundle contains: $label" >&2
    found=1
  fi
done

if [[ $found -ne 0 ]]; then exit 1; fi
echo "✓ no server secrets in $DIR"
