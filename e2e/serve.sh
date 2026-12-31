#!/usr/bin/env bash
# Starts everything the browser walk needs: a database with every migration,
# the API in front of it, and the built app on port $PORT, with https on
# $HTTPS_PORT. Playwright runs this and stops it again. Run `npm run build`
# first.
#
#   DATABASE_URL  an empty scratch database that asks for no password, like
#                 postgres://postgres@localhost:5432/postgres. Never the hosted
#                 project.
#   POSTGREST     how to start PostgREST; a container unless set
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to an empty scratch database}"
: "${PORT:?Set PORT}"
: "${HTTPS_PORT:?Set HTTPS_PORT}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/.."
api_port=54331
gateway_port=54332
run() { psql "$DATABASE_URL" --no-psqlrc --set ON_ERROR_STOP=1 --quiet "$@"; }

# A second run finds the database ready. Every walk makes its own household.
if [ -z "$(run --tuples-only --command "select to_regclass('public.spaces')" | tr -d ' ')" ]; then
  run --file "$root/supabase/tests/local-setup.sql"
  for migration in "$root"/supabase/migrations/*.sql; do
    run --file "$migration" > /dev/null
  done
fi

export PGRST_DB_URI="${DATABASE_URL/postgres@/authenticator@}"
export PGRST_DB_SCHEMAS=public
export PGRST_DB_ANON_ROLE=anon
export PGRST_SERVER_PORT=$api_port

# The weather being "down" makes the app log a lot. It goes to a file, which
# the checks keep when a walk fails.
log="$root/test-results/app.log"
mkdir -p "$(dirname "$log")"
exec >> "$log" 2>&1

trap 'kill $(jobs -p) 2> /dev/null' EXIT
${POSTGREST:-docker run --rm --network host --env PGRST_DB_URI --env PGRST_DB_SCHEMAS --env PGRST_DB_ANON_ROLE --env PGRST_SERVER_PORT postgrest/postgrest:v13.0.4} &
node "$here/gateway.mjs" $gateway_port $api_port &

# A certificate for this machine alone, made anew each time.
cert="$(mktemp -d)"
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=localhost \
  -addext subjectAltName=DNS:localhost -keyout "$cert/key" -out "$cert/cert"
node "$here/https.mjs" "$HTTPS_PORT" "$PORT" "$cert/key" "$cert/cert" &

# The walk checks the app itself, so what the app talks to has to be up first.
until (echo > "/dev/tcp/127.0.0.1/$api_port") 2> /dev/null; do sleep 0.2; done

cd "$root"
SUPABASE_URL="http://127.0.0.1:$gateway_port" \
  SUPABASE_PUBLISHABLE_KEY=local \
  NODE_OPTIONS="--import $here/nothing-outside.mjs" \
  npx next start --port "$PORT" &
for at in 1 2; do
  cd "${BUILDS:-$root/../builds}/$at"
  SUPABASE_URL="http://127.0.0.1:$gateway_port" \
    SUPABASE_PUBLISHABLE_KEY=local VERCEL_GIT_COMMIT_SHA="$(git rev-parse HEAD)" \
    NEXT_DEPLOYMENT_ID="dpl_$at$at$at$at$at$at$at$at$at$at$at$at" \
    NODE_OPTIONS="--import $here/nothing-outside.mjs" \
    npx next start --port "$((PORT + at))" &
done
wait -n
