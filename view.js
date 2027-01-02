// An analyst's own forecast, brought to the quarters the engine reads (decision 178, founder: the best basis is what the company expects of the coming
// quarter, then the analyst's judgement; a rate on the same quarter of the year before keeps the season). Pure: no DOM, no network.
//   sales   the next eight quarters, in billions of dollars
//   growth  a year, in percent: year 3, year 4, year 5, by year 10, years 11 to 20, years 21 to 30, for ever
//   margin  free cash flow margin, in percent: years 1, 2, 3, 4, 5, by year 10, years 11 to 20, years 21 to 30, for ever
//   spread  the return asked above the government rate, in points
export const VIEW_LENGTHS = [...Array(40).fill(1), 40, 40, 4];
const YEARS = 40, round = (x, n) => Math.round(x * 10 ** n) / 10 ** n;
/** Straight lines between points [quarter, value]; level before the first and after the last. */
export function line(points, q) {
  if (q <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) { const [a, x] = points[i - 1], [b, y] = points[i]; if (q <= b) return x + ((y - x) * (q - a)) / (b - a); }
  return points.at(-1)[1];
}
/** What is wrong in the shape of one scenario, in words. */
export function viewFaults(s) {
  const out = [], list = (k, n) => { if (!Array.isArray(s?.[k]) || s[k].length !== n || !s[k].every(Number.isFinite)) out.push(`${s?.name}: ${k} needs ${n} numbers`); };
  list('sales', 8); list('growth', 7); list('margin', 9);
  if (!out.length && !s.sales.every((x) => x > 0)) out.push(`${s.name}: sales must be above zero`);
  if (!Number.isFinite(s?.spread)) out.push(`${s?.name}: spread needs one number`);
  return out;
}
/**
 * The season of the cash margin: how far each quarter of the year lies from the margin of its year, in points, first the season of the next quarter. Only where it is
 * the same way round in each of the last two or three years, once the rise or fall of the margin from year to year is taken out (a margin that climbs all year is no
 * season); the smallest of them is taken. Null when there is none, and where a quarter's cash is larger than its sales (Moderna): points say nothing there.
 */
export function cashSeason(quarters) {
  const n = Math.min(3, Math.floor(quarters.length / 4)), years = Array.from({ length: n }, (_, i) => quarters.slice(quarters.length - 4 * (i + 1), quarters.length - 4 * i)).filter((y) => y.length === 4 && y.every((x) => Number.isFinite(x.fcf) && x.revenue > 0));
  if (years.length < 2 || years.some((y) => y.some((x) => Math.abs(x.fcf) > x.revenue))) return null;
  const mid = years.map((y) => y.reduce((a, x) => a + x.fcf, 0) / y.reduce((a, x) => a + x.revenue, 0)), last = years.length - 1;
  const off = years.map((y, i) => { const climb = i < last ? mid[i] - mid[i + 1] : mid[i - 1] - mid[i]; return y.map((x, j) => (x.fcf / x.revenue - mid[i] - (climb * (j - 1.5)) / 4) * 100); });
  const same = [0, 1, 2, 3].map((j) => { const xs = off.map((o) => o[j]), way = Math.sign(xs[0]); return xs.every((x) => Math.sign(x) === way) ? way * Math.min(...xs.map(Math.abs)) : 0; });
  if (Math.max(...same) <= 0 || Math.min(...same) >= 0 || Math.max(...same) - Math.min(...same) < 3) return null;
  // The year keeps its margin: by the sales of the last year.
  const w = quarters.slice(-4).map((x) => x.revenue), mean = same.reduce((a, x, j) => a + x * w[j], 0) / w.reduce((a, x) => a + x, 0);
  return same.map((x) => round(x - mean, 1));
}
/** One scenario as the engine's levels, one per period of VIEW_LENGTHS, in percent. recent: the four quarters growth is counted on. even: the season is
 * balanced on the sales of each year ahead, so that the year keeps its margin also where sales grow fast (decision 195); without it, on last year's, as older versions were valued. */
export function levelsOf(s, recent, season = null, even = false) {
  const past = [...recent], first = s.sales.map((x) => { const v = x * 1e9, g = (v / past[past.length - 4] - 1) * 100; past.push(v); return g; });
  const [g3, g4, g5, g10, ...gFar] = s.growth, [m1, m2, m3, m4, m5, m10, ...mFar] = s.margin;
  // From the pace the second year ends with, down or up to each year's growth, a little each quarter: a step would leave a false season behind.
  const grow = [[6.5, (first[6] + first[7]) / 2], [9.5, g3], [13.5, g4], [17.5, g5], [39, g10]], keep = [[1.5, m1], [5.5, m2], [9.5, m3], [13.5, m4], [17.5, m5], [39, m10]], grown = [...first, ...Array.from({ length: YEARS - 8 }, (_, i) => line(grow, i + 8))];
  const sold = [...recent]; for (const g of grown) sold.push(sold[sold.length - 4] * (1 + g / 100));
  const lean = (q) => { if (!season || !even) return 0; const year = sold.slice(4 + 4 * Math.floor(q / 4), 8 + 4 * Math.floor(q / 4)); return year.reduce((a, x, j) => a + x * season[j], 0) / year.reduce((a, x) => a + x, 0); };
  return {
    name: s.name, weight: s.weight,
    growth: grown.map((x) => round(x, 3)).concat(gFar),
    margin: Array.from({ length: YEARS }, (_, q) => round(line(keep, q) + (season?.[q % 4] ?? 0) - lean(q), 2)).concat(mFar),
    spread: VIEW_LENGTHS.map(() => s.spread),
  };
}
/** An analysis kept as a view, with the periods and levels the page and the engine read; any other is given back as it is. */
export const opened = (v) => (v.view ? { ...v, lengths: VIEW_LENGTHS, levels: v.view.map((s) => levelsOf(s, v.base.recent, v.season, v.even)) } : v);
/** The story of each scenario, in the same order as the scenarios (decision 335); nothing for an analysis that has none. */
export const storiesOf = (view) => (view?.some((s) => s.story) ? view.map(({ name, weight, story }) => ({ name, weight, story })) : undefined);
