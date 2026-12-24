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
 * Those who count in the middle value: once an analyst who is not a sample has an analysis on the stock, the invented sample ones are
 * left out (decision 092). A stock with samples only keeps them.
 */
export function counted(items, isSample) {
  const real = items.filter((x) => !isSample(x));
  return real.length ? real : items;
}

/**
 * Each analyst's latest analysis of one stock. `all` is kept newest first, so of two with the same date the first one counts: a day can
 * hold several versions (decision 076).
 */
export function latestOfEach(all, company) {
  const latest = new Map();
  for (const v of all) if (v.company === company && !(latest.get(v.analyst)?.date >= v.date)) latest.set(v.analyst, v);
  return [...latest.values()];
}
