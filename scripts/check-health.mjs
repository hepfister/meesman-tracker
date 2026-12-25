// Daily health check, run by .github/workflows/monitor.yml. Reads the "status" record straight
// from Cloudflare KV instead of calling /api/health: Cloudflare's bot protection answers GitHub's
// servers with a 403 challenge page, so that URL can't be read from an Action.
// Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.
//
//   node scripts/check-health.mjs [problemsFile]
//
// Writes the problems as a Markdown list to problemsFile; an empty file means healthy.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkHealth } from "../src/worker.js";

const API = "https://api.cloudflare.com/client/v4";
const SITE = "https://tracker.hugopfister.nl/";
const TITLES = ["DATA", "meesman-tracker-DATA"]; // same names as scripts/ensure-kv.mjs

async function readStatus(token, account) {
  const get = async (path) => {
    const res = await fetch(`${API}/accounts/${account}/storage/kv/namespaces${path}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
  const { result } = await get("?per_page=100");
  const id = result.find((n) => TITLES.includes(n.title))?.id;
  if (!id) throw new Error("KV-namespace DATA niet gevonden");
  return get(`/${id}/values/status`);
}

/** A login redirect or bot challenge (3xx/403) still means that Cloudflare serves the domain. */
async function siteProblem() {
  try {
    const { status } = await fetch(SITE, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
    return status >= 500 || status === 404 ? `De site geeft een fout (HTTP ${status}).` : null;
  } catch {
    return "De site is niet bereikbaar.";
  }
}

export async function findProblems({ token, account, now = Date.now() }) {
  const problems = [];
  try {
    problems.push(...checkHealth({ now, ...(await readStatus(token, account)) }).problems);
  } catch (e) {
    problems.push(`De status in Cloudflare KV is niet te lezen (${e.message}).`);
  }
  const site = await siteProblem();
  if (site) problems.push(site);
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = await findProblems({ token: process.env.CLOUDFLARE_API_TOKEN, account: process.env.CLOUDFLARE_ACCOUNT_ID });
  const text = problems.map((p) => `- ${p}\n`).join("");
  writeFileSync(process.argv[2] || "problems.md", text);
  console.log(text || "Alles in orde.");
}
