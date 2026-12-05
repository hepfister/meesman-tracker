import { FACTORS, FUNDS, MODE_RESOLUTIONS, RESOLUTIONS } from "./config.js";
import { buildDailyFactors, buildFundsOutput, buildIntradayFactors } from "./model.js";
import { fetchAllYahoo, fetchMeesman } from "./sources.js";

const MEESMAN_TTL = 3 * 3600 * 1000;

async function cached(env, key, ttlMs, loader, force = false) {
  const prev = await env.DATA.get(key, "json");
  if (!force && prev && Date.now() - prev.fetchedAt < ttlMs) return prev.value;
  try {
    const value = await loader();
    await env.DATA.put(key, JSON.stringify({ fetchedAt: Date.now(), value }));
    return value;
  } catch (e) {
    console.warn(`refresh ${key} failed: ${e}`);
    if (prev) return prev.value; // serve stale rather than nothing
    throw e;
  }
}

/** Proxy prices, refreshed when older than ttl; tickers that fail keep their previous values. */
async function cachedYahoo(env, res, force) {
  const { interval, range, ttl } = RESOLUTIONS[res];
  return cached(env, `yahoo-${res}`, ttl * 1000, async () => {
    const fresh = await fetchAllYahoo(interval, range);
    const prev = (await env.DATA.get(`yahoo-${res}`, "json"))?.value || {};
    const merged = Object.fromEntries(Object.entries(fresh).map(([k, v]) => [k, v || prev[k] || null]));
    if (Object.values(fresh).every((v) => !v)) throw new Error(`all ${res} price sources failed`);
    return merged;
  }, force);
}

function lastPoint(series) {
  const n = series.t.length;
  for (let i = n - 1; i >= 0; i--) if (Object.keys(FACTORS).every((f) => series[f][i] != null)) return i;
  return -1;
}

/** Append the newest intraday point to a coarser series so every chart ends "now". */
function appendNow(series, fine) {
  const i = lastPoint(fine);
  if (i < 0 || fine.t[i] <= series.t[series.t.length - 1]) return series;
  const out = { ...series, t: [...series.t, fine.t[i]], live: true };
  for (const f of Object.keys(FACTORS)) out[f] = [...series[f], fine[f][i]];
  if (series.dates) out.dates = [...series.dates, new Date(fine.t[i] * 1000).toISOString().slice(0, 10)];
  return out;
}

export async function refresh(env, { force = false } = {}) {
  const started = Date.now();
  const meesman = await cached(env, "meesman", MEESMAN_TTL, fetchMeesman, force);
  const mode = MODE_RESOLUTIONS[env.DATA_MODE] ? env.DATA_MODE : "daily";
  const y1d = await cachedYahoo(env, "1d", force);
  const daily = buildDailyFactors(y1d);
  const funds = buildFundsOutput(meesman, daily);
  const series = { "1d": daily };
  let missing = Object.entries(y1d).filter(([, v]) => !v).map(([k]) => k);
  if (mode === "intraday") {
    const y1h = await cachedYahoo(env, "1h", force);
    const y5m = await cachedYahoo(env, "5m", true);
    const s5m = buildIntradayFactors(y5m, RESOLUTIONS["5m"].step);
    series["5m"] = s5m;
    series["1h"] = appendNow(buildIntradayFactors(y1h, RESOLUTIONS["1h"].step), s5m);
    series["1d"] = appendNow(daily, s5m);
    missing = Object.entries(y5m).filter(([, v]) => !v).map(([k]) => k);
  }

  const lastT = (k) => series[k]?.t.at(-1);
  const sig = [mode, lastT("5m"), lastT("1h"), lastT("1d"), meesman.prices.AWT_A?.at(-1)?.[0], missing.join()].join("|");
  const prev = await env.DATA.get("data-sig");
  if (!force && prev === sig) return { skipped: true, sig };

  const data = {
    generatedAt: new Date().toISOString(),
    meesmanSource: meesman.source,
    missing,
    factors: Object.fromEntries(Object.entries(FACTORS).map(([k, f]) => [k, { nl: f.nl, en: f.en }])),
    mode,
    series,
    funds: funds.map((f) => ({ ...f, secondary: !!FUNDS.find((x) => x.id === f.id)?.secondary })),
  };
  await env.DATA.put("data", JSON.stringify(data));
  await env.DATA.put("data-sig", sig);
  return { skipped: false, sig, ms: Date.now() - started, missing };
}

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", ...extra } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/data.json") {
      const body = await env.DATA.get("data", "stream");
      if (!body) return json({ error: "no data yet" }, 503, { "cache-control": "no-store" });
      return new Response(body, {
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" },
      });
    }
    if (url.pathname === "/api/refresh" && request.method === "POST") {
      const auth = request.headers.get("authorization") || "";
      if (!env.REFRESH_KEY || auth !== `Bearer ${env.REFRESH_KEY}`) return json({ error: "unauthorized" }, 401);
      return json(await refresh(env, { force: url.searchParams.has("force") }));
    }
    return env.ASSETS.fetch(request);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(refresh(env).then((r) => console.log(JSON.stringify(r))));
  },
};
