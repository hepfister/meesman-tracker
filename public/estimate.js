// Turns factor series + fitted fund models into estimated fund prices with an uncertainty band.
// Shared by the browser and the tests.

export const Z90 = 1.645; // 90% band

const dateOf = (t) => new Date(t * 1000).toISOString().slice(0, 10);

function lastIndexAtOrBefore(arr, v) {
  let lo = 0, hi = arr.length - 1, idx = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (arr[mid] <= v) { idx = mid; lo = mid + 1; } else hi = mid - 1; }
  return idx;
}

/** Factor value at the close of a calendar date, from this series. */
function factorAtDate(series, f, date) {
  const lim = Date.parse(date + "T23:59:59Z") / 1000;
  for (let i = lastIndexAtOrBefore(series.t, lim); i >= 0; i--) {
    if (series[f][i] != null) return series.t[i] >= lim - 7 * 86400 ? series[f][i] : null;
  }
  return null;
}

/** Trading days (Mon-Fri) between two unix times, fractional. */
export function tradingDaysBetween(t0, t1) {
  if (t1 <= t0) return 0;
  let days = 0;
  const step = 3600;
  for (let t = t0; t < t1; t += step) {
    const wd = new Date(t * 1000).getUTCDay();
    if (wd !== 0 && wd !== 6) days += Math.min(step, t1 - t) / 86400;
  }
  return days;
}

/**
 * Estimate a fund along a factor series.
 * Returns arrays { t, est, lo, hi, anchorIdx } with null where no estimate is possible.
 */
export function estimate(fund, series, { z = Z90, chart = false } = {}) {
  const anchors = fund.anchors; // [date, nav, kind] ascending
  const aDates = anchors.map((a) => a[0]);
  const m = fund.model;
  const n = series.t.length;
  const out = { t: series.t, est: new Array(n).fill(null), lo: new Array(n).fill(null), hi: new Array(n).fill(null), anchor: new Array(n).fill(-1) };
  const anchorCache = new Map();
  const weights = m.type === "factor" ? Object.entries(m.weights) : [];
  // the last point of each date: an official price for that date applies from there on
  const lastOfDate = new Map();
  for (let i = 0; i < n; i++) lastOfDate.set(dateOf(series.t[i]), i);

  for (let i = 0; i < n; i++) {
    const t = series.t[i];
    // the last official price valued strictly before this point's date
    const d = dateOf(t);
    let ai = lastIndexAtOrBefore(aDates, d);
    // for charts every point on an official date stays on the previous anchor, so the line runs into the official dot
    if (chart || lastOfDate.get(d) !== i) while (ai >= 0 && aDates[ai] >= d) ai--;
    if (ai < 0) continue;
    const [aDate, nav] = anchors[ai];
    const aT = Date.parse(aDate + "T21:00:00Z") / 1000;
    let logRet = 0;
    if (m.type === "accrual") {
      logRet = m.ratePerDay * ((t - aT) / 86400);
    } else {
      if (!anchorCache.has(ai)) anchorCache.set(ai, Object.fromEntries(weights.map(([f]) => [f, factorAtDate(series, f, aDate)])));
      const base = anchorCache.get(ai);
      let ok = true;
      for (const [f, w] of weights) {
        const v = series[f][i], b = base[f];
        if (v == null || b == null) { ok = false; break; }
        logRet += w * Math.log(v / b);
      }
      if (!ok) continue;
    }
    const td = Math.max(tradingDaysBetween(aT, t), 0.05);
    const s = m.sigmaWeek * Math.sqrt(td / 5) * z;
    const est = nav * Math.exp(logRet);
    out.est[i] = est;
    out.lo[i] = est * Math.exp(-s);
    out.hi[i] = est * Math.exp(s);
    out.anchor[i] = ai;
  }
  return out;
}

/** Headline numbers for a fund from the finest series. */
export function summary(fund, fine) {
  const e = estimate(fund, fine);
  let i = e.est.length - 1;
  while (i >= 0 && e.est[i] == null) i--;
  if (i < 0) return null;
  const lastOfficial = fund.anchors.filter((a) => a[2] === "p").at(-1);
  // previous trading day's last estimate
  const today = dateOf(e.t[i]);
  let j = i;
  while (j >= 0 && (e.est[j] == null || dateOf(e.t[j]) === today)) j--;
  return {
    t: e.t[i],
    est: e.est[i],
    lo: e.lo[i],
    hi: e.hi[i],
    lastOfficial,
    vsOfficial: lastOfficial ? e.est[i] / lastOfficial[1] - 1 : null,
    day: j >= 0 ? e.est[i] / e.est[j] - 1 : null,
    bandPct: e.hi[i] / e.est[i] - 1,
  };
}
