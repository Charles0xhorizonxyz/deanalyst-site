// DeAnalyst valuation engine (decision 013). Pure functions: no DOM, no network, no state.
//
// Three variables, set per period, read per quarter:
//   growth  sales growth, year on year: a quarter's sales = the same quarter a year earlier x (1 + growth)
//   margin  free cash flow margin: free cash flow = sales x margin (decision 061; `netIncome` in the results is that flow)
//   ret     required return, a yearly rate: each quarter is discounted by (1 + ret)^(1/4)
// The value of a share is the present value of all future free cash flow, divided by the shares. That flow is
// already after interest, tax and investments, so debt is not taken off again. Cash at hand can be added, as one
// amount of today (`cash` in the base, decision 108), and so can other amounts, above or below zero (`other`, 109): they are not in any future flow.
// The value is that of today: base.elapsed is the part of a year gone since the last reported quarter ended.
// The horizon is up to 124 quarters (30 years and the first of the long term). After it, the last quarter's growth, margin and return continue
// forever (Gordon growth on the last four quarters, so the seasonal pattern carries on).
// A scenario is a path (one value per quarter for each variable). Scenarios are weighted into one value.
// Every rate is a fraction (0.08 means 8%). Quarter indexes start at 0 for the first forecast quarter.

export const MAX_QUARTERS = 124; // 30 years, then a 31st whose levels are the long term (decision 052)
/** The lowest cash margin a forecast can hold: a company that builds much may spend several times its sales in a year. */
export const MIN_MARGIN = -5;
export const MIN_SPREAD = 0.005; // required return must exceed long-term growth by at least half a point
export const KEYS = ['growth', 'margin', 'ret'];
/** Period lengths in quarters, e.g. [1, 1, 1, 1, 1, 1, 8, ...], to periods [{ start, length }], at most 124 quarters. */
export function periodsFromLengths(lengths) {
  const periods = [];
  let q = 0;
  for (const raw of lengths ?? []) {
    const len = Math.min(Math.floor(Number(raw)), MAX_QUARTERS - q);
    if (!(len >= 1)) continue;
    periods.push({ start: q, length: len });
    q += len;
  }
  return periods;
}
export const horizonOf = (periods) => periods.reduce((s, p) => s + p.length, 0);

/**
 * Change the periods and say where each new period takes its levels from.
 * Ops: { op: 'resize', i, length }, { op: 'split', i }, { op: 'remove', i }, { op: 'add' }, { op: 'cuts', at: [q..] }.
 * Each period has an end. Moving the end of a period moves its border with the next one: the next period starts
 * earlier or later (and disappears if it is passed over). The last period's end is the horizon, within 30 years;
 * after it, the last period's levels continue forever. 'add' puts a new period after the last one, up to 30 years,
 * or splits the last period when the 30 years are used. 'remove' gives the quarters to the period before (or after,
 * for the first). 'cuts' makes sure periods start at the given quarters (used to fit a solved path exactly).
 * Returns { lengths, from }, from[j] = index of the old period that new period j copies its levels from.
 */
export function editPeriods(lengths, edit) {
  const lens = periodsFromLengths(lengths).map((p) => p.length);
  const from = lens.map((_, i) => i);
  const total = () => lens.reduce((s, x) => s + x, 0);
  const n = lens.length;
  const i = edit.i;
  if (edit.op === 'resize' && i >= 0 && i < n) {
    const want = Math.max(1, Math.floor(Number(edit.length)) || 1);
    let diff = want - lens[i];
    lens[i] = want;
    if (diff < 0 && i < n - 1) lens[i + 1] -= diff;
    for (let j = i + 1; j < n && diff > 0; j++) {
      const take = Math.min(diff, lens[j]);
      lens[j] -= take; diff -= take;
    }
    if (total() > MAX_QUARTERS) lens[i] -= total() - MAX_QUARTERS;
  } else if (edit.op === 'split' && i >= 0 && i < n && lens[i] >= 2) {
    const a = Math.floor(lens[i] / 2);
    lens.splice(i, 1, a, lens[i] - a);
    from.splice(i, 1, i, i);
  } else if (edit.op === 'remove' && i >= 0 && i < n && n > 1) {
    const [gone] = lens.splice(i, 1);
    from.splice(i, 1);
    if (i > 0) lens[i - 1] += gone; else lens[0] += gone;
  } else if (edit.op === 'add') {
    const room = MAX_QUARTERS - total();
    if (room >= 1) { lens.push(room); from.push(n - 1); }
    else return editPeriods(lens, { op: 'split', i: n - 1 });
  } else if (edit.op === 'cuts') {
    const H = total();
    const starts = new Set(periodsFromLengths(lens).map((p) => p.start));
    for (const q of edit.at ?? []) if (q > 0 && q < H) starts.add(Math.floor(q));
    const sorted = [...starts].sort((a, b) => a - b);
    const old = periodsFromLengths(lens);
    const out = sorted.map((s, j) => (sorted[j + 1] ?? H) - s);
    const src = sorted.map((s) => old.findIndex((p) => s >= p.start && s < p.start + p.length));
    return { lengths: out, from: src };
  }
  const keep = lens.map((x, j) => (x >= 1 ? j : -1)).filter((j) => j >= 0);
  return { lengths: keep.map((j) => lens[j]), from: keep.map((j) => from[j]) };
}

/** Per-period levels { growth: [..], margin: [..], ret: [..] } to a per-quarter path. */
export function pathFromPeriods(periods, levels) {
  const H = horizonOf(periods);
  const path = { growth: new Array(H), margin: new Array(H), ret: new Array(H) };
  periods.forEach((p, i) => {
    for (let q = p.start; q < p.start + p.length; q++) for (const k of KEYS) path[k][q] = levels[k][i];
  });
  return path;
}
/** Per-quarter path to per-period levels: each period reads its first quarter. */
export function periodsFromPath(periods, path) {
  const levels = { growth: [], margin: [], ret: [] };
  for (const p of periods) for (const k of KEYS) levels[k].push(path[k][Math.min(p.start, path[k].length - 1)]);
  return levels;
}

const err = (code, message, extra = {}) => ({ ok: false, error: { code, message, ...extra } });

/** Check a company base { recent: [4 quarterly sales, oldest first], shares } and a path. null when fine. */
export function checkScenario(base, path) {
  if (!base || !Array.isArray(base.recent) || base.recent.length !== 4 || !base.recent.every((x) => Number.isFinite(x) && x > 0)) {
    return { code: 'base', message: 'The company needs its last four quarters of sales, all positive.' };
  }
  if (!(base.shares > 0)) return { code: 'shares', message: 'The company needs a positive number of shares.' };
  const H = path?.growth?.length;
  if (!(H >= 4) || H > MAX_QUARTERS) return { code: 'horizon', message: 'The periods must cover at least one year and at most 31 years: 30, then the long term.' };
  for (const k of KEYS) {
    if (!Array.isArray(path[k]) || path[k].length !== H) return { code: k, message: `The ${k} values do not cover every quarter.` };
    for (let q = 0; q < H; q++) if (!Number.isFinite(path[k][q])) return { code: k, quarter: q, message: `A ${k} value is not a number.` };
  }
  for (let q = 0; q < H; q++) {
    if (path.growth[q] <= -1) return { code: 'growth', quarter: q, message: 'Sales cannot fall by 100% or more in a year.' };
    if (path.margin[q] <= MIN_MARGIN || path.margin[q] >= 1) return { code: 'margin', quarter: q, message: 'A cash margin must be between -500% and 100%.' };
    if (path.ret[q] <= 0 || path.ret[q] > 1) return { code: 'ret', quarter: q, message: 'A required return must be above 0% and at most 100%.' };
  }
  const gT = path.growth[H - 1], rT = path.ret[H - 1];
  if (rT - gT < MIN_SPREAD) {
    return {
      code: 'spread', quarter: H - 1,
      message: 'In the last period, the required return must stay above sales growth (by at least 0.5 point), because that ' +
        'period continues forever. A company cannot grow faster than the return asked of it forever: the value would be infinite.',
    };
  }
  return null;
}

/** Value one scenario. Never returns NaN: { ok: true, ... } with every quarter, or { ok: false, error }. */
export function valueScenario(base, path) {
  const problem = checkScenario(base, path);
  if (problem) return { ok: false, error: problem };
  const H = path.growth.length;
  const sales = [...base.recent]; // index i + 4 is forecast quarter i
  const quarters = [];
  let discount = Math.pow(1 + path.ret[0], base.elapsed > 0 ? Math.min(base.elapsed, 1) : 0);
  let pvSum = 0;
  for (let q = 0; q < H; q++) {
    const revenue = sales[q] * (1 + path.growth[q]);
    sales.push(revenue);
    const netIncome = revenue * path.margin[q];
    discount /= Math.pow(1 + path.ret[q], 0.25);
    const pv = netIncome * discount;
    pvSum += pv;
    quarters.push({ q, revenue, netIncome, discount, pv, growth: path.growth[q], margin: path.margin[q], ret: path.ret[q] });
  }
  // After the horizon: the last four quarters, grown at gT each year, discounted at rT, forever.
  const gT = path.growth[H - 1], rT = path.ret[H - 1], mT = path.margin[H - 1];
  let nextYear = 0; // value at the horizon of the first year after it
  let nextYearProfit = 0;
  for (let j = 1; j <= 4; j++) {
    const ni = sales[H + j - 1] * (1 + gT) * mT;
    nextYearProfit += ni;
    nextYear += ni / Math.pow(1 + rT, j / 4);
  }
  const terminalValue = nextYear * (1 + rT) / (rT - gT);
  const pvTerminal = terminalValue * discount;
  const cash = Number.isFinite(base.cash) ? base.cash : 0;
  const other = Number.isFinite(base.other) ? base.other : 0;
  const equity = pvSum + pvTerminal + cash + other;
  const perShare = equity / base.shares;
  if (!Number.isFinite(perShare)) return err('overflow', 'These inputs give a value too large to compute. Bring the numbers closer to reality.');
  return {
    ok: true, quarters, pvForecast: pvSum,
    terminal: { growth: gT, margin: mT, ret: rT, nextYearProfit, value: terminalValue, discount, pv: pvTerminal },
    cash, other, equity, shares: base.shares, perShare,
    terminalShare: equity !== 0 ? pvTerminal / equity : 0,
  };
}

/**
 * More debt, a higher return asked (decision 185, founder): half a point for each 30% that a company's debt less cash comes to beside what the analyst says it is worth,
 * at most 3 points. Debt that brings growth and cash raises that worth, and so weighs less. `owed` in the base is that debt; 0 where the rule does not hold (start.js).
 */
export const FOR_DEBT = 0.005 / 0.3, MOST_FOR_DEBT = 0.03;
export const debtReturn = (base, perShare) => (!(base?.owed > 0) ? 0 : perShare > 0 ? Math.min(MOST_FOR_DEBT, (FOR_DEBT * base.owed) / (perShare * base.shares)) : MOST_FOR_DEBT);
const without = (base) => ({ ...base, owed: 0 });
const asking = (path, extra) => (extra ? { ...path, ret: path.ret.map((r) => r + extra) } : path);

/**
 * Weighted value of several scenarios [{ path, weight }]. Weights are shares of the total (they need not add to 100).
 * Any scenario that cannot be valued makes the whole result an error naming it.
 * A share is never worth less than zero: shareholders can lose what they put in and no more (decision 075). A scenario
 * whose cash adds up to less than nothing counts as 0, marked `floored`; its `result` keeps the figure before that.
 * `extra`: the return added for debt, the same in every scenario and quarter. It and the value depend on each other: they are worked out until they agree.
 */
export function valueWeighted(base, scenarios) {
  let extra = 0, r = weigh(base, scenarios);
  if (!(base?.owed > 0) || !r.ok) return { ...r, extra };
  for (let i = 0; i < 80; i++) {
    const next = debtReturn(base, r.perShare), done = Math.abs(next - extra) < 1e-9;
    if (done) break;
    extra = next; r = weigh(base, scenarios.map((s) => ({ ...s, path: asking(s.path, extra) })));
    if (!r.ok) break;
  }
  return { ...r, extra };
}
function weigh(base, scenarios) {
  const list = scenarios ?? [];
  const totalWeight = list.reduce((s, x) => s + (x.weight > 0 ? x.weight : 0), 0);
  if (!(totalWeight > 0)) return err('weights', 'Give at least one scenario a weight above zero.');
  const items = [];
  let perShare = 0;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (!(s.weight >= 0)) return err('weights', 'A weight cannot be negative.', { scenario: i });
    const r = valueScenario(base, s.path);
    if (!r.ok) {
      if (!(s.weight > 0)) { items.push({ ok: false, weight: 0, share: 0, error: r.error }); continue; }
      return { ok: false, error: { ...r.error, scenario: i } };
    }
    const share = s.weight / totalWeight;
    const worth = Math.max(0, r.perShare);
    perShare += share * worth;
    items.push({ ok: true, weight: s.weight, share, perShare: worth, floored: r.perShare < 0, result: r });
  }
  return { ok: true, perShare, items, totalWeight };
}

/** Gap between a value and a market price, as a fraction of the price (0.2 = value is 20% above price). */
export function gap(perShare, price) {
  if (!(price > 0) || !Number.isFinite(perShare)) return null;
  return perShare / price - 1;
}

/** Move one variable by `delta` in every quarter of a path. */
export function shiftPath(path, key, delta) {
  return { ...path, [key]: path[key].map((v) => v + delta) };
}

export const SENSITIVITY_STEPS = { growth: 0.01, margin: 0.01, ret: 0.005 };

/** The weighted value when each variable moves down and up in every quarter of every scenario. Widest first. */
export function sensitivity(base, scenarios, steps = SENSITIVITY_STEPS) {
  const mid = valueWeighted(base, scenarios);
  if (!mid.ok) return mid;
  const items = Object.entries(steps).map(([key, step]) => {
    const at = (d) => valueWeighted(base, scenarios.map((s) => ({ ...s, path: shiftPath(s.path, key, d) })));
    const lo = at(-step), hi = at(step);
    const low = lo.ok ? lo.perShare : null, high = hi.ok ? hi.perShare : null;
    return { key, step, low, high, lowError: lo.ok ? null : lo.error, highError: hi.ok ? null : hi.error,
      swing: Math.abs((high ?? mid.perShare) - (low ?? mid.perShare)) };
  });
  items.sort((x, y) => y.swing - x.swing);
  return { ok: true, base: mid.perShare, items };
}

/**
 * Year-on-year growth and net margin of the last reported quarters, for the "market-implied" start.
 * quarters: [{ revenue, netIncome }] oldest first, at least 8. Returns the latest 4, oldest first.
 */
export function recentTrend(quarters) {
  const n = quarters.length;
  if (n < 8) return null;
  const out = [];
  for (let i = n - 4; i < n; i++) {
    out.push({ growth: quarters[i].revenue / quarters[i - 4].revenue - 1, margin: quarters[i].netIncome / quarters[i].revenue });
  }
  return out;
}

/**
 * Reverse engineering: the level of one variable that makes the value equal a price.
 * The first `anchor` quarters keep the company's last reported year, season by season (forecast quarter q takes
 * the growth and margin of the reported quarter of the same season); `key` is then solved as one level for every
 * later quarter; the other variables come from `path`. For `ret`, every quarter is solved (there is no reported
 * return to keep). A longer trend gives each of those quarters its own. Never returns NaN: { ok, level, path, perShare } or { ok: false, error }.
 */
export function solveImplied(base, path, trend, key, price, anchor = 5) {
  if (!KEYS.includes(key)) return err('key', 'Choose growth, margin or required return to solve.');
  if (!(price > 0)) return err('price', 'A market price above zero is needed.');
  const H = path.growth.length;
  const start = { growth: [...path.growth], margin: [...path.margin], ret: [...path.ret] };
  const keep = key === 'ret' ? 0 : Math.min(anchor, H - 1);
  if (keep > 0 && !(trend?.length >= 4)) return err('trend', 'The last eight reported quarters are needed to start from them.');
  for (let q = 0; q < keep; q++) {
    const as = trend[q] ?? trend[q % 4];
    start.growth[q] = as.growth;
    start.margin[q] = as.margin;
  }
  const make = (level) => { const p = { ...start, [key]: [...start[key]] }; for (let q = keep; q < H; q++) p[key][q] = level; return p; };
  const rT = start.ret[H - 1], gT = start.growth[H - 1], extra = debtReturn(base, price); // at the price, the return added for debt is known
  const ranges = {
    growth: [-0.5, rT - MIN_SPREAD - 1e-9],
    margin: [-0.5, 0.95],
    ret: [gT + MIN_SPREAD + 1e-9, 1 - extra], // what debt adds comes on top, and 100% is the most
  };
  let [lo, hi] = ranges[key];
  if (!(hi > lo)) return err('range', 'With these other assumptions no level can be tried: raise the required return of the last period.');
  const f = (x) => valueScenario(base, asking(make(x), extra));
  const fLo = f(lo), fHi = f(hi);
  if (!fLo.ok || !fHi.ok) return { ok: false, error: (fLo.ok ? fHi : fLo).error };
  const rising = key !== 'ret';
  const vMin = rising ? fLo.perShare : fHi.perShare, vMax = rising ? fHi.perShare : fLo.perShare;
  if (price < vMin || price > vMax) {
    return err('unreachable', price > vMax
      ? `Even at the most favourable level tried, the value stays below the price (${vMax.toFixed(2)}).`
      : `Even at the least favourable level tried, the value stays above the price (${vMin.toFixed(2)}).`, { vMin, vMax });
  }
  for (let i = 0; i < 100; i++) {
    const m = (lo + hi) / 2;
    const v = f(m).perShare;
    if ((v < price) === rising) lo = m; else hi = m;
    if (hi - lo < 1e-9) break;
  }
  const level = (lo + hi) / 2;
  const done = f(level);
  return { ok: true, key, level, anchor: keep, path: make(level), perShare: done.perShare, result: done };
}

/**
 * What a price asks of one variable (decision 044): the one move, the same in every scenario and in each of the first
 * `quarters` quarters, that brings the weighted value to the price; everything else stays as set. A move of 0 means the
 * value is already the price. For growth the move covers 10 years, so it can be read beside the analyst's own growth.
 * Never returns NaN: { ok, delta, perShare } or { ok: false, error }.
 */
export function impliedShift(base, scenarios, key, price, quarters = 40) {
  if (!KEYS.includes(key)) return err('key', 'Choose growth, margin or required return to solve.');
  if (!(price > 0)) return err('price', 'A market price above zero is needed.');
  // At the price, the return added for debt is known: it is put in the paths, and the rest is solved without it.
  const extra = debtReturn(base, price), list = (scenarios ?? []).filter((s) => s.weight > 0).map((s) => ({ ...s, path: asking(s.path, extra) }));
  base = without(base);
  const start = valueWeighted(base, list);
  if (!start.ok) return start;
  // How far the move can go before a scenario stops having a value.
  let lo = { growth: -0.5, margin: -1.9, ret: -1 }[key], hi = { growth: 1, margin: 1.9, ret: 1 }[key];
  for (const { path } of list) {
    const moved = path[key].slice(0, quarters), H = path.growth.length, room = path.ret[H - 1] - path.growth[H - 1] - MIN_SPREAD;
    const least = Math.min(...moved), most = Math.max(...moved), reachesEnd = quarters >= H;
    if (key === 'growth') { lo = Math.max(lo, -0.99 - least); if (reachesEnd) hi = Math.min(hi, room - 1e-9); }
    if (key === 'margin') { lo = Math.max(lo, MIN_MARGIN + 0.01 - least); hi = Math.min(hi, 0.99 - most); }
    if (key === 'ret') { lo = Math.max(lo, 1e-6 - least, reachesEnd ? 1e-9 - room : -1); hi = Math.min(hi, 1 - most); }
  }
  const f = (d) => valueWeighted(base, list.map((s) => ({ ...s, path: { ...s.path, [key]: s.path[key].map((v, q) => (q < quarters ? v + d : v)) } })));
  const a = f(lo), b = f(hi);
  if (!a.ok || !b.ok) return { ok: false, error: (a.ok ? b : a).error };
  const rising = key !== 'ret';
  if (rising ? !(a.perShare <= price && price <= b.perShare) : !(b.perShare <= price && price <= a.perShare)) {
    return err('unreachable', 'No level of this variable alone brings the value to the price.');
  }
  for (let i = 0; i < 100 && hi - lo > 1e-10; i++) {
    const m = (lo + hi) / 2;
    if ((f(m).perShare < price) === rising) lo = m; else hi = m;
  }
  const delta = (lo + hi) / 2, done = f(delta);
  return done.ok ? { ok: true, key, delta, quarters, perShare: done.perShare } : done;
}
