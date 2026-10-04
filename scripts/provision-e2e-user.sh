#!/usr/bin/env bash
# Creates/resets the CI test admin and exports its credentials for later steps.
# Env: SUPABASE_FUNCTIONS_URL, E2E_PROVISION_TOKEN. Writes to $GITHUB_ENV when present.
set -euo pipefail
: "${SUPABASE_FUNCTIONS_URL:?missing}"
: "${E2E_PROVISION_TOKEN:?missing}"
resp=$(curl -fsS -X POST "$SUPABASE_FUNCTIONS_URL/provision-e2e-user" \
  -H "x-e2e-token: $E2E_PROVISION_TOKEN" -H "Content-Type: application/json" -d '{}')
email=$(node -e 'console.log(JSON.parse(process.argv[1]).email)' "$resp")
password=$(node -e 'console.log(JSON.parse(process.argv[1]).password)' "$resp")
if [ -n "${GITHUB_ENV:-}" ]; then
  echo "::add-mask::$password"
  { echo "E2E_ADMIN_EMAIL=$email"; echo "E2E_ADMIN_PASSWORD=$password"; } >> "$GITHUB_ENV"
else
  export E2E_ADMIN_EMAIL="$email" E2E_ADMIN_PASSWORD="$password"
fi
echo "Provisioned CI test admin: $email"
