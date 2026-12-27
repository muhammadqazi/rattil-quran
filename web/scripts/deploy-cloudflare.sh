#!/usr/bin/env bash
# Builds the website for Cloudflare Workers and deploys it.
#   scripts/deploy-cloudflare.sh           deploy to production
#   scripts/deploy-cloudflare.sh build     build only
#   scripts/deploy-cloudflare.sh preview   run the built Worker locally instead
#
# It builds from a copy of this folder without the .env files: the OpenNext adapter packs every
# .env file it finds into the Worker, and .env.local holds development secrets and a local site URL.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
build="${CF_BUILD_DIR:-$HOME/.cache/ratilquran-cf-build}"
mkdir -p "$build"
rsync -a --delete \
  --exclude '.env*' --exclude '.dev.vars' --exclude '.next' --exclude '.open-next' \
  --exclude 'local.db*' --exclude '.vercel' --exclude '*.tsbuildinfo' \
  "$here/" "$build/"
cd "$build"

# The forms' Turnstile site key is public and read at build time (.env files are left out above), so
# it lives here; without it the forms run without Turnstile. The secret half is a Worker secret.
export NEXT_PUBLIC_TURNSTILE_SITE_KEY="${NEXT_PUBLIC_TURNSTILE_SITE_KEY:-0x4AAAAAAFd9td3j5jEGYdS3}"

npx opennextjs-cloudflare build
node scripts/cf-patch.mjs

# Workers have no disk: the data files the pages read (lib/data.ts) go into the static assets.
mkdir -p .open-next/assets/_data/assets
rsync -a --delete data/ .open-next/assets/_data/data/
rsync -a --delete assets/fonts/ .open-next/assets/_data/assets/fonts/

if [ "${1:-}" = "build" ]; then
  exit 0
elif [ "${1:-}" = "preview" ]; then
  npx opennextjs-cloudflare preview
else
  npx opennextjs-cloudflare deploy
fi
