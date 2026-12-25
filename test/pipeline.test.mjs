import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { buildMarket, yahooJson, meesmanPrices, meesmanXlsx, memoryKV, TRUE_W } from "./synthetic.mjs";
import { parseMeesmanWorkbook } from "../src/xlsx.js";
import { refresh, checkHealth } from "../src/worker.js";
import { buildData } from "../scripts/build-data.mjs";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import worker from "../src/worker.js";
import { estimate, summary } from "../public/estimate.js";

const END = Date.parse("2026-12-04T21:30:00Z") / 1000; // a Friday evening
const pts = buildMarket({ end: END, days: 3 * 365 });
const prices = meesmanPrices(pts);
const lastFri = prices.AWT_A.at(-1)[0];
const divFri = prices.AWT_A.at(-30)[0];
const divDate = new Date(Date.parse(divFri) + 3 * 864e5).toISOString().slice(0, 10);
const dividend = { date: divDate, after: prices.AWT_A.at(-29)[0], div: 0.8, reinv: Number((prices.AWT_A.at(-30)[1] - 0.8).toFixed(4)) };
const xlsx = meesmanXlsx(prices, dividend);

function mockFetch(log) {
  return async (url) => {
    url = String(url);
    log?.push(url);
    if (url.includes("onze-fondsen")) return new Response('<a href="/media/abc/handelskoersen-vanaf-2015-01-05.xlsx">x</a>');
    if (url.endsWith(".xlsx")) return new Response(xlsx);
    const m = url.match(/chart\/([^?]+)\?interval=(\w+)&range=(\w+)/);
    if (m) {
      const sym = decodeURIComponent(m[1]);
      const key = { URTH: "URTH", "EURUSD=X": "FX", "EUNL.DE": "EUNL", "IS3N.DE": "IS3N", "IUSN.DE": "IUSN", "AGGH.AS": "AGGH" }[sym];
      const cutoff = { "5m": END - 30 * 86400, "1h": END - 182 * 86400, "1d": 0 }[m[2]];
      return Response.json(yahooJson(pts.filter((p) => p.t >= cutoff), key, m[2]));
    }
    return new Response("not found", { status: 404 });
  };
}

test("xlsx parser reads header-mapped columns, dividends and skips other sheets", async () => {
  const wb = await parseMeesmanWorkbook(xlsx);
  assert.equal(wb.prices.AWT_A.length, prices.AWT_A.length);
  assert.deepEqual(wb.prices.AWT_A.at(-1), prices.AWT_A.at(-1));
  assert.deepEqual(wb.prices.RF[0], prices.RF[0]);
  assert.deepEqual(wb.dividends.AWT_A, [[divDate, 0.8, dividend.reinv]]);
  assert.ok(!wb.prices.AOL);
});

for (const mode of ["intraday", "daily"]) {
  test(`refresh (${mode}) fits weights, writes data, skips unchanged runs`, async () => {
    globalThis.fetch = mockFetch();
    const env = { DATA: memoryKV(), DATA_MODE: mode };
    const r1 = await refresh(env);
    assert.equal(r1.skipped, false, JSON.stringify(r1));
    const data = JSON.parse(env.DATA.m.get("data"));
    assert.equal(data.mode, mode);
    assert.deepEqual(Object.keys(data.series).sort(), mode === "intraday" ? ["1d", "1h", "5m"] : ["1d"]);
    assert.deepEqual(data.funds.map((f) => f.id), ["AWT_A", "AWT_B", "AVT", "OWW", "RF"]);

    const awt = data.funds.find((f) => f.id === "AWT_A");
    // URTH/FX is 1.5x the latent world factor: log-returns are equal, so weights must match
    for (const [k, w] of Object.entries(TRUE_W)) assert.ok(Math.abs(awt.model.weights[k] - w) < 0.08, `${k}: ${awt.model.weights[k]} vs ${w}`);
    assert.ok(awt.model.sigmaWeek > 0.002 && awt.model.sigmaWeek < 0.008, "sigma " + awt.model.sigmaWeek);
    assert.ok(awt.model.backtest.hit90 > 0.75, "hit " + awt.model.backtest.hit90);
    const rf = data.funds.find((f) => f.id === "RF");
    assert.equal(rf.model.type, "accrual");
    assert.ok(Math.abs(rf.model.annual - 0.02) < 0.002, "rf annual " + rf.model.annual);
    assert.ok(data.funds.find((f) => f.id === "OWW").secondary);

    // estimates: finite, inside band, close to last official price
    const fine = data.series[mode === "intraday" ? "5m" : "1d"];
    for (const f of data.funds) {
      const s = summary(f, fine);
      assert.ok(s && Number.isFinite(s.est), f.id);
      assert.ok(s.lo < s.est && s.est < s.hi, f.id);
      assert.ok(Math.abs(s.vsOfficial) < 0.1, `${f.id} vs official ${s.vsOfficial}`);
    }
    // estimate at an official date's close should be near the official price (in-sample check)
    const e = estimate(awt, data.series["1d"]);
    const lastOfficial = awt.anchors.filter((a) => a[2] === "p").at(-2);
    const i = e.t.findIndex((t) => new Date(t * 1000).toISOString().slice(0, 10) === lastOfficial[0]);
    assert.ok(i > 0 && Math.abs(e.est[i] / lastOfficial[1] - 1) < 0.02);

    const r2 = await refresh(env);
    assert.equal(r2.skipped, true);
    // page data holds ~14 months of daily points; the full history is separate
    assert.ok(data.series["1d"].trimmed && data.series["1d"].t.length < 320, "trimmed 1d " + data.series["1d"].t.length);
    const hist = JSON.parse(env.DATA.m.get("history"));
    assert.ok(hist["1d"].t.length > 700 && !hist["1d"].trimmed);
    writeFileSync(new URL(`../public/dev-data${mode === "daily" ? "-daily" : ""}.json`, import.meta.url), env.DATA.m.get("data"));
    writeFileSync(new URL(`../public/dev-history${mode === "daily" ? "-daily" : ""}.json`, import.meta.url), env.DATA.m.get("history"));
  });
}

test("http: api serves data, refresh endpoint needs the key, rest goes to assets", async () => {
  globalThis.fetch = mockFetch();
  const env = { DATA: memoryKV(), DATA_MODE: "daily", REFRESH_KEY: "s3cret", ASSETS: { fetch: async () => new Response("asset") } };
  let res = await worker.fetch(new Request("https://x/api/data.json"), env);
  assert.equal(res.status, 503);
  res = await worker.fetch(new Request("https://x/api/refresh", { method: "POST" }), env);
  assert.equal(res.status, 401);
  res = await worker.fetch(new Request("https://x/api/refresh", { method: "POST", headers: { authorization: "Bearer s3cret" } }), env);
  assert.equal(res.status, 200);
  res = await worker.fetch(new Request("https://x/api/data.json"), env);
  assert.equal(res.status, 200);
  assert.ok((await res.json()).funds.length === 5);
  res = await worker.fetch(new Request("https://x/api/history.json"), env);
  assert.ok((await res.json())["1d"].t.length > 500);
  res = await worker.fetch(new Request("https://x/"), env);
  assert.equal(await res.text(), "asset");
});

test("source failure: stale cache is served instead of failing", async () => {
  const env = { DATA: memoryKV(), DATA_MODE: "intraday" };
  globalThis.fetch = mockFetch();
  await refresh(env);
  globalThis.fetch = async () => new Response("down", { status: 500 });
  const r = await refresh(env, { force: true });
  assert.equal(r.skipped, false);
  const d = JSON.parse(env.DATA.m.get("data"));
  assert.equal(d.funds.length, 5);
  assert.ok(d.funds[0].model.weights.W > 0.5);
  assert.ok(JSON.parse(env.DATA.m.get("history"))["1d"].t.length > 500);
});

test("health: ok after refresh, flags stale data and failing sources", async () => {
  globalThis.fetch = mockFetch();
  const env = { DATA: memoryKV(), DATA_MODE: "daily", ASSETS: { fetch: async () => new Response("asset") } };
  let res = await worker.fetch(new Request("https://x/api/health"), env);
  assert.equal(res.status, 503);
  await refresh(env);
  const sig = env.DATA.m.get("data-sig");
  const fetchedAt = JSON.parse(env.DATA.m.get("meesman")).fetchedAt;
  // as seen on the Monday morning after the synthetic Friday close
  const monday = Date.parse("2026-12-07T08:00:00Z");
  const ok = checkHealth({ now: monday, sig, yahooFetchedAt: monday - 3600e3, meesmanFetchedAt: monday - 3600e3 });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const late = Date.parse("2026-12-16T08:00:00Z");
  const stale = checkHealth({ now: late, sig, yahooFetchedAt: late - 30 * 3600e3, meesmanFetchedAt: late - 3600e3 });
  assert.equal(stale.ok, false);
  assert.equal(stale.problems.length, 3, JSON.stringify(stale.problems)); // market, meesman and yahoo fetch
  assert.ok(Number.isFinite(fetchedAt));
  res = await worker.fetch(new Request("https://x/api/health"), env);
  assert.ok([200, 503].includes(res.status));
  assert.ok("problems" in (await res.json()));
});

test("offline build: writes data + status for upload, then only status when unchanged", async () => {
  globalThis.fetch = mockFetch();
  const dir = mkdtempSync(join(tmpdir(), "mt-"));
  const out = join(dir, "kv.json");
  const a = await buildData({ cacheDir: join(dir, "kv"), outFile: out });
  assert.deepEqual(a.upload, ["status", "data", "history"]);
  const entries = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(JSON.parse(entries[1].value).funds.length, 5);
  assert.ok(JSON.parse(entries[0].value).sig);
  const b = await buildData({ cacheDir: join(dir, "kv"), outFile: out });
  assert.deepEqual(b.upload, ["status"]);
});

test("calendar: exchange holidays, trading days and the next Meesman day", async () => {
  const { easter, isTradingDay, tradingDaysBetween, nextMeesmanDay } = await import("../public/calendar.js");
  assert.equal(easter(2026).toISOString().slice(0, 10), "2026-04-05");
  assert.equal(easter(2027).toISOString().slice(0, 10), "2027-03-28");
  assert.equal(isTradingDay("2026-04-03"), false); // Good Friday
  assert.equal(isTradingDay("2026-04-06"), false); // Easter Monday
  assert.equal(isTradingDay("2026-12-25"), false);
  assert.equal(isTradingDay("2026-12-07"), true);
  const t = (s) => Date.parse(s) / 1000;
  assert.equal(tradingDaysBetween(t("2026-12-04T21:00:00Z"), t("2026-12-07T21:00:00Z")), 1); // weekend
  assert.equal(tradingDaysBetween(t("2026-04-02T21:00:00Z"), t("2026-04-07T21:00:00Z")), 1); // Easter
  assert.equal(nextMeesmanDay("2026-11-30", "2026-12-02"), "2026-12-04");
  assert.equal(nextMeesmanDay("2026-11-30", "2026-12-05"), "2026-12-07"); // Friday passed without a price
  assert.equal(nextMeesmanDay("2026-12-18", "2026-12-19"), "2026-12-28"); // Christmas
});

test("monitor: reads status from KV, accepts a bot challenge, reports failures", async () => {
  const { findProblems } = await import("../scripts/check-health.mjs");
  const now = Date.parse("2026-12-07T08:00:00Z");
  const status = { sig: `daily|||${END}|2026-12-04||1,2`, yahooFetchedAt: now - 3600e3, meesmanFetchedAt: now - 3600e3 };
  const mock = ({ kv = 200, site = 403, record = status }) => async (url) => {
    url = String(url);
    if (url.endsWith("/values/status")) return Response.json(record);
    if (url.includes("api.cloudflare.com")) return Response.json({ result: [{ id: "abc", title: "DATA" }] }, { status: kv });
    return new Response("<!DOCTYPE html>", { status: site });
  };
  const run = (opts, site = "https://example.com/") => {
    globalThis.fetch = mock(opts);
    return findProblems({ token: "t", account: "a", site, now });
  };
  assert.deepEqual(await run({}), []);
  assert.match((await run({ kv: 401 })).join(), /niet te lezen \(HTTP 401\)/);
  assert.match((await run({ site: 522 })).join(), /HTTP 522/);
  assert.deepEqual(await run({ site: 522 }, ""), []); // no SITE_URL: only the data is checked
  assert.match((await run({ record: { ...status, yahooFetchedAt: now - 30 * 3600e3 } })).join(), /marktkoersen/);
});
