// The analysts' middle value of a stock (decisions 033, 077 and 078): from each analyst's latest value, each
// counting once. Stars and votes only rank the analysts. Pure functions, no page.

/** Stars given to an analyst who has no vote yet: the middle of the scale. */
export const NO_VOTE_STARS = 3;

/**
 * An analyst's weight: the star rating times the square root of (votes + 1).
 * More stars count in proportion; more votes count too, but four times the votes only doubles the weight, so a
 * crowd cannot drown everyone else. An analyst with no vote yet still counts a little (3 stars, weight 3).
 */
export function analystWeight(ratings) {
  const count = Number.isFinite(ratings?.count) && ratings.count > 0 ? ratings.count : 0;
  const stars = count > 0 && Number.isFinite(ratings.average) ? Math.min(5, Math.max(0, ratings.average)) : NO_VOTE_STARS;
  return stars * Math.sqrt(count + 1);
}

/**
 * items: [{ id, value, ratings: { average, count } }], one per analyst.
 * Gives the middle value: as many analysts below it as above, midway between the two in the middle when they are an even number. Each
 * analyst counts once, whatever their stars and votes, so no one can decide it alone (decision 078). `main`: the best and most rated
 * analyst (the first on a tie). null when no analyst has a usable value.
 */
export function analystsMiddle(items) {
  const xs = items.filter((x) => Number.isFinite(x.value) && x.value > 0), n = xs.length;
  if (!n) return null;
  const line = xs.map((x) => x.value).sort((a, b) => a - b);
  return { value: n % 2 ? line[(n - 1) / 2] : (line[n / 2 - 1] + line[n / 2]) / 2, n, main: xs.reduce((a, b) => (analystWeight(b.ratings) > analystWeight(a.ratings) ? b : a)).id };
}

/**
 * The `n` latest analyses (`rows` is newest first), without the same stock or the same analyst again and again: among those as recent as
 * the nth by date, a stock not shown yet comes first, then the analyst shown least. Nothing older is brought up.
 */
export function varied(rows, n) {
  if (rows.length <= n) return rows;
  const left = rows.filter((v) => v.date >= rows[n - 1].date), out = [], times = (k, x) => out.filter((o) => o[k] === x).length;
  while (out.length < n) {
    const best = left.reduce((a, b) => (times('company', b.company) - times('company', a.company) || times('analyst', b.analyst) - times('analyst', a.analyst)) < 0 ? b : a);
    out.push(...left.splice(left.indexOf(best), 1));
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Each analyst's latest analysis of one stock. `all` is kept newest first, so of two with the same date the first one counts: a day can
 * hold several versions (decision 076).
 */
const sorted = new WeakMap(); // the same list is asked about each company in turn: it is put by company once
function ofCompany(all, company) {
  let had = sorted.get(all);
  if (had?.n !== all.length) { had = { n: all.length, by: Map.groupBy ? Map.groupBy(all, (v) => v.company) : null }; sorted.set(all, had); }
  return had.by ? had.by.get(company) ?? [] : all.filter((v) => v.company === company);
}
export function latestOfEach(all, company) {
  const latest = new Map();
  for (const v of ofCompany(all, company)) if (!v.left && !(latest.get(v.analyst)?.date >= v.date)) latest.set(v.analyst, v);
  return [...latest.values()];
}

/** One name for an analysis as it stands: a new version of the same analysis has another. */
export const workKey = (v) => `${v.id}@${v.at ?? v.date}`;

/**
 * The analyses of a stock that are new since the reader last looked at it (decision 121). seen: { keys, at }, what was there
 * then; ours: is this analysis one of the site's own, always known in full? What people share comes a moment after the page, so it counts
 * as new only when it is also dated after the last look.
 */
export function freshWorks(works, seen, { ours = () => false, wanted = () => true } = {}) {
  if (!seen) return [];
  const known = new Set(seen.keys);
  return works.filter((v) => wanted(v) && !known.has(workKey(v)) && (ours(v) || (v.at ? v.at >= seen.at : v.date >= seen.at.slice(0, 10))));
}
