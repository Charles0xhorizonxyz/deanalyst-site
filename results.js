// The results companies publish each quarter (decision 123): when the next ones are expected, in what order they show, and how the
// sales reported compare with what the analysts forecast. Pure functions, but for fetchCalendar, which asks the provider with the
// reader's own key.
import { sizeRank } from './groups.js';

const DAY = 86400000;
const plus = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

/**
 * When the next results are expected, from the days of the past ones, newest first: the same weekday a year after the ones of last year, or
 * thirteen weeks after the last when last year's are not known. Many companies also file a notice some weeks before their results (first sales
 * figures, a conference, a new chief): of two days close together, the later is taken, if it is near thirteen weeks after the last (228). A day already past gives `due`: they may come any day.
 */
export function expectedRelease(released, today) {
  const last = released?.[0];
  if (!last) return null;
  const [first, second] = released.map((d) => plus(d, 364)).filter((d) => daysBetween(last, d) > 40).sort();
  const year = second && daysBetween(first, second) < 50 && Math.abs(daysBetween(plus(last, 91), second)) <= 35 ? second : first;
  const date = year && daysBetween(last, year) < 140 ? year : plus(last, 91);
  if (daysBetween(date, today) > 30) return null; // nothing came for a month after the day: the past days are out of date
  return date < today ? { date: today, sure: false, due: true } : { date, sure: false };
}

/** The end, to a few days, of the quarter that results of a given day are about: from the end of a quarter known, thirteen weeks at a time. No company reports within three days. */
export function quarterBehind(end, date) {
  while (daysBetween(plus(end, 91), date) > 3) end = plus(end, 91);
  return end;
}
/** Which quarter of the company's own year ends then, 1 to 4, from the end of one of its years. */
export const ownQuarter = (end, yearEnd) => (((Math.round(daysBetween(yearEnd, end) / 91.3) - 1) % 4) + 4) % 4 + 1;

/**
 * A quarter as the company itself names it, "Q2 2027": counted from one whose name is known, { end, quarter, year }; else by the year the
 * company's year ends in. A year ending around January is named either way, so without a known name only the quarter is said.
 */
export function ownQuarterName(end, yearEnd, named = null) {
  if (named) { const n = named.quarter - 1 + Math.round(daysBetween(named.end, end) / 91.3); return `Q${((n % 4) + 4) % 4 + 1} ${named.year + Math.floor(n / 4)}`; }
  const q = ownQuarter(end, yearEnd), closes = plus(end, (4 - q) * 91 - 14);
  return closes.slice(5, 7) === '01' ? `Q${q}` : `Q${q} ${closes.slice(0, 4)}`;
}

/** The name of the quarter n after (or before) a named one: "Q3 2026" and 2 give "Q1 2027". */
export function stepQuarter(name, n) {
  const [, q, year] = /^Q(\d) (\d{4})$/.exec(name), at = Number(year) * 4 + Number(q) - 1 + n;
  return `Q${((at % 4) + 4) % 4 + 1} ${Math.floor(at / 4)}`;
}

/** The reader's own stocks first, then the largest companies, the most followed, the soonest (or, for `past`, the latest). */
export function orderResults(rows, { past = false } = {}) {
  return [...rows].sort((a, b) => (b.mine === true) - (a.mine === true) || sizeRank(a.size) - sizeRank(b.size) || (b.followers ?? 0) - (a.followers ?? 0)
    || (past ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || (b.big ?? 0) - (a.big ?? 0));
}

/** Sales an analysis forecasts for the k-th quarter after its last reported one (0 is the next), its scenarios by their weights. */
export function salesAhead(recent, scenarios, k = 0) {
  if (!(k >= 0 && k < 4) || !(recent?.[k] > 0)) return null;
  const all = scenarios.reduce((a, s) => a + s.weight, 0);
  return all > 0 ? scenarios.reduce((a, s) => a + s.weight * recent[k] * (1 + s.path.growth[k]), 0) / all : null;
}

/** The provider's calendar: { symbol: [{ date, hour, expected, actual }] }, sales in dollars. */
export function readCalendar(j) {
  const out = {};
  for (const x of j?.earningsCalendar ?? []) {
    if (!/^[A-Z][A-Z0-9.-]{0,9}$/.test(x?.symbol ?? '') || !/^\d{4}-\d\d-\d\d$/.test(x.date ?? '')) continue;
    (out[x.symbol] ??= []).push({ date: x.date, hour: ['bmo', 'amc', 'dmh'].includes(x.hour) ? x.hour : null, expected: x.revenueEstimate > 0 ? x.revenueEstimate : null, actual: x.revenueActual > 0 ? x.revenueActual : null });
  }
  for (const xs of Object.values(out)) xs.sort((a, b) => a.date.localeCompare(b.date));
  return out;
}
/** Three weeks back and five ahead, a week at a time: one long answer would be cut. Gives { calendar, error }. */
export async function fetchCalendar(key, { today = new Date().toISOString().slice(0, 10), fetch = globalThis.fetch, gapMs = 150 } = {}) {
  const calendar = {};
  if (!key) return { calendar, error: 'key' };
  for (let w = -3; w < 5; w++) {
    let res;
    try { res = await fetch(`https://finnhub.io/api/v1/calendar/earnings?from=${plus(today, w * 7)}&to=${plus(today, w * 7 + 6)}&token=${encodeURIComponent(key)}`); } catch { return { calendar, error: 'network' }; }
    if (!res.ok) return { calendar, error: res.status === 401 || res.status === 403 ? 'key' : res.status === 429 ? 'limit' : 'network' };
    for (const [s, xs] of Object.entries(readCalendar(await res.json().catch(() => null)))) (calendar[s] ??= []).push(...xs);
    if (gapMs) await new Promise((r) => { setTimeout(r, gapMs); });
  }
  return { calendar, error: null };
}
