#!/usr/bin/env bash
# End-to-end smoke test against a running API + migrated Postgres. Usage: API=http://localhost:4000/api/v1 ./scripts/smoke.sh
set -e; B=${API:-http://localhost:4000/api/v1}
J() { curl -s -H 'Content-Type: application/json' "$@"; }
E="smoke$RANDOM@x.com"
R=$(J -X POST $B/auth/register -d "{\"email\":\"$E\",\"password\":\"password1\",\"fullName\":\"Smoke\"}")
ST=$(echo "$R" | python3 -c 'import sys,json;print(json.load(sys.stdin)["accessToken"])')
code=$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $ST" $B/admin/stats); [ "$code" = 403 ] && echo "PASS student blocked from admin" || { echo FAIL; exit 1; }
code=$(curl -s -o /dev/null -w "%{http_code}" -X POST $B/payments/webhook -H 'x-razorpay-signature: bad' -d '{}'); [ "$code" = 400 ] && echo "PASS webhook rejects bad signature" || { echo FAIL; exit 1; }
echo "smoke OK"
