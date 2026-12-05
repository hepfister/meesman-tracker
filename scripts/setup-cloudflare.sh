#!/usr/bin/env bash
# One-time setup on your own machine: KV namespace, first data upload and deploy.
# Run from the repo root after `npm ci`. Set up Cloudflare Access for the domain first (see README).
set -euo pipefail

npx wrangler whoami >/dev/null 2>&1 || npx wrangler login

# 1. KV namespace "DATA" (reused if it already exists) -> id into wrangler.jsonc
id=$(npx wrangler kv namespace list 2>/dev/null | node -e '
  let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
    const list = JSON.parse(s.slice(s.indexOf("[")));
    const ns = list.find((n) => n.title === "DATA" || n.title === "meesman-tracker-DATA");
    process.stdout.write(ns ? ns.id : "");
  });')
if [ -z "$id" ]; then
  npx wrangler kv namespace create DATA >/dev/null
  id=$(npx wrangler kv namespace list | node -e '
    let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
      const list = JSON.parse(s.slice(s.indexOf("[")));
      process.stdout.write((list.find((n) => n.title === "DATA" || n.title === "meesman-tracker-DATA") || {}).id || "");
    });')
fi
[ -n "$id" ] || { echo "Could not find or create the KV namespace" >&2; exit 1; }
sed -i.bak "s/REPLACE_WITH_KV_NAMESPACE_ID/$id/" wrangler.jsonc && rm -f wrangler.jsonc.bak
echo "KV namespace DATA: $id"

# 2. First data: fetch, compute and upload
FORCE=1 node scripts/build-data.mjs .cache/kv out/kv.json
npx wrangler kv bulk put out/kv.json --binding DATA --remote

# 3. Deploy the Worker (creates the DNS record for the custom domain)
npx wrangler deploy

echo
echo "Done. Commit the KV id so GitHub Actions can use it:"
echo "  git commit -am 'Set KV namespace id' && git push"
