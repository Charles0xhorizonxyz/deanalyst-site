// Before an analysis is published: what it says against the market, and what deserves a second look. After: its versions.
// Pure functions: no DOM, no network, no state (decision 061). Rates are fractions.

/** What the scenarios assume, by their weights: the first 10 years, and the level that continues forever. `curve`: the government's rates. */
export function summaryOf(scens, curveOf) {
  const total = scens.reduce((s, x) => s + x.weight, 0), out = { growth: 0, margin: 0, spread: 0, farGrowth: 0, farMargin: 0 };
  const ten = (xs) => { const a = xs.slice(0, 40); return a.reduce((s, x) => s + x, 0) / a.length; };
  for (const s of scens) {
    const w = total > 0 ? s.weight / total : 1 / scens.length, gov = curveOf(s), p = s.path;
    const spread = p.ret.map((x, q) => (s.retMode === 'spread' ? x : x - gov[q]));
    for (const [k, v] of Object.entries({ growth: ten(p.growth), margin: ten(p.margin), spread: ten(spread), farGrowth: p.growth.at(-1), farMargin: p.margin.at(-1) })) out[k] += w * v;
  }
  return out;
}
/** Where an analysis differs from the start that gives the market price: [{ key, market, mine, change }], the rest left out. */
export function differences(market, mine, least = 0.001) {
  return ['growth', 'margin', 'spread', 'farGrowth', 'farMargin'].map((key) => ({ key, market: market[key], mine: mine[key], change: mine[key] - market[key] })).filter((d) => Math.abs(d.change) >= least - 1e-9);
}
/**
 * The checks. o: { value, price, after30, mine (summaryOf), own: { growth, bestMargin }, industryGrowth, industryMargin, longRate, range: [lo, hi], missing: [ids], farMargins: [the long-term margin of each scenario] }
 * Returns [{ id, stop, ...figures }]: `stop` ones forbid publishing, the others ask for a second look.
 */
export function checks(o) {
  const out = [], add = (id, x = {}) => out.push({ id, stop: false, ...x });
  if (!(o.value > 0)) add('value', { stop: true });
  // No company loses money for ever (decision 072): it earns in the end, or it stops.
  if (o.farMargins?.some((x) => x < 0)) add('foreverLoss', { stop: true });
  const m = o.mine;
  if (o.longRate != null && m.farGrowth > o.longRate) add('farGrowth', { v: m.farGrowth, limit: o.longRate });
  if (o.after30 > 0.4) add('after30', { v: o.after30 });
  if (o.own?.bestMargin > 0 && m.farMargin > o.own.bestMargin) add('margin', { v: m.farMargin, limit: o.own.bestMargin });
  // Far above its sector: more than twice its typical margin, and 5 points more (decision 074, founder: usually it does not last).
  if (o.industryMargin != null && m.farMargin > Math.max(2 * o.industryMargin, o.industryMargin + 0.05)) add('sector', { v: m.farMargin, limit: o.industryMargin });
  const pace = Math.max(o.own?.growth ?? -1, o.industryGrowth ?? -1);
  if (pace > -1 && m.growth > pace + 0.03) add('growth', { v: m.growth, limit: pace });
  if (m.spread < 0.01) add('lowSpread', { v: m.spread });
  if (m.spread > 0.1) add('highSpread', { v: m.spread });
  if (o.value > 0 && o.range && o.range[1] - o.range[0] < 0.1 * o.value) add('range');
  if (o.value > 0 && o.price > 0 && (o.value > 2 * o.price || o.value < o.price / 2)) add('far', { v: o.value / o.price - 1 });
  if (o.missing?.length) add('reasons', { missing: o.missing });
  return out;
}
/** The first version's name, which all versions of one analysis share (its discussion is kept under it). */
export const rootOf = (v) => v.root ?? v.id;
/** All versions of an analysis, the first one first, numbered. `all` is newest first, as the page keeps them. */
export function versionsOf(v, all) {
  return all.filter((x) => rootOf(x) === rootOf(v)).reverse().map((x, i) => ({ v: x, n: i + 1 }));
}
