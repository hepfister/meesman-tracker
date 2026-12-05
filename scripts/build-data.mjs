// Runs the data refresh outside Cloudflare (in GitHub Actions or locally) and writes the
// KV entries to upload. The Worker then only serves them, which keeps it within the free
// plan's CPU limit.
//
//   DATA_MODE=daily node scripts/build-data.mjs [cacheDir] [outFile]
//
// cacheDir keeps the raw source caches between runs (stale-on-failure needs them);
// outFile gets a `wrangler kv bulk put` JSON array: always "status", plus "data" and "history" when they changed.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { refresh } from "../src/worker.js";

export async function buildData({ cacheDir = ".cache/kv", outFile = "out/kv.json", mode = "daily", force = false } = {}) {
  mkdirSync(cacheDir, { recursive: true });
  mkdirSync(dirname(outFile), { recursive: true });
  const file = (k) => join(cacheDir, encodeURIComponent(k) + ".json");
  const written = new Map();
  const DATA = {
    async get(k, type) {
      if (!existsSync(file(k))) return null;
      const v = readFileSync(file(k), "utf8");
      return type === "json" ? JSON.parse(v) : v;
    },
    async put(k, v) {
      writeFileSync(file(k), v);
      written.set(k, v);
    },
  };
  const result = await refresh({ DATA, DATA_MODE: mode }, { force });
  const upload = ["status", "data", "history"].filter((k) => written.has(k)).map((key) => ({ key, value: written.get(key) }));
  writeFileSync(outFile, JSON.stringify(upload));
  return { result, upload: upload.map((u) => u.key) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await buildData({ cacheDir: process.argv[2], outFile: process.argv[3], mode: process.env.DATA_MODE || "daily", force: process.env.FORCE === "1" });
  // the repo is public, so its Action logs are too: no prices in the log, only what happened
  const { skipped, ms, missing } = r.result;
  console.log(JSON.stringify({ skipped, ms, missing, upload: r.upload }));
}
