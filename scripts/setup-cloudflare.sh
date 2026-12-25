#!/usr/bin/env bash
# One-time setup on your own machine: KV namespace, first data upload and deploy.
# Run from the repo root after `npm ci`. See the README for the custom domain and Cloudflare Access.
set -euo pipefail

npx wrangler whoami >/dev/null 2>&1 || npx wrangler login

# 1. KV namespace "DATA" (reused if it already exists) -> id into wrangler.jsonc
node scripts/ensure-kv.mjs

# 2. First data: fetch, compute and upload
FORCE=1 node scripts/build-data.mjs .cache/kv out/kv.json
npx wrangler kv bulk put out/kv.json --binding DATA --remote

# 3. Deploy the Worker
npx wrangler deploy

echo
echo "Done. Add your own domain in the Cloudflare dashboard (see README). (The GitHub workflows look up the KV id themselves; no need to commit it.)"
