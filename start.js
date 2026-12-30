// The starting point of a stock's page (decisions 044 and 047). Pure functions: no DOM, no network, no state.
//
// Growth and margins come from what is reported; the return comes from the market price. So a stock opens at its price,
// and what the analyst then changes is what they see differently from the market.
//   growth  first 5 years: 5% a year and a tenth of what separates the company's own pace from it, because growth fades fast
//           (nextGrowth below, decision 152, docs/evidence/method-exam.md); from year 11 on: the same, kept between 2% and 4%,
//           because it continues forever (decision 076); years 6 to 10: midway
//           When sales have clearly slowed (recentPace below), the last two quarters stand for the last 12 months (decision 081), or the last
//           one alone; and when they grow faster than over the years reported, the pace is halfway between the two (decision 088)
//   margin  the free cash flow margin (decision 061): the first 5 years, a mix of the last 12 months, the last years and the usual
//           profit (nextMargin below, decision 152); from year 10 on, its mature level (matureMargin below); in between it moves by
//           the same step each year. So money invested today comes back later: a move in time between profit and cash
//   spread  the return above the government curve at which the weighted value is the market price
// When even the lowest return leaves the value under the price, the price counts on more growth than was reported: the
// spread stays at its lowest and growth is raised, so that a small change of the figures never makes the start jump (decision 145). When it would take
// a return nobody asks for, the price counts on less growth: the spread stays at its highest and growth is lowered.
// No company is taken to lose money for ever (decisions 072 and 073, founder). When the usual profit is a loss, growth is what the price
// decides: the margin reaches that of a good company of the industry by year 5, and the page looks for the sales growth, at the usual
// spread, that makes the company worth its price.
import { MAX_QUARTERS, editPeriods, debtReturn, impliedShift, valueWeighted } from './valuation.js';

export const START_LENGTHS = [20, 20, 84]; // 5 years, 5 years, then the rest
// The plan a stock opens with (decisions 051 and 052): 12 quarters, then years 4 to 10 one by one, years 11 to 15, 16 to 20
// and 21 to 30, and the long term from year 31, which continues forever. Its edges include those above, so the levels fit it exactly.
export const PLAN_LENGTHS = [...Array(12).fill(1), ...Array(7).fill(4), 20, 20, 40, 4];
// The same for a company whose sales ran away from the year before: years 6 and 11, where the pace changes, by quarter too (decision 244).
export const APART_LENGTHS = [...Array(12).fill(1), 4, 4, ...Array(4).fill(1), ...Array(4).fill(4), ...Array(4).fill(1), 16, 20, 40, 4];
export const USUAL_SPREAD = 0.035; // the spread of the Average scenario when no price sets it
export const LOWEST_SPREAD = 0.01; // under this the start keeps it and asks for more growth
export const HIGHEST_SPREAD = 0.1; // above this the start lowers growth instead
export const FOREVER_GROWTH = 0.04;
// Under 2% a year, about the pace of prices, a company would shrink for ever in real terms; one weak year does not say that (decision 076).
export const LEAST_FOREVER_GROWTH = 0.02;
const CASES = [
  { id: 'optimistic', weight: 25, growth: 0.02, margin: 0.1, spread: -0.005 },
  { id: 'average', weight: 50, growth: 0, margin: 0, spread: 0 },
  { id: 'pessimistic', weight: 25, growth: -0.02, margin: -0.1, spread: 0.005 },
];
/** What a reader's own analysis opens with: the average scenario alone, which then gives the market price by itself (decision 281). */
export const ONE_CASE = [{ ...CASES[1], weight: 100 }];
/** The optimistic or the pessimistic scenario beside one the reader has: the same distances, from its levels as they stand. */
export function besideCase(id, path) {
  const c = CASES.find((x) => x.id === id);
  return {
    growth: path.growth.map((g, q) => round(g + c.growth * (q < 20 ? 1 : q < 40 ? 0.5 : 0), 0.0001)),
    margin: path.margin.map((x) => round(x + Math.abs(x) * c.margin, 0.0001)),
    ret: path.ret.map((x) => round(x + c.spread, 0.0001)),
  };
}
// To grow, a company keeps part of its profit: growth divided by what new money earns. At 4% growth for ever and money earning
// 20% a year, one dollar in five. What it earns is the company's own figure (decision 062); this one only stands in when
// the filings do not give it.
export const NEW_MONEY_EARNS = 0.2;
/** What a company earns a year on the money in it: its usual profit over its own funds and debt. Null when that cannot be said. */
export function moneyEarns({ profit, equity, debt = 0 }) {
  const capital = equity == null ? NaN : equity + (debt ?? 0);
  return profit > 0 && capital > 0 ? profit / capital : null;
}
/**
 * The debt a higher return is asked for (decision 185): what a company owes less its cash. 0 for a bank, an insurer or a broker, whose trade is borrowing, for a regulated
 * utility, whose customers pay for it, and where the debt is not known: the same companies as in spareCash. 0 too for a maker that lends to its buyers: most of what it owes
 * it has lent on, and the filings read here do not tell the two apart.
 */
export const LENDS_TO_BUYERS = new Set(['general-motors', 'ford', 'deere', 'caterpillar', 'paccar']);
export const owedOf = ({ id, cash, debt, finance = false }) => (finance || LENDS_TO_BUYERS.has(id) || !Number.isFinite(debt) ? 0 : Math.max(0, debt - (Number.isFinite(cash) ? cash : 0)));
/**
 * The cash of a company that can be added to the value of its future cash flows (decision 108). It is its cash and securities less
 * its debt, less what it has used since that date, less today's worth of the interest that cash earns, which is already in its free cash flow.
 * o: { cash, debt, used: the free cash flow since then when below zero, tax, rate: the government's, finance: a bank, an insurer or a regulated utility }
 * Returns { n, net, used, interest, why }: n is what counts, never below zero; why is 'finance', 'unknown' or 'debt' when nothing does.
 */
export function spareCash({ cash, debt, used = 0, tax = null, rate, finance = false }) {
  const none = (why, net = null) => ({ n: 0, net, used: 0, interest: 0, why });
  if (finance) return none('finance');
  if (!Number.isFinite(cash) || !Number.isFinite(debt)) return none('unknown');
  const net = cash - debt, gone = Math.min(0, used || 0), left = net + gone;
  if (!(left > 0)) return { ...none('debt', net), used: gone };
  // A tax rate that is missing or odd, as after a one-off gain, is taken as the usual 21%.
  // Interest for ever at the government's rate, after tax, at today's worth with the usual return.
  const interest = (left * rate * (1 - (tax >= 0 && tax <= 0.35 && tax != null ? tax : 0.21))) / (rate + USUAL_SPREAD);
  return { n: Math.round(left - interest), net, used: gone, interest, why: null };
}
/**
 * The four quarters the free cash flow margin of a year is read from: the last four. Quarters known only from a results release may not give it
 * (decision 142); then the four before them. Null when the filings do not give it.
 */
export function cashWindow(quarters) {
  let n = quarters.length;
  while (n > 0 && quarters.length - n < 4 && quarters[n - 1].release && !Number.isFinite(quarters[n - 1].fcf)) n--;
  const xs = quarters.slice(Math.max(0, n - 4), n);
  return xs.length === 4 && xs.every((x) => Number.isFinite(x.fcf)) ? xs : null;
}
/**
 * The four quarters of sales a forecast grows from: the last four, each the base of the same quarter a year later (decision 244, founder: also for a company
 * whose sales ran away from the year before; decision 176 let its last quarter stand for all four, which gave four equal quarters a year).
 */
export const salesBase = (quarters) => quarters.slice(-4).map((x) => x.revenue);
/**
 * Sales ran away from the year before: they rose in each of the last four quarters and the last one alone runs at more than `RUNNING` times their average
 * (Anthropic: 1.9). One growth for the whole first year would then repeat last year's climb from far below today's sales, so each of the first four quarters
 * has a growth of its own. No other company we cover is one: Moderna's last quarter is high each year.
 */
export const RUNNING = 1.6;
export const ran = (recent) => recent?.length === 4 && recent.every((x, i) => x > 0 && (!i || x > recent[i - 1])) && recent[3] * 4 > RUNNING * recent.reduce((a, b) => a + b, 0);
/**
 * The first four growths, each on the same quarter a year before, with which sales climb evenly from the latest quarter at `g` a year (one pace, or one for each quarter).
 * From the fifth quarter on the same g on the year before goes on with the same climb.
 */
export const climb = (recent, g) => recent.map((x, q) => (recent[3] * (1 + (g[q] ?? g)) ** ((q + 1) / 4)) / x - 1);
/**
 * The same over a whole path of paces, each a rate a year that holds for its quarter: the growth of each quarter on the same one a year before. Where the pace changes,
 * that growth follows over four quarters. In one step the climb inside a year would stay behind as a season the company does not have.
 */
export const paced = (recent, pace) => pace.map((p, q) => { let up = 1; for (let i = Math.max(0, q - 3); i <= q; i++) up *= (1 + pace[i]) ** 0.25; return (q < 4 ? (recent[3] / recent[q]) * up : up) - 1; });
/** Growths counted on the quarters `was`, counted on the quarters `now`: the same sales. */
export const rebase = (growth, was, now) => growth.map((g, q) => (q < 4 ? (was[q] * (1 + g)) / now[q] - 1 : g));
/** For an average over years: where sales ran away, the first year on the latest quarter, since +800% on a year ago would drown the rest. Any other path as it is. */
export const evenGrowth = (growth, recent) => (ran(recent) ? rebase(growth, recent, recent.map(() => recent[3])) : growth);
export const evenScenarios = (scens, recent) => (ran(recent) ? scens.map((s) => ({ ...s, path: { ...s.path, growth: evenGrowth(s.path.growth, recent) } })) : scens);
/** Periods where each of the first four quarters stands alone. */
export const firstYearApart = (lengths) => editPeriods(lengths, { op: 'cuts', at: [1, 2, 3, 4] }).lengths;
export const isRunning = (quarters) => quarters.length >= 5 && quarters.at(-4).revenue > quarters.at(-5).revenue && ran(salesBase(quarters));
/** The profit of a quarter that belongs to the common shares. A bank's preferred dividends are already set apart in its free cash flow. */
export const ownProfit = (x) => x.netIncome - (x.kept == null ? x.preferred ?? 0 : 0);
/**
 * The usual net profit margin: the middle of the last 8 quarters, so that a one-off counts for little. A seasonal company, where each quarter
 * looks like the same one a year before, earns much of its year in one of them and the middle misses it (Intuit, decision 172): when both years
 * lie on the same side of the middle, the nearer year is taken.
 */
export function usualMargin(quarters) {
  const q = quarters.slice(-8).filter((x) => x.netIncome != null), ms = q.map((x) => ownProfit(x) / x.revenue), s = [...ms].sort((a, b) => a - b), n = s.length;
  const middle = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  if (n < 8) return middle;
  const seasonal = [0, 1, 2, 3].every((i) => Math.abs(ms[i + 4] - ms[i]) <= (s[7] - s[0]) / 4);
  const year = (xs) => xs.reduce((t, x) => t + ownProfit(x), 0) / xs.reduce((t, x) => t + x.revenue, 0), off = [year(q.slice(0, 4)) - middle, year(q.slice(4)) - middle];
  return seasonal && off[0] * off[1] > 0 && Math.min(...off.map(Math.abs)) > 0.01 ? middle + (Math.abs(off[0]) < Math.abs(off[1]) ? off[0] : off[1]) : middle;
}
/** A property company is read by the dividends it pays (decision 156): its quarters say so. */
export const isProperty = (quarters) => quarters.some((x) => x.paid != null);
/** The usual margin a start is built on: the usual net profit margin; for a property company its dividends, since wear of buildings hides its profit. */
export const startMargin = (quarters, usual, cashUsual) => (isProperty(quarters) && cashUsual > 0 ? cashUsual : usual);
/** What to say of a company whose usual profit is a loss: 'loss' over the last 12 months, 'cash' when it reports a profit but its cash goes down, 'lately' when both have turned. */
export function lossKind(quarters) {
  const last = quarters.slice(-4), total = (k) => last.reduce((s, q) => s + (q[k] ?? 0), 0);
  return !(total('netIncome') > 0) ? 'loss' : total('fcf') < 0 ? 'cash' : 'lately';
}
export const RAMP_YEARS = 10, HELD_YEARS = 5, TURN_YEARS = 5; // the first margin is held 5 years, the mature one reached in year 10; a company with losses reaches its margin in year 5
export const GOOD_MARGIN = 0.05; // stands in when its industry gives none
/** The free cash flow margin once investment is back to what growth needs. Never under zero (a usual loss gives null: not known from the past). Never above the profit margin; that of the last years, if it is better (`cashUsual`: up to three years, so that one good year is not kept for ever, decision 066). */
export function matureMargin(cashUsual, profitUsual, farGrowth, earns = null) {
  if (!(profitUsual > 0)) return null;
  return Math.min(profitUsual, Math.max(cashUsual, profitUsual * Math.max(0, 1 - Math.max(0, farGrowth) / (earns ?? NEW_MONEY_EARNS))));
}
/**
 * What a path uses before its free cash flow stays above zero: { need, year }, the deepest total and the year it is reached; null when it never
 * goes under zero. recent: the last four quarters' sales.
 */
export function cashBefore(recent, path) {
  const sales = [...recent];
  let total = 0, need = 0, at = -1;
  path.growth.forEach((g, q) => { const s = sales[q] * (1 + g); sales.push(s); total += s * path.margin[q]; if (total < need) { need = total; at = q; } });
  return need < 0 ? { need: -need, year: Math.floor(at / 4) + 1 } : null;
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const round = (x, step) => Math.round(x / step) * step;

/** A company is hard to value when one point less growth a year takes more than this part off its value (decision 077). */
export const HARD_TO_VALUE = 0.1;
/** What one point less sales growth a year, for 10 years, takes off the value, as a part of it. Null when that cannot be said. */
export function growthPoint(base, scenarios) {
  const now = valueWeighted(base, scenarios), less = valueWeighted(base, scenarios.map((s) => ({ ...s, path: { ...s.path, growth: s.path.growth.map((g, q) => (q < 40 ? g - 0.01 : g)) } })));
  return now.ok && less.ok && now.perShare > 0 ? 1 - less.perShare / now.perShare : null;
}

/** Sales have clearly slowed when the last two quarters together grew this much less than the last four (decision 081). */
export const SLOWED = 0.05;
/**
 * The pace of sales a stock opens with. First the pace of today: that of the last 12 months, or of the last two quarters when sales have clearly slowed, as
 * after an acquisition that has been counted for a year, or of the last quarter when it is again as much slower than the two together. One softer
 * quarter is not that: the last must grow twice as much less than the year (Micron, Morgan Stanley, 2026; decisions 159 and 164). Then, when the pace is faster than the yearly pace over the fiscal years given (three at least), halfway between the two: one fast year is not the pace of five (decision 088).
 * Returns { growth, now, from: 'year' | 'two' | 'last', ttm, two, last, years, slowed, eased }; growths of quarters on the same ones a year before;
 * `years` null when not known; `eased` when the years lowered it.
 */
export function recentPace(quarters, fiscalYears = []) {
  const s = (a, b) => quarters.slice(a, b).reduce((t, x) => t + x.revenue, 0), n = quarters.length;
  const ttm = s(n - 4, n) / s(n - 8, n - 4) - 1, two = s(n - 2, n) / s(n - 6, n - 4) - 1, last = s(n - 1, n) / s(n - 5, n - 4) - 1;
  const from = n >= 8 && two - last > SLOWED && ttm - last > 2 * SLOWED ? 'last' : n >= 8 && ttm - two > SLOWED ? 'two' : 'year', now = { year: ttm, two, last }[from];
  const ys = fiscalYears.map((y) => y.revenue), years = ys.length >= 3 && ys[0] > 0 && ys.at(-1) > 0 ? (ys.at(-1) / ys[0]) ** (1 / (ys.length - 1)) - 1 : null, eased = years != null && now > years;
  return { growth: eased ? (now + years) / 2 : now, now, from, ttm, two, last, years, slowed: from !== 'year', eased };
}
/**
 * Growth and return go together at a given price (decision 088). The step of the return, in every quarter, that keeps the price when sales grow `move` more
 * a year for 10 years. scenarios: those that give the price, with the full return. Null when none does.
 */
export function returnStep(base, scenarios, price, move) {
  const r = impliedShift(base, scenarios.map((s) => ({ ...s, path: { ...s.path, growth: s.path.growth.map((g, q) => (q < 40 ? g + move : g)) } })), 'ret', price, MAX_QUARTERS);
  return r.ok ? r.delta : null;
}

/** What sales grow a year over the next five years, on the past of 1,465 US companies: 5%, and a tenth of what separates the company's own pace from it (decision 152). */
export const COMMON_GROWTH = 0.05, KEPT_PACE = 0.1;
export const nextGrowth = (own) => COMMON_GROWTH + KEPT_PACE * (clamp(own, -0.3, 0.5) - COMMON_GROWTH);
/** The free cash flow margin of the next five years: three parts the last year, five the last three years, two the usual net profit margin (decision 152). */
export const nextMargin = (last, years, profit) => 0.3 * last + 0.5 * (years ?? last) + 0.2 * profit;
/** Three growth levels from the first: 5 years, the next 5 midway, then one that can last for ever. */
export function growthLevels(first) {
  const near = clamp(first, -0.1, 0.3), far = clamp(near, LEAST_FOREVER_GROWTH, FOREVER_GROWTH);
  return [near, (near + far) / 2, far].map((g) => round(g, 0.001));
}
/** The three growth levels a stock opens with, from the company's own pace. */
export const startGrowth = (own) => growthLevels(nextGrowth(own));

/**
 * Three scenarios to start from. base: { recent, shares, elapsed }; growth: the company's; margin: its usual net profit margin;
 * cashMargin: its free cash flow margin of the last 12 months, or null when the filings do not give it (the net margin then
 * stands for it); cashUsual: the same over up to three years; earns: from moneyEarns, or null; price: null when not known; curve: the government's rate of each quarter.
 * goodMargin: the net margin of a good company of its industry (classify.js), which a company with losses is taken to reach; null when not known.
 * Returns { by, spread, growth, margin, loss, scenarios: [{ id, weight, path }] } where path.ret is the spread and `by` says
 * what met the price: 'return', 'growth', 'margin' (a loss only; `good` is the margin it would have had), or null (no price, or a price that nothing here can meet).
 */
export function startingPoint({ base, growth, margin, price = null, curve, cashMargin = null, cashUsual = cashMargin, earns = null, goodMargin = null, cases = CASES }) {
  // The price already pays for the debt: the start's own return is what it pays beyond that (decision 185).
  const forDebt = price > 0 ? debtReturn(base, price) : 0;
  if (forDebt) { curve = curve.map((x) => x + forDebt); base = { ...base, owed: 0 }; }
  const levels = startGrowth(growth);
  const loss = !(margin > 0), near = clamp(cashMargin == null ? margin : loss ? cashMargin : nextMargin(cashMargin, cashUsual, margin), -0.8, 0.8);
  const m = clamp(loss ? goodMargin ?? GOOD_MARGIN : cashMargin == null ? margin : matureMargin(cashUsual ?? cashMargin, margin, levels[2], earns), 0, 0.8);
  // A loss moves to its margin from the first year on; any other company holds its first margin five years, then moves.
  const marginAt = (q, to) => { const y = Math.floor(q / 4); return near + (to - near) * (loss ? Math.min(1, y / (TURN_YEARS - 1)) : clamp((y - HELD_YEARS + 1) / (RAMP_YEARS - HELD_YEARS), 0, 1)); };
  // Where sales ran away from the year before, the first year climbs from the latest quarter, each quarter with its own growth on a year earlier (decision 244).
  const first = ran(base.recent) ? (xs) => paced(base.recent, xs).map((g) => round(g, 0.0001)) : (xs) => xs;
  const build = (gs, spread, to = m) => cases.map((c) => ({
    id: c.id, weight: c.weight,
    path: {
      // The two outer cases differ by 2 points in the first 5 years, 1 point in the next 5, none after.
      growth: first(START_LENGTHS.flatMap((n, i) => Array(n).fill(round(gs[i] + c.growth * [1, 0.5, 0][i], 0.0001)))),
      margin: Array.from({ length: MAX_QUARTERS }, (_, q) => { const x = marginAt(q, to); return round(x + Math.abs(x) * c.margin, loss ? 0.0001 : 0.001); }),
      ret: Array(MAX_QUARTERS).fill(round(spread + c.spread, 0.0001)),
    },
  }));
  const valued = (scens) => scens.map((s) => ({ weight: s.weight, path: { ...s.path, ret: s.path.ret.map((x, q) => x + curve[q]) } }));
  const out = (by, gs, spread, to = m) => ({ by, spread, growth: gs, margin: to, good: loss ? m : null, near, loss, scenarios: build(gs, spread, to) });
  if (price > 0 && loss) {
    // Years 6 to 10 stay midway between the first five and the years that continue forever.
    const at = (g) => [g, (g + levels[2]) / 2, levels[2]].map((x) => round(x, 0.0001)), worth = (g) => { const r = valueWeighted(base, valued(build(at(g), USUAL_SPREAD))); return r.ok ? r.perShare : NaN; };
    // Worth more than its price already at its own pace: the price does not count on the margin of a good company, and the margin is lowered until the two meet (Intel, decision 159).
    const atMargin = (x) => { const r = valueWeighted(base, valued(build(levels, USUAL_SPREAD, x))); return r.ok ? r.perShare : NaN; };
    if (atMargin(m) > price && atMargin(0) <= price) {
      let a = 0, b = m;
      for (let i = 0; i < 40; i++) { const x = (a + b) / 2; if (atMargin(x) < price) a = x; else b = x; }
      return out('margin', levels, USUAL_SPREAD, round(b, 0.0001));
    }
    let lo = 0, hi = 1; // from no growth to doubling every year
    if (worth(hi) >= price && worth(lo) <= price) {
      for (let i = 0; i < 40; i++) { const g = (lo + hi) / 2; if (worth(g) < price) lo = g; else hi = g; }
      return out('growth', at(hi), USUAL_SPREAD);
    }
  } else if (price > 0) {
    const usual = valued(build(levels, USUAL_SPREAD));
    const r = impliedShift(base, usual, 'ret', price, MAX_QUARTERS);
    const spread = r.ok ? round(USUAL_SPREAD + r.delta, 0.0001) : null;
    if (spread != null && spread >= LOWEST_SPREAD && spread <= HIGHEST_SPREAD) return out('return', levels, spread);
    // The return that meets the price is out of reach: the limit on the side of the price is kept.
    const now = valueWeighted(base, usual), kept = now.ok ? (now.perShare < price ? LOWEST_SPREAD : HIGHEST_SPREAD) : USUAL_SPREAD;
    const g = impliedShift(base, valued(build(levels, kept)), 'growth', price, 40);
    if (g.ok && Math.abs(g.delta) <= 0.5) return out('growth', [levels[0] + g.delta, levels[1] + g.delta, levels[2]].map((x) => round(x, 0.0001)), kept);
  }
  return out(null, levels, USUAL_SPREAD);
}
