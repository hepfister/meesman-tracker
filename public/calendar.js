// Trading calendar shared by the browser, the Worker and the tests.
// Uses the days on which the European exchanges (Euronext and Xetra) are closed. The model's
// proxies trade there, so on these days no new market information arrives.

const iso = (d) => d.toISOString().slice(0, 10);

/** Easter Sunday (Gregorian), as a UTC date. */
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, month - 1, day));
}

const cache = new Map();
/** Exchange holidays of a year: New Year, Good Friday, Easter Monday, 1 May, 24-26 and 31 December. */
export function holidays(y) {
  if (!cache.has(y)) {
    const e = easter(y).getTime();
    const set = new Set([`${y}-01-01`, iso(new Date(e - 2 * 864e5)), iso(new Date(e + 864e5)), `${y}-05-01`, `${y}-12-24`, `${y}-12-25`, `${y}-12-26`, `${y}-12-31`]);
    cache.set(y, set);
  }
  return cache.get(y);
}

export function isTradingDay(dateIso) {
  const d = new Date(dateIso + "T12:00:00Z");
  const wd = d.getUTCDay();
  return wd !== 0 && wd !== 6 && !holidays(d.getUTCFullYear()).has(dateIso);
}

/** Trading days between two unix times, fractional (partial days at both ends count pro rata). */
export function tradingDaysBetween(t0, t1) {
  if (t1 <= t0) return 0;
  let days = 0;
  for (let start = Math.floor(t0 / 86400) * 86400; start < t1; start += 86400) {
    const overlap = Math.min(t1, start + 86400) - Math.max(t0, start);
    if (overlap > 0 && isTradingDay(iso(new Date(start * 1000)))) days += overlap / 86400;
  }
  return days;
}

/** Next trading day on or after a date. */
export function tradingDayOnOrAfter(dateIso) {
  const d = new Date(dateIso + "T12:00:00Z");
  while (!isTradingDay(iso(d))) d.setUTCDate(d.getUTCDate() + 1);
  return iso(d);
}

/**
 * When Meesman's next trading price is expected: normally the first Friday after the last one,
 * moved to the next trading day when that Friday is a holiday. Meesman sometimes prices a day or
 * two later; once the expected day has passed without a price, the next trading day from today is shown.
 */
export function nextMeesmanDay(lastIso, todayIso) {
  const d = new Date(lastIso + "T12:00:00Z");
  do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== 5);
  let next = tradingDayOnOrAfter(iso(d));
  if (todayIso && next < todayIso) next = tradingDayOnOrAfter(todayIso);
  return next;
}
