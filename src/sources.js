import { MEESMAN_FUND_PAGE, MEESMAN_XLSX_FALLBACK, TICKERS } from "./config.js";
import { parseYahoo } from "./model.js";
import { parseMeesmanWorkbook } from "./xlsx.js";

const UA = "Mozilla/5.0 (compatible; unofficial-fund-tracker/1.0)";

export async function fetchYahoo(symbol, interval, range) {
  let lastErr;
  for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}&includePrePost=false`;
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
      if (!res.ok) throw new Error(`yahoo ${symbol} ${interval}: HTTP ${res.status}`);
      return parseYahoo(await res.json());
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

/** Fetch all proxy tickers at one resolution. Missing tickers are reported, not fatal. */
export async function fetchAllYahoo(interval, range) {
  const entries = await Promise.all(
    Object.entries(TICKERS).map(async ([key, sym]) => {
      try {
        return [key, await fetchYahoo(sym, interval, range)];
      } catch (e) {
        console.warn(String(e));
        return [key, null];
      }
    }),
  );
  return Object.fromEntries(entries);
}

export async function findXlsxUrl() {
  try {
    const res = await fetch(MEESMAN_FUND_PAGE, { headers: { "User-Agent": UA } });
    const html = await res.text();
    const m = html.match(/href="([^"]*handelskoersen[^"]*\.xlsx)"/i);
    if (m) return new URL(m[1], MEESMAN_FUND_PAGE).href;
  } catch (e) {
    console.warn("fund page: " + e);
  }
  return MEESMAN_XLSX_FALLBACK;
}

export async function fetchMeesman() {
  const url = await findXlsxUrl();
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`meesman xlsx HTTP ${res.status}`);
  const parsed = await parseMeesmanWorkbook(await res.arrayBuffer());
  return { ...parsed, source: url };
}
