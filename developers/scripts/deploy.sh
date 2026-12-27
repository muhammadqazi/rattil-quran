#!/usr/bin/env bash
# Builds developers.ratilquran.com for Cloudflare Workers and deploys it.
#   scripts/deploy.sh           deploy to production
#   scripts/deploy.sh build     build only
#   scripts/deploy.sh preview   run the built Worker locally instead
#
# It builds from a copy of this folder without .env / .dev.vars files: the OpenNext adapter packs
# every .env file it finds into the Worker, and .dev.vars holds local secrets and a local site URL.
# Secrets come from `wrangler secret put` (see README.md), never from files.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
build="${CF_BUILD_DIR:-$HOME/.cache/rattil-developers-cf-build}"
mkdir -p "$build"
rsync -a --delete \
  --exclude '.env*' --exclude '.dev.vars*' --exclude '.next' --exclude '.open-next' \
  --exclude '.wrangler' --exclude '*.tsbuildinfo' \
  "$here/" "$build/"
cd "$build"

npx opennextjs-cloudflare build

if [ "${1:-}" = "build" ]; then
  exit 0
elif [ "${1:-}" = "preview" ]; then
  npx opennextjs-cloudflare preview
else
  # Database migrations are a separate, deliberate step (README.md): this only uploads the Worker.
  npx opennextjs-cloudflare deploy
fi
