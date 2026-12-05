// Minimal reader for the Meesman "Historische handelskoersen" workbook.
// Works in Cloudflare Workers and Node >= 18 (uses DecompressionStream).

const FUND_COLUMNS = {
  "aandelen wereldwijd totaal a": "AWT_A",
  "aandelen wereldwijd totaal b": "AWT_B",
  "aandelen verantwoorde toekomst": "AVT",
  "aandelen ontwikkelde landen": "AOL",
  "aandelen opkomende landen": "AOPL",
  "aandelen kleine bedrijven": "AKB",
  "obligaties wereldwijd": "OWW",
  "rentefonds": "RF",
};

async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).text();
}

export async function unzip(buffer) {
  const buf = new Uint8Array(buffer);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("xlsx: not a zip file");
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = {};
  const td = new TextDecoder();
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("xlsx: bad central directory");
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const name = td.decode(buf.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
    if (!name.endsWith(".xml") && !name.endsWith(".rels")) continue;
    const lnl = dv.getUint16(off + 26, true), lel = dv.getUint16(off + 28, true);
    const data = buf.subarray(off + 30 + lnl + lel, off + 30 + lnl + lel + csize);
    files[name] = method === 0 ? td.decode(data) : await inflateRaw(data);
  }
  return files;
}

const decodeXml = (s) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

function excelDate(serial) {
  return new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 864e5).toISOString().slice(0, 10);
}

/**
 * Returns { prices: {fundId: [[date, nav], ...]}, dividends: {fundId: [[date, dividend, reinvestPrice]]} }
 * Prices are sorted ascending by date.
 */
export async function parseMeesmanWorkbook(buffer) {
  const files = await unzip(buffer);
  const strings = [];
  for (const si of (files["xl/sharedStrings.xml"] || "").match(/<si>[\s\S]*?<\/si>/g) || []) {
    strings.push(decodeXml((si.match(/<t[^>]*>[^<]*<\/t>/g) || []).map((t) => t.replace(/<[^>]+>/g, "")).join("")));
  }
  // first sheet in the workbook = trading prices ("Handelskoersen")
  const sheet = files["xl/worksheets/sheet1.xml"];
  if (!sheet) throw new Error("xlsx: sheet1 missing");

  let colToFund = null;
  const prices = {}, dividends = {}, reinvest = {};
  for (const row of sheet.match(/<row [^>]*>[\s\S]*?<\/row>/g) || []) {
    const cells = {};
    for (const m of row.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = (m[3] || "").match(/<v>([^<]*)<\/v>/);
      if (!v) continue;
      cells[m[1]] = /t="s"/.test(m[2]) ? strings[+v[1]] : +v[1];
    }
    if (!colToFund) {
      // header row: map column -> fund id by name
      const map = {};
      for (const [col, val] of Object.entries(cells)) {
        if (typeof val !== "string") continue;
        const id = FUND_COLUMNS[val.trim().toLowerCase()];
        if (id) map[col] = id;
      }
      if (Object.keys(map).length >= 3) colToFund = map;
      continue;
    }
    if (typeof cells.A !== "number") continue;
    const date = excelDate(cells.A);
    const kind = typeof cells.B === "string" ? cells.B.trim().toLowerCase() : "";
    for (const [col, id] of Object.entries(colToFund)) {
      const v = cells[col];
      if (typeof v !== "number" || !(v > 0)) continue;
      if (kind.startsWith("dividend")) (dividends[id] ||= {})[date] = v;
      else if (kind.startsWith("herbeleg")) (reinvest[id] ||= {})[date] = v;
      else if (!kind) (prices[id] ||= []).push([date, Math.round(v * 1e4) / 1e4]);
    }
  }
  if (!colToFund) throw new Error("xlsx: header row not found");
  for (const id in prices) prices[id].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const divOut = {};
  for (const id in dividends) {
    divOut[id] = Object.entries(dividends[id])
      .map(([d, div]) => [d, div, reinvest[id]?.[d] ?? null])
      .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }
  return { prices, dividends: divOut };
}
