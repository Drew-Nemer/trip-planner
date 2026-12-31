#!/usr/bin/env bash
# Builds the two versions that met on the simulated iPhone, side by side.
set -euo pipefail
builds="$(cd .. && pwd)/builds"
mkdir -p "$builds"
make() {
  git fetch -q --depth 1 origin "$2"
  git worktree add -q --detach "$builds/$1" "$2"
  cp -al node_modules "$builds/$1/node_modules"
  cd "$builds/$1"
  sed -i 's/const nextConfig: NextConfig = {/&\n  supportsImmutableAssets: true,/' next.config.ts
  grep -c supportsImmutableAssets next.config.ts
  VERCEL_GIT_COMMIT_SHA=$2 NEXT_TELEMETRY_DISABLED=1 npm run build | tail -1
}
(make 1 acee9be484c49580653fc77dc7604cdb2b066e6d) & (make 2 96fd00c79f1724a06a3dfb0902356212336427be) & wait
