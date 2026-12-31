#!/usr/bin/env bash
# Builds the two versions that met on the simulated iPhone, side by side, each
# with an id of its own as on the real host.
set -euo pipefail
builds="$(cd .. && pwd)/builds"
mkdir -p "$builds"
versions=(acee9be484c49580653fc77dc7604cdb2b066e6d 96fd00c79f1724a06a3dfb0902356212336427be)
for at in 1 2; do
  commit=${versions[at - 1]}
  git fetch -q --depth 1 origin "$commit"
  git worktree add -q --detach "$builds/$at" "$commit"
  cp -al node_modules "$builds/$at/node_modules"
  sed -i 's/const nextConfig: NextConfig = {/&\n  supportsImmutableAssets: true,/' "$builds/$at/next.config.ts"
  grep -q supportsImmutableAssets "$builds/$at/next.config.ts"
done
make() {
  cd "$builds/$1"
  NEXT_DEPLOYMENT_ID="dpl_$1$1$1$1$1$1$1$1$1$1$1$1" VERCEL_GIT_COMMIT_SHA=$2 \
    NEXT_TELEMETRY_DISABLED=1 npm run build | tail -1
}
make 1 "${versions[0]}" &
first=$!
make 2 "${versions[1]}"
wait $first
