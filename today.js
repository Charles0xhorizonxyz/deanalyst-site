// "Know this today" on Home (decisions 316, 325): news that could make an analyst revise a forecast. No network, no page.
const DAY = 864e5;
/** For thirty days, the newest first; none from the future. */
export const newsOn = (news, day) => news.filter((n) => n.date <= day && Date.parse(day) - Date.parse(n.date) <= 30 * DAY).sort((a, b) => b.date.localeCompare(a.date));
/** News of the reader's stocks, and the rest: no piece in both. */
export const partsFor = (news, ids) => ({ mine: news.filter((n) => n.companies.some((id) => ids.has(id))), rest: news.filter((n) => !n.companies.some((id) => ids.has(id))) });
/** The days to come, such as a meeting of the Federal Reserve: the next three. */
export const aheadOn = (dates, day) => dates.filter((d) => d.date >= day).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
/** The ten-year government rate and how far it moved in about a month: { date, rate, since, move }, in parts of one. days: { day: [[years, rate]] }. */
export function rateMove(days, years = 10) {
  const all = Object.keys(days).sort(), last = all.at(-1), of = (d) => days[d].find(([y]) => y === years)?.[1]; if (!last || of(last) == null) return null;
  const since = all.find((d) => Date.parse(last) - Date.parse(d) <= 31 * DAY);
  return { date: last, rate: of(last), since, move: since === last || of(since) == null ? null : of(last) - of(since) };
}
