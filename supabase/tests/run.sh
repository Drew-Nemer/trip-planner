#!/usr/bin/env bash
# Builds the database from nothing and runs every SQL test against it:
# the stand-in for Supabase, then each migration in order, then each test.
# Fails if two migrations share a number, a migration does not apply, or any
# test line reads FAIL.
#
#   DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres supabase/tests/run.sh
#
# Use an empty scratch database. Never point this at the hosted project.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to an empty scratch database}"
here="$(cd "$(dirname "$0")" && pwd)"
run() { psql "$DATABASE_URL" --no-psqlrc --set ON_ERROR_STOP=1 --quiet "$@"; }

# Two files with one number leave their order to chance, and git merges them
# without a word because the names differ.
twice="$(ls "$here/../migrations" | sed 's/_.*//' | sort | uniq -d)"
if [ -n "$twice" ]; then
  echo "FAIL two migrations share the number $twice"
  exit 1
fi

run --file "$here/local-setup.sql"
for migration in "$here"/../migrations/*.sql; do
  echo "migration $(basename "$migration")"
  run --file "$migration" > /dev/null
done

failed=0
for test in "$here"/*.sql; do
  [ "$(basename "$test")" = "local-setup.sql" ] && continue
  echo "test $(basename "$test")"
  output="$(run --file "$test")"
  echo "$output" | grep -v '^$' | sed 's/^/  /'
  total="$(echo "$output" | grep '^TOTAL ' || true)"
  if echo "$output" | grep -q '^FAIL ' || [ -z "$total" ]; then failed=1; fi
done
exit "$failed"
