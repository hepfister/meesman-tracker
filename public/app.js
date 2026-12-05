import { estimate, summary, Z90 } from "./estimate.js";
import { nextMeesmanDay } from "./calendar.js";

const T = {
  nl: {
    title: "Onofficiële Meesman-fondstracker",
    subtitle: "Geschatte koersen van de Meesman-fondsen tussen de wekelijkse handelskoersen door, live tijdens beursuren.",
    subtitleDaily: "Geschatte dagkoersen van de Meesman-fondsen tussen de wekelijkse handelskoersen door.",
    disclaimerTitle: "Onofficieel. ",
    disclaimerShort: "Deze site is niet van Meesman Indexbeleggen en is geen advies. De getoonde koersen zijn schattingen; alleen de handelskoers van Meesman telt. U kunt aan deze site geen rechten ontlenen.",
    disclaimerLong: "<strong>Disclaimer.</strong> Dit is een onafhankelijk, onofficieel open source project zonder enige band met Meesman Indexbeleggen N.V. De schattingen worden automatisch berekend uit publieke koersen van beursgenoteerde indexfondsen (ETF's) en wisselkoersen, en uit de handelskoersen die Meesman zelf publiceert. Ze kunnen fout, vertraagd of onvolledig zijn. Dit is geen beleggingsadvies en u kunt aan deze site geen enkel recht ontlenen. Voor uw echte koersen en transacties: zie <a href=\"https://www.meesman.nl\" rel=\"noopener\">meesman.nl</a>.",
    estNow: "Geschatte waarde nu",
    loading: "Gegevens laden…",
    loadError: "Kon de gegevens niet laden. Probeer het later opnieuw.",
    updated: "Bijgewerkt",
    marketData: "laatste marktkoers",
    vsOfficial: "t.o.v. handelskoers",
    today: "1 dag",
    band: "90%-band",
    estimate: "Schatting",
    bandLegend: "90%-onzekerheidsband",
    official: "Handelskoers Meesman",
    lastOfficial: "Laatste handelskoers",
    since: "Schatting sinds dan",
    nextOfficial: "Volgende handelskoers (verwacht)",
    model: "Model",
    accrual: "Rente-opbouw",
    perYear: "per jaar",
    accuracy: "Nauwkeurigheid (laatste {n} weken)",
    accuracyVal: "mediane afwijking {mae}%, {hit}% binnen de band",
    tableTitle: "Tabel: handelskoers vs. schatting vooraf (laatste 26 weken)",
    colDate: "Datum", colOfficial: "Handelskoers", colEst: "Schatting", colDiff: "Verschil",
    ranges: { "1D": "1D", "5D": "5D", "1M": "1M", "3M": "3M", "1Y": "1J", "5Y": "5J" },
    noData: "Geen schatting beschikbaar voor deze periode.",
    whyTitle: "Waarom deze site?",
    whyBody: "<p>Meesman-fondsen worden één keer per week verhandeld, passend bij beleggen voor de lange termijn. Wil je in tijden van hoge volatiliteit toch tussendoor zien hoe de onderliggende indexen presteren en welke trend ze laten zien? Deze site vertaalt die beweging naar een geschatte koers per fonds, met een marge erbij, voor iedereen die in de indexfondsen van Meesman belegt.</p>",
    howTitle: "Hoe werkt het?",
    howBody: "<p>De fondsen beleggen in brede MSCI- en Bloomberg-indexen waarvan dagelijks en zelfs per minuut vergelijkbare beursfondsen (ETF's) worden verhandeld.</p><p>Per fonds bepalen we met een regressie op de wekelijkse koersen van de afgelopen twee jaar hoe het fonds meebeweegt met die ETF's (wereld, opkomende markten, small caps, obligaties), omgerekend naar euro. Vanaf de laatste handelskoers rekenen we zo een geschatte koers uit, dagelijks of per 5 minuten, afhankelijk van de databron. Na sluiting van de Europese beurs gebruiken we de Amerikaanse notering plus de EUR/USD-koers, omdat de Meesman-koers ook de Amerikaanse slotkoersen meeneemt.</p><p>De band laat zien hoe groot de afwijking in het verleden was (90% van de weken viel erbinnen, gemeten zonder vooruitkijken). Hoe langer geleden de laatste handelskoers, hoe breder de band. Het Rentefonds wordt geschat met de recente rente-opbouw.</p>",
    sources: "Bronnen: handelskoersen van meesman.nl, ETF- en wisselkoersen via Yahoo Finance (kunnen 15 minuten vertraagd zijn).",
    openSource: "Open source onder de 0BSD-licentie: vrij te gebruiken, aan te passen en te verspreiden. Broncode, model en verbeteringen: <a href=\"https://github.com/hepfister/meesman-tracker\" rel=\"noopener\">GitHub</a>.",
    classLabel: "klasse",
    secondaryTitle: "Overige fondsen",
    marketLoad: "Toon marktgrafiek",
    marketConsent: "Dit laadt een grafiek van TradingView. TradingView kan daarbij cookies plaatsen.",
    privacyTitle: "Privacy",
    privacyBody: "<p>Deze site gebruikt geen cookies, geen analytics en geen advertenties. Hij draait op Cloudflare, dat voor het afleveren van de pagina je IP-adres verwerkt (zie het <a href=\"https://www.cloudflare.com/privacypolicy/\" rel=\"noopener\">privacybeleid van Cloudflare</a>). Je keuze voor taal, fonds en periode wordt alleen in je eigen browser bewaard.</p><p>De marktgrafiek van TradingView wordt pas geladen als je erop klikt. TradingView kan dan cookies plaatsen volgens zijn eigen <a href=\"https://www.tradingview.com/privacy-policy/\" rel=\"noopener\">privacybeleid</a>.</p>",
    marketTitle: "Markt nu (TradingView, alleen ter illustratie)",
    marketNote: "Het verloop van de onderliggende wereldwijde markt vandaag. Onze schatting hierboven wordt één keer per dag bijgewerkt.",
  },
  en: {
    title: "Unofficial Meesman fund tracker",
    subtitle: "Estimated prices of the Meesman funds between their weekly trading prices, live during market hours.",
    subtitleDaily: "Estimated daily prices of the Meesman funds between their weekly trading prices.",
    disclaimerTitle: "Unofficial. ",
    disclaimerShort: "This site is not run by Meesman Indexbeleggen and is not advice. Prices shown are estimates; only Meesman's own trading price counts. No rights can be derived from this site.",
    disclaimerLong: "<strong>Disclaimer.</strong> This is an independent, unofficial open source project with no connection to Meesman Indexbeleggen N.V. Estimates are computed automatically from public prices of exchange-traded index funds (ETFs), exchange rates and the trading prices Meesman publishes. They may be wrong, delayed or incomplete. This is not investment advice and no rights whatsoever can be derived from this site. For your actual prices and transactions see <a href=\"https://www.meesman.nl\" rel=\"noopener\">meesman.nl</a>.",
    estNow: "Estimated value now",
    loading: "Loading data…",
    loadError: "Could not load data. Please try again later.",
    updated: "Updated",
    marketData: "latest market price",
    vsOfficial: "vs. trading price",
    today: "1 day",
    band: "90% band",
    estimate: "Estimate",
    bandLegend: "90% uncertainty band",
    official: "Meesman trading price",
    lastOfficial: "Last trading price",
    since: "Estimate since then",
    nextOfficial: "Next trading price (expected)",
    model: "Model",
    accrual: "Interest accrual",
    perYear: "per year",
    accuracy: "Accuracy (last {n} weeks)",
    accuracyVal: "median error {mae}%, {hit}% inside the band",
    tableTitle: "Table: trading price vs. prior estimate (last 26 weeks)",
    colDate: "Date", colOfficial: "Trading price", colEst: "Estimate", colDiff: "Difference",
    ranges: { "1D": "1D", "5D": "5D", "1M": "1M", "3M": "3M", "1Y": "1Y", "5Y": "5Y" },
    noData: "No estimate available for this period.",
    whyTitle: "Why this site?",
    whyBody: "<p>Meesman funds trade once a week, in keeping with long-term investing. Want to see between trading days, in volatile times, how the underlying indexes are performing and trending? This site translates that movement into an estimated price per fund, with a margin, for anyone who invests in Meesman's index funds.</p>",
    howTitle: "How does it work?",
    howBody: "<p>The funds track broad MSCI and Bloomberg indexes, and comparable exchange-traded funds (ETFs) trade every day, minute by minute.</p><p>For each fund a regression on two years of weekly prices tells us how the fund moves with those ETFs (world, emerging markets, small caps, bonds), converted to euro. Starting from the last trading price we compute an estimated price, daily or every 5 minutes depending on the data source. After European markets close we use the US listing plus EUR/USD, because Meesman's price also reflects US closing prices.</p><p>The band shows how large the error has been in the past (90% of weeks fell inside it, measured without look-ahead). The longer since the last trading price, the wider the band. The money market fund is estimated from its recent interest accrual.</p>",
    sources: "Sources: trading prices from meesman.nl, ETF and FX prices via Yahoo Finance (may be delayed by 15 minutes).",
    openSource: "Open source under the 0BSD licence: free to use, modify and share. Source code, model and contributions: <a href=\"https://github.com/hepfister/meesman-tracker\" rel=\"noopener\">GitHub</a>.",
    classLabel: "class",
    secondaryTitle: "Other funds",
    marketLoad: "Show market chart",
    marketConsent: "This loads a chart from TradingView, which may set cookies.",
    privacyTitle: "Privacy",
    privacyBody: "<p>This site uses no cookies, no analytics and no ads. It runs on Cloudflare, which processes your IP address to deliver the page (see <a href=\"https://www.cloudflare.com/privacypolicy/\" rel=\"noopener\">Cloudflare's privacy policy</a>). Your choice of language, fund and period is stored only in your own browser.</p><p>The TradingView market chart is loaded only when you click it. TradingView may then set cookies under its own <a href=\"https://www.tradingview.com/privacy-policy/\" rel=\"noopener\">privacy policy</a>.</p>",
    marketTitle: "Market now (TradingView, for illustration only)",
    marketNote: "Today's move of the underlying market. Our estimate above is updated once a day.",
  },
};

const RANGE_SETS = {
  intraday: {
    "1D": { res: "5m", days: 1 },
    "5D": { res: "5m", days: 5 },
    "1M": { res: "1h", days: 22 },
    "3M": { res: "1h", days: 66 },
    "1Y": { res: "1d", days: 260 },
    "5Y": { res: "1d", days: 99999 },
  },
  daily: {
    "1M": { res: "1d", days: 22 },
    "3M": { res: "1d", days: 66 },
    "1Y": { res: "1d", days: 260 },
    "5Y": { res: "1d", days: 99999 },
  },
};
let RANGES = RANGE_SETS.intraday;
const fineRes = () => (state.data.series["5m"] ? "5m" : "1d");

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

const state = {
  lang: store.get("lang") || ((navigator.language || "nl").toLowerCase().startsWith("nl") ? "nl" : "en"),
  fund: new URLSearchParams(location.search).get("fund") || store.get("fund") || "AWT_A",
  range: store.get("range") || "5D",
  data: null,
  est: {},
};
if (store.get("lang")) state.lang = store.get("lang");

const $ = (id) => document.getElementById(id);
const t = (k) => T[state.lang][k];
const locale = () => (state.lang === "nl" ? "nl-NL" : "en-GB");
const TZ = "Europe/Amsterdam";
const eur = (v, d = 2) => v == null ? "–" : new Intl.NumberFormat(locale(), { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const pct = (v, d = 2, sign = true) => {
  if (v == null) return "–";
  if (Math.abs(v) < 0.5 * 10 ** -(d + 2)) v = 0; // avoid "-0,00%"
  return (sign && v > 0 ? "+" : "") + new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v * 100) + "%";
};
const fmtDate = (iso, opts = { weekday: "short", day: "numeric", month: "short", year: "numeric" }) =>
  new Intl.DateTimeFormat(locale(), { ...opts, timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z"));
const fmtTime = (unix, opts) => new Intl.DateTimeFormat(locale(), { timeZone: TZ, ...opts }).format(new Date(unix * 1000));
const dateOf = (unix) => new Date(unix * 1000).toISOString().slice(0, 10);
const fundName = (f) => `${f[state.lang]}${f.cls ? ` (${f.cls})` : ""}`;
const cls = (v) => (v > 5e-5 ? "up" : v < -5e-5 ? "down" : ""); // same rounding as pct()

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
const SVGNS = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function applyI18n() {
  document.documentElement.lang = state.lang;
  document.title = t("title");
  for (const e of document.querySelectorAll("[data-i18n]")) e.textContent = t(e.dataset.i18n);
  for (const e of document.querySelectorAll("[data-i18n-html]")) e.innerHTML = t(e.dataset.i18nHtml); // static strings from T only
  for (const b of document.querySelectorAll("button.lang")) b.setAttribute("aria-pressed", String(b.dataset.lang === state.lang));
  $("sources").textContent = t("sources");
}

function estFor(fund, res, chart = false) {
  const key = fund.id + res + (chart ? "c" : "");
  if (!state.est[key]) state.est[key] = estimate(fund, state.data.series[res], { chart });
  return state.est[key];
}

function renderStatus() {
  if (!state.data.series["5m"]) document.querySelector("[data-i18n=subtitle]").textContent = t("subtitleDaily");
  const d = state.data;
  const s5 = d.series[fineRes()];
  const last = s5.t[s5.t.length - 1];
  $("status").textContent = `${t("updated")}: ${fmtTime(Date.parse(d.generatedAt) / 1000, { dateStyle: "medium", timeStyle: "short" })} · ${t("marketData")}: ${fmtTime(last, { weekday: "short", hour: "2-digit", minute: "2-digit" })}`;
}

function sparkline(e, nDays = 5) {
  const n = e.t.length;
  const days = new Set();
  let start = n - 1;
  for (; start >= 0; start--) { days.add(dateOf(e.t[start])); if (days.size > nDays) break; }
  const ys = [];
  for (let i = Math.max(start + 1, 0); i < n; i++) if (e.est[i] != null) ys.push(e.est[i]);
  const s = svg("svg", { viewBox: "0 0 100 30", preserveAspectRatio: "none", "aria-hidden": "true" });
  if (ys.length < 2) return s;
  const mn = Math.min(...ys), mx = Math.max(...ys), r = mx - mn || 1;
  const d = ys.map((y, i) => `${i ? "L" : "M"}${(i / (ys.length - 1)) * 100},${28 - ((y - mn) / r) * 26}`).join("");
  s.append(svg("path", { d, fill: "none", stroke: "var(--series-1)", "stroke-width": 1.5, "vector-effect": "non-scaling-stroke", "stroke-linejoin": "round" }));
  return s;
}

function renderCards() {
  const box = $("cards"), box2 = $("cards-secondary");
  box.replaceChildren();
  box2.replaceChildren();
  for (const f of state.data.funds) {
    const s = summary(f, state.data.series[fineRes()]);
    const card = el("button", { class: "card", "aria-current": String(f.id === state.fund), onclick: () => selectFund(f.id) },
      el("span", { class: "name" }, fundName(f)),
      el("span", { class: "value num" }, s ? eur(s.est, 2) : "–"),
      el("span", { class: "row" },
        el("span", {}, el("span", { class: cls(s?.vsOfficial) + " num" }, pct(s?.vsOfficial)), " ", t("vsOfficial")),
        el("span", {}, el("span", { class: cls(s?.day) + " num" }, pct(s?.day)), " ", t("today"))),
      el("span", { class: "row" }, el("span", {}, `${t("band")} ±${pct(s?.bandPct, 2, false)}`),
        el("span", {}, s?.lastOfficial ? fmtDate(s.lastOfficial[0], { day: "numeric", month: "short" }) + ": " + eur(s.lastOfficial[1], 2) : "")),
      sparkline(estFor(f, fineRes()), fineRes() === "5m" ? 5 : 22));
    (f.secondary ? box2 : box).append(card);
  }
  $("secondary").hidden = !box2.children.length;
}

function selectFund(id) {
  state.fund = id;
  store.set("fund", id);
  renderCards();
  renderDetail();
  if (innerWidth < 700) $("detail").scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderDetail() {
  const f = state.data.funds.find((x) => x.id === state.fund) || state.data.funds[0];
  state.fund = f.id;
  $("detail").hidden = false;
  $("d-name").textContent = fundName(f);
  $("d-meta").textContent = [f.isin, f.fee != null ? `${t("model") === "Model" ? "" : ""}${pct(f.fee / 100, 2, false)} ${state.lang === "nl" ? "fondskosten" : "fund costs"}` : null].filter(Boolean).join(" · ");
  const s = summary(f, state.data.series[fineRes()]);
  $("d-value").textContent = s ? eur(s.est, 4) : "–";
  $("d-value").className = "hero-value num";
  $("d-band").textContent = s ? `${t("band")}: ${eur(s.lo, 2)} – ${eur(s.hi, 2)}` : "";

  const rb = $("ranges");
  rb.replaceChildren();
  for (const r of Object.keys(RANGES)) {
    rb.append(el("button", { role: "tab", "aria-selected": String(r === state.range), onclick: () => { state.range = r; store.set("range", r); renderDetail(); if (r === "5Y") ensureHistory(); } }, t("ranges")[r]));
  }
  $("legend").replaceChildren(
    el("span", {}, el("i", { class: "key-line" }), t("estimate")),
    el("span", {}, el("i", { class: "key-band" }), t("bandLegend")),
    el("span", {}, el("i", { class: "key-dot" }), t("official")),
  );
  drawChart(f);
  renderMarketWidget(f);
  renderFacts(f, s);
  renderTable(f);
}

function renderFacts(f, s) {
  const m = f.model;
  const items = [];
  const lo = f.anchors.filter((a) => a[2] === "p").at(-1);
  if (lo) items.push([t("lastOfficial"), `${eur(lo[1], 4)} (${fmtDate(lo[0])})`]);
  if (s) items.push([t("since"), pct(s.vsOfficial)]);
  if (lo) items.push([t("nextOfficial"), fmtDate(nextMeesmanDay(lo[0], new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" })))]);
  if (m.type === "factor") {
    items.push([t("model"), Object.entries(m.weights).map(([k, w]) => `${Math.round(w * 100)}% ${state.data.factors[k][state.lang]}`).join(", ")]);
  } else {
    items.push([t("model"), `${t("accrual")} ${pct(m.annual, 2, false)} ${t("perYear")}`]);
  }
  if (m.backtest?.n) {
    items.push([t("accuracy").replace("{n}", m.backtest.n),
      t("accuracyVal").replace("{mae}", new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(m.backtest.medianAbsErrPct)).replace("{hit}", Math.round(m.backtest.hit90 * 100))]);
  }
  const dl = el("dl", { class: "facts" });
  for (const [k, v] of items) dl.append(el("div", {}, el("dt", {}, k), el("dd", {}, v)));
  $("facts").replaceWith(dl);
  dl.id = "facts";
}

function renderTable(f) {
  const anchorNav = Object.fromEntries(f.anchors.map((a) => [a[0], a[1]]));
  const rows = f.backtest.slice(-26).reverse();
  const tb = el("table", {},
    el("thead", {}, el("tr", {}, ...["colDate", "colOfficial", "colEst", "colDiff"].map((k) => el("th", {}, t(k))))));
  const body = el("tbody");
  for (const [d0, d1, y, p] of rows) {
    const nav0 = anchorNav[d0];
    if (!nav0) continue;
    const off = nav0 * Math.exp(y), est = nav0 * Math.exp(p);
    body.append(el("tr", {}, el("td", {}, fmtDate(d1)), el("td", {}, eur(off, 4)), el("td", {}, eur(est, 4)), el("td", {}, pct(off / est - 1))));
  }
  tb.append(body);
  $("table").replaceChildren(tb);
}

// Live market view (display only, nothing is computed from it). Used when our own estimate is daily.
function renderMarketWidget(f) {
  const box = $("market");
  const show = !state.data.series["5m"] && f.tv;
  box.hidden = !show;
  if (!show) return;
  const consent = store.get("tv") === "1";
  const key = `${f.tv}|${state.lang}|${consent}`;
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  if (!consent) {
    // third-party script only after an explicit click (no cookie banner needed)
    const btn = el("button", { class: "load-market", onclick: () => { store.set("tv", "1"); renderMarketWidget(f); } }, t("marketLoad"));
    $("market-widget").replaceChildren(el("div", { class: "market-consent" }, btn, el("p", { class: "muted" }, t("marketConsent"))));
    return;
  }
  const holder = el("div", { class: "tradingview-widget-container" }, el("div", { class: "tradingview-widget-container__widget" }));
  const sc = document.createElement("script");
  sc.src = "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js";
  sc.async = true;
  sc.textContent = JSON.stringify({
    symbol: f.tv, width: "100%", height: 220, locale: state.lang === "nl" ? "nl_NL" : "en", dateRange: "1D",
    colorTheme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light", isTransparent: true, autosize: true,
  });
  holder.append(sc);
  $("market-widget").replaceChildren(holder);
}

// ---------- chart ----------

function niceTicks(min, max, count = 5) {
  const span = max - min || Math.abs(max) || 1;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || 10 * mag;
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return { ticks: out, step };
}

function drawChart(f) {
  const range = RANGES[state.range];
  const e = estFor(f, range.res, true);
  const box = $("chart");
  box.replaceChildren();
  // visible indices: last N trading dates with an estimate
  const idx = [];
  const dates = new Set();
  for (let i = e.t.length - 1; i >= 0; i--) {
    if (e.est[i] == null) continue;
    const d = dateOf(e.t[i]);
    if (!dates.has(d)) { if (dates.size >= range.days) break; dates.add(d); }
    idx.push(i);
  }
  idx.reverse();
  if (idx.length < 2) { box.append(el("p", { class: "muted" }, t("noData"))); return; }

  const firstDate = dateOf(e.t[idx[0]]), lastDate = dateOf(e.t[idx.at(-1)]);
  const official = f.anchors.filter((a) => a[2] === "p" && a[0] >= firstDate && a[0] <= lastDate);
  const W = box.clientWidth || 800, H = box.clientHeight || 320;
  const m = { l: 56, r: 12, t: 10, b: 26 };
  let ymin = Infinity, ymax = -Infinity;
  for (const i of idx) { ymin = Math.min(ymin, e.lo[i]); ymax = Math.max(ymax, e.hi[i]); }
  for (const a of official) { ymin = Math.min(ymin, a[1]); ymax = Math.max(ymax, a[1]); }
  const pad = (ymax - ymin) * 0.06 || ymax * 0.005;
  ymin -= pad; ymax += pad;
  const { ticks } = niceTicks(ymin, ymax, 5);
  const x = (k) => m.l + (k / (idx.length - 1)) * (W - m.l - m.r);
  const y = (v) => m.t + (1 - (v - ymin) / (ymax - ymin)) * (H - m.t - m.b);

  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${fundName(f)} – ${t("estimate")}` });
  // grid + y labels
  for (const v of ticks) {
    s.append(svg("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: "var(--grid)", "stroke-width": 1 }));
    const tx = svg("text", { x: m.l - 6, y: y(v) + 4, "text-anchor": "end" });
    tx.textContent = new Intl.NumberFormat(locale(), { minimumFractionDigits: ticks.length && Math.abs(ticks[1] - ticks[0]) < 0.1 ? 2 : Math.abs(ticks[1] - ticks[0]) < 1 ? 1 : 0, maximumFractionDigits: 2 }).format(v);
    s.append(tx);
  }
  // x labels at date/period boundaries
  const labelFor = (i) => {
    const tt = e.t[i];
    if (state.range === "1D") return fmtTime(tt, { hour: "2-digit", minute: "2-digit" });
    if (state.range === "5D") return fmtTime(tt, { weekday: "short", day: "numeric" });
    if (state.range === "5Y") return fmtTime(tt, { month: "short", year: "numeric" });
    return fmtTime(tt, { day: "numeric", month: "short" });
  };
  const boundaries = [];
  for (let k = 0; k < idx.length; k++) {
    const i = idx[k], prev = k ? idx[k - 1] : null;
    let isB;
    if (state.range === "1D") isB = prev == null || Math.floor(e.t[i] / 3600) !== Math.floor(e.t[prev] / 3600);
    else if (state.range === "5Y" || state.range === "1Y") isB = prev == null || dateOf(e.t[i]).slice(0, 7) !== dateOf(e.t[prev]).slice(0, 7);
    else isB = prev == null || dateOf(e.t[i]) !== dateOf(e.t[prev]);
    if (isB) boundaries.push(k);
  }
  const maxLabels = Math.max(2, Math.floor((W - m.l - m.r) / 80));
  const every = Math.ceil(boundaries.length / maxLabels);
  boundaries.forEach((k, j) => {
    if (j % every) return;
    if (x(k) + 44 > W - m.r + 6) return; // no room for the label at the right edge
    if (state.range !== "1D" && k > 0) s.append(svg("line", { x1: x(k), x2: x(k), y1: m.t, y2: H - m.b, stroke: "var(--grid)", "stroke-width": 1 }));
    const tx = svg("text", { x: x(k) + 3, y: H - 8, "text-anchor": "start" });
    tx.textContent = labelFor(idx[k]);
    s.append(tx);
  });

  // segments per anchor (band and line reset at each new trading price)
  const segs = [];
  for (let k = 0; k < idx.length; k++) {
    const a = e.anchor[idx[k]];
    if (!segs.length || segs.at(-1).a !== a) segs.push({ a, ks: [] });
    segs.at(-1).ks.push(k);
  }
  // a segment starts at its official price when that price falls inside the visible range
  segs.forEach((sg, j) => {
    const pk = j ? segs[j - 1].ks.at(-1) : null, an = f.anchors[sg.a];
    sg.start = pk != null && an && dateOf(e.t[idx[pk]]) === an[0] ? `${x(pk)},${y(an[1])}` : null;
  });
  for (const sg of segs) {
    const up = sg.ks.map((k) => `${x(k)},${y(e.hi[idx[k]])}`);
    const dn = sg.ks.slice().reverse().map((k) => `${x(k)},${y(e.lo[idx[k]])}`);
    if (sg.start) { up.unshift(sg.start); dn.push(sg.start); }
    s.append(svg("path", { d: `M${up.join("L")}L${dn.join("L")}Z`, fill: "var(--band)", stroke: "none" }));
  }
  for (const sg of segs) {
    const pts = (sg.start ? [sg.start] : []).concat(sg.ks.map((k) => `${x(k)},${y(e.est[idx[k]])}`));
    if (pts.length < 2) continue;
    const d = "M" + pts.join("L");
    s.append(svg("path", { d, fill: "none", stroke: "var(--series-1)", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
  }
  // last point marker (official dots are drawn on top of it)
  const lastK = idx.length - 1;
  s.append(svg("circle", { cx: x(lastK), cy: y(e.est[idx[lastK]]), r: 4, fill: "var(--series-1)", stroke: "var(--surface-1)", "stroke-width": 2 }));
  // official prices: placed at the close of their trading date
  const officialAt = new Map();
  for (const a of official) {
    let kk = -1;
    for (let k = 0; k < idx.length; k++) if (dateOf(e.t[idx[k]]) <= a[0]) kk = k;
    if (kk < 0) continue;
    officialAt.set(kk, a);
    s.append(svg("circle", { cx: x(kk), cy: y(a[1]), r: 4.5, fill: "var(--series-2)", stroke: "var(--surface-1)", "stroke-width": 2 }));
  }

  // hover layer
  const cross = svg("line", { y1: m.t, y2: H - m.b, stroke: "var(--text-secondary)", "stroke-width": 1, visibility: "hidden" });
  const dot = svg("circle", { r: 4, fill: "var(--series-1)", stroke: "var(--surface-1)", "stroke-width": 2, visibility: "hidden" });
  s.append(cross, dot);
  const hit = svg("rect", { x: m.l, y: 0, width: W - m.l - m.r, height: H, fill: "transparent" });
  s.append(hit);
  const tip = $("tooltip");
  const showAt = (clientX) => {
    const r = s.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    const k = Math.max(0, Math.min(idx.length - 1, Math.round(((px - m.l) / (W - m.l - m.r)) * (idx.length - 1))));
    const i = idx[k];
    cross.setAttribute("x1", x(k)); cross.setAttribute("x2", x(k)); cross.setAttribute("visibility", "visible");
    dot.setAttribute("cx", x(k)); dot.setAttribute("cy", y(e.est[i])); dot.setAttribute("visibility", "visible");
    const when = range.res === "1d" ? fmtDate(dateOf(e.t[i])) : fmtTime(e.t[i], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const rows = [el("div", { class: "tt-date" }, when),
      el("div", { class: "tt-row" }, el("i", { class: "key-line" }), el("b", {}, eur(e.est[i], 4)), el("span", { class: "muted" }, t("estimate"))),
      el("div", { class: "tt-row muted" }, el("i", { class: "key-band" }), `${eur(e.lo[i], 2)} – ${eur(e.hi[i], 2)}`)];
    // official price on this date (if any)
    for (const [kk, a] of officialAt) if (kk === k) rows.push(el("div", { class: "tt-row" }, el("i", { class: "key-dot" }), el("b", {}, eur(a[1], 4)), el("span", { class: "muted" }, t("official"))));
    tip.replaceChildren(...rows);
    tip.hidden = false;
    const detailR = $("detail").getBoundingClientRect();
    const left = r.left - detailR.left + (x(k) / W) * r.width;
    const tw = tip.offsetWidth;
    tip.style.left = `${Math.min(Math.max(left + 12, 8), detailR.width - tw - 8)}px`;
    tip.style.top = `${r.top - detailR.top + 8}px`;
    if (left + 12 + tw > detailR.width - 8) tip.style.left = `${Math.max(left - tw - 12, 8)}px`;
  };
  const hide = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); };
  hit.addEventListener("pointermove", (ev) => showAt(ev.clientX));
  hit.addEventListener("pointerdown", (ev) => showAt(ev.clientX));
  hit.addEventListener("pointerleave", hide);
  box.append(s);
}

// ---------- boot ----------

const dataSrc = () => new URLSearchParams(location.search).get("src") || "/api/data.json";

// The page data holds ~14 months of daily points; the full history is loaded for the 5Y chart only.
async function ensureHistory() {
  if (state.history || !state.data?.series["1d"]?.trimmed) return;
  try {
    const res = await fetch(dataSrc().replace("data", "history"));
    if (!res.ok) return;
    state.history = (await res.json())["1d"];
  } catch { return; }
  mergeHistory();
  if (state.range === "5Y") renderDetail();
}

function mergeHistory() {
  const h = state.history, d = state.data?.series["1d"];
  if (!h || !d?.trimmed) return;
  const last = h.t.at(-1);
  const k = d.t.findIndex((t) => t > last);
  const merged = {};
  for (const [key, v] of Object.entries(h)) merged[key] = Array.isArray(v) ? v.concat(k < 0 ? [] : d[key]?.slice(k) ?? []) : v;
  merged.live = d.live;
  state.data.series["1d"] = merged;
  for (const key of Object.keys(state.est)) if (key.includes("1d")) delete state.est[key];
}

async function load() {
  $("status").textContent = t("loading");
  const src = dataSrc();
  try {
    const res = await fetch(src, { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    state.data = await res.json();
    state.est = {};
    mergeHistory();
  } catch (e) {
    $("status").textContent = t("loadError");
    return;
  }
  renderAll();
  if (state.range === "5Y") ensureHistory();
}

function renderAll() {
  applyI18n();
  if (!state.data) return;
  RANGES = RANGE_SETS[state.data.series["5m"] ? "intraday" : "daily"];
  if (!RANGES[state.range]) state.range = Object.keys(RANGES)[0];
  renderStatus();
  renderCards();
  renderDetail();
}

for (const b of document.querySelectorAll("button.lang")) {
  b.addEventListener("click", () => { state.lang = b.dataset.lang; store.set("lang", state.lang); renderAll(); });
}
let rz;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => state.data && drawChart(state.data.funds.find((f) => f.id === state.fund)), 150); });
applyI18n();
load();
setInterval(() => { if (!document.hidden) load(); }, 5 * 60 * 1000);
