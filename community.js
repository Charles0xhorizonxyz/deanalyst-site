// The analysts' average value of a stock (decision 033): each analyst's latest value, counted by how well and how
// often that analyst is rated. Pure functions, no page.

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
 * Gives the weighted average value, the main analyst (largest weight; the first on a tie) and each one's share of
 * the weight. null when no analyst has a usable value or every weight is zero.
 */
export function analystsAverage(items) {
  const xs = items.filter((x) => Number.isFinite(x.value) && x.value > 0).map((x) => ({ ...x, weight: analystWeight(x.ratings) }));
  const total = xs.reduce((s, x) => s + x.weight, 0);
  if (!xs.length || !(total > 0)) return null;
  const main = xs.reduce((a, b) => (b.weight > a.weight ? b : a));
  return {
    value: xs.reduce((s, x) => s + x.value * x.weight, 0) / total,
    n: xs.length,
    main: main.id,
    shares: Object.fromEntries(xs.map((x) => [x.id, x.weight / total])),
  };
}
