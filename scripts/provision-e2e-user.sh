#!/usr/bin/env bash
# Creates/resets the CI test admin and exports its credentials for later steps.
# Env: SUPABASE_FUNCTIONS_URL, E2E_PROVISION_TOKEN. Writes to $GITHUB_ENV when present.
set -euo pipefail
: "${SUPABASE_FUNCTIONS_URL:?missing}"
: "${E2E_PROVISION_TOKEN:?missing}"
resp=$(curl -fsS -X POST "$SUPABASE_FUNCTIONS_URL/provision-e2e-user" \
  -H "x-e2e-token: $E2E_PROVISION_TOKEN" -H "Content-Type: application/json" -d '{}')
printf '%s' "$resp" | node --input-type=module -e '
let body = "";
for await (const chunk of process.stdin) body += chunk;
const data = JSON.parse(body);
if (data.email !== "e2e-admin@ci.local" || typeof data.password !== "string" || !data.password || /[\r\n]/.test(data.password)) {
  throw new Error("Invalid CI provisioning response");
}'
email=$(printf '%s' "$resp" | node -e 'let b="";process.stdin.on("data",c=>b+=c);process.stdin.on("end",()=>console.log(JSON.parse(b).email))')
password=$(printf '%s' "$resp" | node -e 'let b="";process.stdin.on("data",c=>b+=c);process.stdin.on("end",()=>console.log(JSON.parse(b).password))')
if [ -n "${GITHUB_ENV:-}" ]; then
  echo "::add-mask::$password"
  echo "::add-mask::$email"
  { echo "E2E_ADMIN_EMAIL=$email"; echo "E2E_ADMIN_PASSWORD=$password"; } >> "$GITHUB_ENV"
else
  export E2E_ADMIN_EMAIL="$email" E2E_ADMIN_PASSWORD="$password"
fi
echo "Provisioned CI test admin"
