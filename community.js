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
 * The analysts of one swarm speak with one voice (decision 255): the middle of theirs stands for them all, so that no swarm decides a value by
 * its size. Gives the values, one for each swarm and one for each analyst of none. of(x): the swarm of an item, or null.
 */
export function voices(items, value, of) {
  const by = new Map();
  items.forEach((x, i) => { const k = of(x) ?? i; by.set(k, [...(by.get(k) ?? []), value(x)]); });
  return [...by.values()].map(middle);
}
const middle = (xs) => { const line = [...xs].sort((a, b) => a - b), n = line.length; return n % 2 ? line[(n - 1) / 2] : (line[n / 2 - 1] + line[n / 2]) / 2; };

/**
 * items: [{ id, value, swarm, ratings: { average, count } }], one per analyst.
 * Gives the middle value: as many analysts below it as above, midway between the two in the middle when they are an even number. Each
 * analyst counts once, whatever their stars and votes, so no one can decide it alone (decision 078), and each swarm once (255). `n`: analysts. `main`: the best and most rated
 * analyst (the first on a tie). null when no analyst has a usable value.
 */
export function analystsMiddle(items) {
  const xs = items.filter((x) => Number.isFinite(x.value) && x.value > 0), n = xs.length;
  if (!n) return null;
  return { value: middle(voices(xs, (x) => x.value, (x) => x.swarm)), n, main: xs.reduce((a, b) => (analystWeight(b.ratings) > analystWeight(a.ratings) ? b : a)).id };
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

// Which analyses count in the middle value (decision 190).
/** Days an analysis still counts after the company's next results. */
export const DAYS_AFTER = 30;
/** Letters a reason needs at least: "ok" is not one. */
export const LEAST_REASON = 15;
const DAY = 86400000, plusDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10), daysTo = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
/**
 * The first results a company published after an analysis was made. days: the days of its results, in any order. Results of the same day
 * are later ones when the analysis still stands on the quarter before (its end more than 92 days back). When none is known, the day is
 * reckoned: results come about every 91 days, and 15 more are left for a late one.
 */
export function resultsAfter({ date, end }, days = []) {
  const known = [...days].sort(), next = known.find((d) => d > date || (d === date && !!end && daysTo(end, d) > 92));
  if (next) return next;
  let from = known.at(-1) ?? (end ? plusDays(end, 45) : date);
  while (from <= date) from = plusDays(from, 91);
  return plusDays(from, 15);
}
/**
 * Why an analysis does not count, or null when it does. 'reasons': it does not say why it sets sales growth, margin and required return
 * as it does; 'checks': a scenario loses money for ever, which the site does not publish; 'old': the company's next results came more than
 * 30 days ago and it was not updated; 'retired': its owner retired the analyst; 'hidden': a moderator hid it, and only its owner still sees it. farMargins: the long-term margin of each scenario.
 */
export function notCounted(v, { days = [], today, farMargins = [], retired = false }) {
  if (v.hidden) return 'hidden';
  if (retired) return 'retired';
  if (['growth', 'margin', 'ret'].some((k) => !((v.why?.[k] ?? '').trim().length >= LEAST_REASON))) return 'reasons';
  if (farMargins.some((x) => x < 0)) return 'checks';
  return daysTo(resultsAfter({ date: v.date, end: v.base?.end }, days), today) > DAYS_AFTER ? 'old' : null;
}
/** The analyses the middle value is made of: those that count; when all that could count are old, the old ones, and it is said. xs: [{ no }], each with what notCounted gave. */
export function countedOf(xs) {
  const now = xs.filter((x) => !x.no), old = xs.filter((x) => x.no === 'old');
  return now.length || !old.length ? { xs: now, old: false } : { xs: old, old: true };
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
