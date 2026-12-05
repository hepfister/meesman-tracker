// Synthetic market + Meesman data, used to test the pipeline end to end without network.
import { deflateRawSync } from "node:zlib";

export function rng(seed = 42) {
  let s = seed >>> 0;
  const u = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  return { u, n: () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()) };
}

const DAY = 86400;
export const TRUE_W = { W: 0.7, EM: 0.12, SC: 0.18 };

/** Builds price paths on a 5-minute clock for `days` calendar days ending at `end` (unix). */
export function buildMarket({ end, days, seed = 1 }) {
  const r = rng(seed);
  const start = end - days * DAY;
  const step = 300;
  // latent EUR factor paths
  let lw = Math.log(130), lem = Math.log(45), lsc = Math.log(9.3), lb = Math.log(4.9), lfx = Math.log(1.08);
  const pts = [];
  for (let t = start - (start % step); t <= end; t += step) {
    const sd = 0.0007;
    lw += sd * r.n(); lem += sd * 1.1 * r.n(); lsc += sd * 1.2 * r.n(); lb += sd * 0.2 * r.n(); lfx += 0.0002 * r.n();
    pts.push({ t, w: Math.exp(lw), em: Math.exp(lem), sc: Math.exp(lsc), b: Math.exp(lb), fx: Math.exp(lfx) });
  }
  return pts;
}

const wd = (t) => new Date(t * 1000).getUTCDay();
const minuteOfDay = (t) => Math.floor((t % DAY) / 60);
const inSession = (t, open, close) => wd(t) >= 1 && wd(t) <= 5 && minuteOfDay(t) >= open && minuteOfDay(t) < close;
const SESSIONS = {
  URTH: [14 * 60 + 30, 21 * 60], EUNL: [8 * 60, 16 * 60 + 30], IS3N: [8 * 60, 16 * 60 + 30],
  IUSN: [8 * 60, 16 * 60 + 30], AGGH: [8 * 60, 16 * 60 + 30], FX: [0, 24 * 60],
};
const SYMS = { URTH: "URTH", FX: "EURUSD=X", EUNL: "EUNL.DE", IS3N: "IS3N.DE", IUSN: "IUSN.DE", AGGH: "AGGH.AS" };
const priceOf = (k, p) => ({ URTH: p.w * p.fx * 1.5, FX: p.fx, EUNL: p.w, IS3N: p.em, IUSN: p.sc, AGGH: p.b }[k]);

/** Yahoo chart JSON for one ticker at an interval. */
export function yahooJson(pts, key, interval) {
  const [o, c] = SESSIONS[key];
  const step = { "5m": 300, "1h": 3600, "1d": DAY }[interval];
  const ts = [], close = [];
  if (interval === "1d") {
    const byDay = new Map();
    for (const p of pts) if (inSession(p.t, o, c)) byDay.set(Math.floor(p.t / DAY), p);
    for (const [d, p] of byDay) { ts.push(d * DAY + o * 60); close.push(priceOf(key, p)); }
  } else {
    let cur = null;
    for (const p of pts) {
      if (!inSession(p.t, o, c)) continue;
      const b = Math.floor((p.t - o * 60) / step) * step + o * 60;
      if (cur !== b) { ts.push(b); close.push(null); cur = b; }
      close[close.length - 1] = priceOf(key, p);
    }
  }
  return { chart: { result: [{ meta: { symbol: SYMS[key], exchangeTimezoneName: key === "URTH" ? "America/New_York" : "Europe/Berlin", gmtoffset: key === "URTH" ? -18000 : 3600 }, timestamp: ts, indicators: { quote: [{ close }] } }], error: null } };
}

/** Weekly Meesman prices (Fridays) driven by daily closes of the latent factors. */
export function meesmanPrices(pts, { seed = 7, noise = 0.004 } = {}) {
  const r = rng(seed);
  const close = new Map(); // date -> factor values at US close (21:00 UTC)
  for (const p of pts) if (minuteOfDay(p.t) === 20 * 60 + 55 && wd(p.t) >= 1 && wd(p.t) <= 5) close.set(new Date(p.t * 1000).toISOString().slice(0, 10), p);
  const dates = [...close.keys()].filter((d) => new Date(d + "T12:00Z").getUTCDay() === 5).sort();
  const out = { AWT_A: [], AWT_B: [], AVT: [], OWW: [], RF: [] };
  let prev = null, nav = { AWT_A: 100, AWT_B: 70, AVT: 80, OWW: 72, RF: 53 };
  for (const d of dates) {
    const p = close.get(d);
    if (prev) {
      const lw = Math.log(p.w / prev.w), lem = Math.log(p.em / prev.em), lsc = Math.log(p.sc / prev.sc), lb = Math.log(p.b / prev.b);
      const eq = TRUE_W.W * lw + TRUE_W.EM * lem + TRUE_W.SC * lsc;
      nav.AWT_A *= Math.exp(eq + noise * r.n());
      nav.AWT_B *= Math.exp(eq + noise * r.n());
      nav.AVT *= Math.exp(0.8 * lw + 0.18 * lem + noise * r.n());
      nav.OWW *= Math.exp(lb + 0.001 * r.n());
      nav.RF *= Math.exp(0.02 / 52);
    }
    for (const k in out) out[k].push([d, Number(nav[k].toFixed(4))]);
    prev = p;
  }
  return out;
}

// ---- tiny xlsx writer (stored + deflated entries) ----
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function zip(files) {
  const parts = [], central = [];
  let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), comp = deflateRawSync(raw), nameB = Buffer.from(name);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nameB.length, 26);
    parts.push(h, nameB, comp);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nameB.length, 28); c.writeUInt32LE(off, 42);
    central.push(c, nameB);
    off += 30 + nameB.length + comp.length;
  }
  const cd = Buffer.concat(central);
  const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(central.length / 2, 8); e.writeUInt16LE(central.length / 2, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}

const serial = (d) => Math.round((Date.parse(d) - Date.UTC(1899, 11, 30)) / 864e5);

/** Workbook laid out like Meesman's: title rows, header row, newest first, a dividend pair. */
export function meesmanXlsx(prices, dividend) {
  const names = ["datum", "Aandelen Wereldwijd Totaal A", "Aandelen Wereldwijd Totaal B", "Aandelen Verantwoorde Toekomst", "Obligaties Wereldwijd", "Rentefonds", "Dividend", "Herbeleggingskoers", "Handelskoersen Meesman &amp; co"];
  const sst = `<sst>${names.map((n) => `<si><t>${n}</t></si>`).join("")}</sst>`;
  const cols = { C: "AWT_A", D: "AWT_B", E: "AVT", K: "OWW", L: "RF" };
  const colName = { C: 1, D: 2, E: 3, K: 4, L: 5 };
  const rows = [`<row r="1"><c r="A1" t="s"><v>8</v></c></row>`,
    `<row r="4"><c r="A4" t="s"><v>0</v></c>${Object.keys(cols).map((c) => `<c r="${c}4" t="s"><v>${colName[c]}</v></c>`).join("")}</row>`];
  const dates = [...new Set(Object.values(prices).flatMap((a) => a.map((x) => x[0])))].sort().reverse();
  let r = 5;
  for (const d of dates) {
    if (dividend && d === dividend.after) {
      for (const [label, key] of [[7, "reinv"], [6, "div"]]) {
        rows.push(`<row r="${r}"><c r="A${r}"><v>${serial(dividend.date)}</v></c><c r="B${r}" t="s"><v>${label}</v></c><c r="C${r}"><v>${dividend[key]}</v></c></row>`);
        r++;
      }
    }
    const cells = Object.entries(cols).map(([c, id]) => {
      const v = prices[id].find((x) => x[0] === d);
      return v ? `<c r="${c}${r}" s="8"><v>${v[1]}</v></c>` : "";
    }).join("");
    rows.push(`<row r="${r}"><c r="A${r}" s="6"><v>${serial(d)}</v></c>${cells}</row>`);
    r++;
  }
  return zip({
    "xl/workbook.xml": "<workbook/>",
    "xl/sharedStrings.xml": sst,
    "xl/worksheets/sheet1.xml": `<worksheet><sheetData>${rows.join("")}</sheetData></worksheet>`,
    "xl/worksheets/sheet2.xml": `<worksheet><sheetData><row r="5"><c r="A5"><v>45000</v></c><c r="C5"><v>1</v></c></row></sheetData></worksheet>`,
  });
}

export function memoryKV() {
  const m = new Map();
  return {
    m,
    async get(k, type) { const v = m.get(k); if (v == null) return null; if (type === "json") return JSON.parse(v); if (type === "stream") return new Blob([v]).stream(); return v; },
    async put(k, v) { m.set(k, v); },
  };
}
