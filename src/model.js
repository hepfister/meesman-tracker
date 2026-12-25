// Builds factor series from proxy prices and fits each Meesman fund on them.
import { FACTORS, FUNDS } from "./config.js";

const DAY = 86400;

/** Yahoo chart JSON -> { sym, ts: number[], c: number[], tz } (nulls removed). */
export function parseYahoo(json) {
  const r = json?.chart?.result?.[0];
  if (!r) throw new Error("yahoo: no result " + JSON.stringify(json?.chart?.error || "").slice(0, 200));
  const ts = r.timestamp || [];
  const close = r.indicators?.adjclose?.[0]?.adjclose || r.indicators?.quote?.[0]?.close || [];
  const out = { sym: r.meta?.symbol, tz: r.meta?.exchangeTimezoneName, gmtoffset: r.meta?.gmtoffset || 0, ts: [], c: [] };
  for (let i = 0; i < ts.length; i++) {
    const c = close[i];
    if (c == null || !(c > 0)) continue;
    if (out.ts.length && ts[i] <= out.ts[out.ts.length - 1]) continue;
    out.ts.push(ts[i]);
    out.c.push(c);
  }
  // live price: Yahoo sometimes lags the last bar; use regularMarketPrice when newer
  const m = r.meta || {};
  if (m.regularMarketTime && m.regularMarketPrice > 0 && out.ts.length && m.regularMarketTime > out.ts[out.ts.length - 1]) {
    out.live = { t: m.regularMarketTime, c: m.regularMarketPrice };
  }
  return out;
}

/** Local exchange date (YYYY-MM-DD) of a unix timestamp. */
const localDate = (t, gmtoffset) => new Date((t + gmtoffset) * 1000).toISOString().slice(0, 10);

/** Cursor that returns the last value at or before t. */
function cursor(series) {
  let i = -1;
  return {
    at(t) {
      while (i + 1 < series.ts.length && series.ts[i + 1] <= t) i++;
      return i >= 0 ? { t: series.ts[i], c: series.c[i] } : null;
    },
  };
}

const sig = (v) => (v == null ? null : Number(v.toPrecision(7)));

/**
 * Intraday factor series on a shared time grid.
 * data: { URTH, FX, EUNL, IS3N, IUSN, AGGH } parsed Yahoo series at one interval.
 */
export function buildIntradayFactors(data, step) {
  const gridSet = new Set();
  for (const [k, s] of Object.entries(data)) if (k !== "FX" && s) for (const t of s.ts) gridSet.add(t);
  const grid = [...gridSet].sort((a, b) => a - b);
  const out = { t: grid };
  for (const [fid, f] of Object.entries(FACTORS)) {
    const vals = new Array(grid.length).fill(null);
    if (f.kind === "single") {
      const s = data[f.primary];
      if (s) {
        const cur = cursor(s);
        grid.forEach((t, i) => { const b = cur.at(t); vals[i] = b ? b.c : null; });
      }
    } else {
      // World: US-listed ETF converted to EUR while US trades; Xetra ETF bridges the rest of the day.
      const P = data[f.primary], S = data[f.secondary], FX = data.FX;
      if (P && FX) {
        const cp = cursor(P), cs = S ? cursor(S) : null, cf = cursor(FX);
        let tau = null; // last moment both traded: { peur, s }
        grid.forEach((t, i) => {
          const p = cp.at(t), fx = cf.at(t), s = cs ? cs.at(t) : null;
          if (!p || !fx) return;
          const pTrading = t - p.t < step;
          const sTrading = s && t - s.t < step;
          const peur = p.c / fx.c;
          if (pTrading) {
            vals[i] = peur;
            if (sTrading) tau = { peur, s: s.c };
          } else if (sTrading && tau) {
            vals[i] = tau.peur * (s.c / tau.s);
          } else {
            vals[i] = peur; // nothing trading: last US close at current FX
          }
        });
      }
    }
    out[fid] = vals.map(sig);
  }
  return out;
}

/** Daily factor closes: { dates: [...], t: [...], W: [...], ... } (t = date 21:00 UTC). */
export function buildDailyFactors(data) {
  const byDate = {};
  for (const [k, s] of Object.entries(data)) {
    if (!s) continue;
    const m = new Map();
    s.ts.forEach((t, i) => m.set(localDate(t, s.gmtoffset), s.c[i]));
    byDate[k] = m;
  }
  const dateSet = new Set();
  for (const k of ["URTH", "EUNL", "IS3N", "IUSN", "AGGH"]) for (const d of byDate[k]?.keys() || []) dateSet.add(d);
  const dates = [...dateSet].sort();
  const last = {};
  const out = { dates, t: dates.map((d) => Date.parse(d + "T21:00:00Z") / 1000) };
  for (const fid of Object.keys(FACTORS)) out[fid] = [];
  for (const d of dates) {
    for (const k of Object.keys(byDate)) if (byDate[k].has(d)) last[k] = byDate[k].get(d);
    for (const [fid, f] of Object.entries(FACTORS)) {
      let v = null;
      if (f.kind === "single") v = last[f.primary] ?? null;
      else if (last[f.primary] && last.FX) v = last[f.primary] / last.FX;
      out[fid].push(sig(v));
    }
  }
  return out;
}

/** Value of a factor series at end of a calendar date (last point with t <= date 23:59 UTC). */
export function valueAtDate(series, fid, date) {
  const lim = Date.parse(date + "T23:59:59Z") / 1000;
  let lo = 0, hi = series.t.length - 1, idx = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (series.t[mid] <= lim) { idx = mid; lo = mid + 1; } else hi = mid - 1; }
  for (let i = idx; i >= 0; i--) if (series[fid][i] != null) return series[fid][i];
  return null;
}

function solve(A, b) {
  const k = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < k; c++) {
    let piv = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    if (Math.abs(M[c][c]) < 1e-15) return null;
    for (let r = 0; r < k; r++) if (r !== c) {
      const f = M[r][c] / M[c][c];
      for (let q = c; q <= k; q++) M[r][q] -= f * M[c][q];
    }
  }
  return M.map((r, i) => r[k] / r[i]);
}

/** Ridge regression shrunk towards prior weights (no intercept). */
export function ridge(X, y, prior, lambdaRel = 0.05) {
  const k = prior.length;
  const A = Array.from({ length: k }, () => new Array(k).fill(0));
  const b = new Array(k).fill(0);
  for (let i = 0; i < y.length; i++)
    for (let p = 0; p < k; p++) { b[p] += X[i][p] * y[i]; for (let q = 0; q < k; q++) A[p][q] += X[i][p] * X[i][q]; }
  const tr = A.reduce((s, r, i) => s + r[i], 0) / k;
  const lam = lambdaRel * tr;
  for (let p = 0; p < k; p++) { A[p][p] += lam; b[p] += lam * prior[p]; }
  return solve(A, b) || prior.slice();
}

/** Official anchors: trading prices plus ex-dividend reinvestment prices. */
export function anchorsFor(prices, dividends) {
  const a = prices.map(([d, v]) => [d, v, "p"]);
  for (const [d, , reinv] of dividends || []) if (reinv) a.push([d, reinv, "x"]);
  a.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[2] === "p" ? -1 : 1));
  return a;
}

const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

/**
 * Fit one fund. Returns model info + walk-forward backtest.
 * daily: output of buildDailyFactors.
 */
export function fitFund(fund, prices, dividends, daily, opts = {}) {
  const window = opts.window || 104, minFit = opts.minFit || 26, sigmaN = opts.sigmaN || 52;
  const anchors = anchorsFor(prices, dividends);
  const divDates = new Set((dividends || []).map((d) => d[0]));
  const firstFactorDate = daily.dates[0];

  // intervals between consecutive anchors without a dividend inside
  const iv = [];
  for (let i = 1; i < anchors.length; i++) {
    const [d0, v0] = anchors[i - 1], [d1, v1] = anchors[i];
    if (d0 === d1 || d0 < firstFactorDate) continue;
    // an interval that spans an ex-dividend date contains the payout: skip it
    if ([...divDates].some((d) => d > d0 && d <= d1)) continue;
    iv.push({ d0, d1, y: Math.log(v1 / v0), days: daysBetween(d0, d1) });
  }

  if (fund.model === "accrual") {
    const bt = [];
    const rateAt = (k) => {
      const hist = iv.slice(Math.max(0, k - 13), k);
      const days = hist.reduce((s, x) => s + x.days, 0);
      return days > 0 ? hist.reduce((s, x) => s + x.y, 0) / days : 0; // log-rate per day
    };
    for (let k = 4; k < iv.length; k++) {
      const r = rateAt(k);
      bt.push({ ...iv[k], pred: r * iv[k].days });
    }
    const rate = rateAt(iv.length);
    return finish(fund, { type: "accrual", ratePerDay: rate, annual: Math.exp(rate * 365) - 1 }, bt, anchors, sigmaN);
  }

  const fids = Object.keys(fund.prior);
  const prior = fids.map((f) => fund.prior[f]);
  for (const x of iv) {
    x.X = fids.map((f) => {
      const a = valueAtDate(daily, f, x.d0), b = valueAtDate(daily, f, x.d1);
      return a && b ? Math.log(b / a) : null;
    });
  }
  const usable = iv.filter((x) => x.X.every((v) => v != null));
  const bt = [];
  for (let k = minFit; k < usable.length; k++) {
    const train = usable.slice(Math.max(0, k - window), k);
    const w = ridge(train.map((x) => x.X), train.map((x) => x.y), prior);
    bt.push({ ...usable[k], pred: w.reduce((s, wi, j) => s + wi * usable[k].X[j], 0) });
  }
  const train = usable.slice(-window);
  const w = ridge(train.map((x) => x.X), train.map((x) => x.y), prior);
  let ss = 0, st = 0;
  const my = train.reduce((s, x) => s + x.y, 0) / (train.length || 1);
  for (const x of train) {
    const e = x.y - w.reduce((s, wi, j) => s + wi * x.X[j], 0);
    ss += e * e; st += (x.y - my) ** 2;
  }
  const weights = Object.fromEntries(fids.map((f, j) => [f, Number(w[j].toFixed(4))]));
  return finish(fund, { type: "factor", weights, r2: st > 0 ? 1 - ss / st : null, nFit: train.length }, bt, anchors, sigmaN);
}

function finish(fund, model, bt, anchors, sigmaN) {
  // weekly-normalised walk-forward error
  const recent = bt.slice(-sigmaN);
  const norm = recent.map((x) => (x.y - x.pred) / Math.sqrt(Math.max(x.days, 1) / 7));
  const sigmaWeek = norm.length ? Math.sqrt(norm.reduce((s, e) => s + e * e, 0) / norm.length) : 0.01;
  const abs = recent.map((x) => Math.abs(x.y - x.pred)).sort((a, b) => a - b);
  const within = recent.filter((x) => Math.abs(x.y - x.pred) <= 1.645 * sigmaWeek * Math.sqrt(Math.max(x.days, 1) / 7)).length;
  model.sigmaWeek = Number(Math.max(sigmaWeek, 0.00005).toFixed(6));
  model.backtest = {
    n: recent.length,
    medianAbsErrPct: abs.length ? Number((abs[abs.length >> 1] * 100).toFixed(3)) : null,
    hit90: recent.length ? Number((within / recent.length).toFixed(3)) : null,
  };
  return {
    model,
    anchors: anchors.map(([d, v, k]) => [d, v, k]),
    backtest: bt.slice(-104).map((x) => [x.d0, x.d1, Number(x.y.toFixed(6)), Number(x.pred.toFixed(6))]),
  };
}

export function buildFundsOutput(meesman, daily) {
  return FUNDS.filter((f) => meesman.prices[f.id]?.length).map((f) => {
    const fit = fitFund(f, meesman.prices[f.id], meesman.dividends[f.id], daily);
    const { prior, model, ...meta } = f;
    return { ...meta, ...fit, dividends: meesman.dividends[f.id] || [] };
  });
}
