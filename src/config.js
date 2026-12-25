// Funds, proxy instruments and model priors.
// ASSUMPTION: proxies and prior weights were chosen from a regression of Meesman weekly
// prices (2024-2026) on ETF closes; the worker re-fits the weights every run.

export const MEESMAN_XLSX_FALLBACK =
  "https://www.meesman.nl/media/k5wd2q3j/handelskoersen-vanaf-2015-01-05.xlsx";
export const MEESMAN_FUND_PAGE = "https://www.meesman.nl/onze-fondsen/aandelen-wereldwijd-totaal/";

// Yahoo Finance symbols used as building blocks.
export const TICKERS = {
  URTH: "URTH", // iShares MSCI World (NYSE, USD) - defines the world close at US close
  FX: "EURUSD=X", // USD per EUR
  EUNL: "EUNL.DE", // iShares Core MSCI World (Xetra, EUR) - world proxy before US open
  IS3N: "IS3N.DE", // iShares Core MSCI EM IMI (Xetra, EUR)
  IUSN: "IUSN.DE", // iShares MSCI World Small Cap (Xetra, EUR)
  AGGH: "AGGH.AS", // iShares Core Global Aggregate Bond EUR Hedged (Euronext, EUR)
};

// Factors (all expressed in EUR).
export const FACTORS = {
  W: { nl: "Wereld (MSCI World)", en: "World (MSCI World)", kind: "us-with-eu-bridge", primary: "URTH", secondary: "EUNL" },
  EM: { nl: "Opkomende markten", en: "Emerging markets", kind: "single", primary: "IS3N" },
  SC: { nl: "Wereld small caps", en: "World small caps", kind: "single", primary: "IUSN" },
  BOND: { nl: "Wereldwijde obligaties (EUR-hedged)", en: "Global bonds (EUR hedged)", kind: "single", primary: "AGGH" },
};

export const FUNDS = [
  { id: "AWT_A", nl: "Aandelen Wereldwijd Totaal", en: "Global Equity Total", cls: "A", isin: "NL0013689110", fee: 0.4,
    model: "factor", prior: { W: 0.68, EM: 0.14, SC: 0.16 }, tv: "XETR:EUNL" },
  { id: "AWT_B", nl: "Aandelen Wereldwijd Totaal", en: "Global Equity Total", cls: "B", isin: "NL0015000PV3", fee: 0.25,
    model: "factor", prior: { W: 0.68, EM: 0.14, SC: 0.16 }, tv: "XETR:EUNL" },
  { id: "AVT", nl: "Aandelen Verantwoorde Toekomst", en: "Responsible Future Equity", isin: "NL0015000PW1", fee: 0.5,
    model: "factor", prior: { W: 0.78, EM: 0.18 }, tv: "XETR:EUNL" },
  // secondary funds: shown compactly, not the focus of the site
  { id: "OWW", nl: "Obligaties Wereldwijd", en: "Global Bonds", isin: "NL0010436705", fee: 0.5,
    model: "factor", prior: { BOND: 1.0 }, secondary: true, tv: "EURONEXT:AGGH" },
  { id: "RF", nl: "Rentefonds", en: "Money Market Fund", isin: "NL0015001OL5", fee: 0.35, model: "accrual", secondary: true },
  // Closed funds (Ontwikkelde Landen, Opkomende Landen, Kleine Bedrijven) are deliberately not shown.
];

// DATA_MODE "intraday" uses 5m/1h/1d bars, "daily" only 1d bars.
export const MODE_RESOLUTIONS = { intraday: ["5m", "1h", "1d"], daily: ["1d"] };

export const RESOLUTIONS = {
  "5m": { interval: "5m", range: "1mo", step: 300, ttl: 0 },
  "1h": { interval: "1h", range: "6mo", step: 3600, ttl: 3600 },
  "1d": { interval: "1d", range: "5y", step: 86400, ttl: 50 * 60 }, // hourly runs pick up today's running daily bar
};
