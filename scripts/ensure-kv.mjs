// Finds (or creates) the KV namespace "DATA" in the Cloudflare account and writes its id into
// wrangler.jsonc. Used by the GitHub workflows and the setup script, so the id never has to be
// committed by hand. Needs CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID or `wrangler login`.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const TITLES = ["DATA", "meesman-tracker-DATA"];
const wrangler = (...args) => execFileSync("npx", ["wrangler", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const find = () => {
  const out = wrangler("kv", "namespace", "list");
  const list = JSON.parse(out.slice(out.indexOf("[")));
  return list.find((n) => TITLES.includes(n.title))?.id;
};

let id = find();
if (!id) {
  wrangler("kv", "namespace", "create", "DATA");
  id = find();
}
if (!id) throw new Error("could not find or create the KV namespace DATA");

const cfg = readFileSync("wrangler.jsonc", "utf8");
const next = cfg.replace(/("binding": "DATA", "id": ")[^"]*(")/, `$1${id}$2`);
if (next === cfg && !cfg.includes(id)) throw new Error("could not set the KV id in wrangler.jsonc");
writeFileSync("wrangler.jsonc", next);
console.log(`KV namespace DATA: ${id}`);
