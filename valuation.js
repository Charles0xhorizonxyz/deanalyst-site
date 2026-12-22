// DeAnalyst valuation engine (decision 013). Pure functions: no DOM, no network, no state.
//
// Three variables, set per period, read per quarter:
//   growth  sales growth, year on year: a quarter's sales = the same quarter a year earlier x (1 + growth)
//   margin  net profit margin: net profit = sales x margin
//   ret     required return, a yearly rate: each quarter is discounted by (1 + ret)^(1/4)
// The value of a share is the present value of all future net profit, divided by the shares. Net profit is
// already after interest and tax, so no cash or debt is added: it is what belongs to shareholders.
// The horizon is up to 120 quarters (30 years). After it, the last quarter's growth, margin and return continue
// forever (Gordon growth on the last four quarters, so the seasonal pattern carries on).
// A scenario is a path (one value per quarter for each variable). Scenarios are weighted into one value.
// Every rate is a fraction (0.08 means 8%). Quarter indexes start at 0 for the first forecast quarter.

export const MAX_QUARTERS = 120;
export const MIN_SPREAD = 0.005; // required return must exceed long-term growth by at least half a point
export const KEYS = ['growth', 'margin', 'ret'];
/** Period lengths in quarters, e.g. [1, 1, 1, 1, 1, 1, 8, ...], to periods [{ start, length }], at most 120 quarters. */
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
  if (!(H >= 4) || H > MAX_QUARTERS) return { code: 'horizon', message: 'The periods must cover at least one year and at most 30 years.' };
  for (const k of KEYS) {
    if (!Array.isArray(path[k]) || path[k].length !== H) return { code: k, message: `The ${k} values do not cover every quarter.` };
    for (let q = 0; q < H; q++) if (!Number.isFinite(path[k][q])) return { code: k, quarter: q, message: `A ${k} value is not a number.` };
  }
  for (let q = 0; q < H; q++) {
    if (path.growth[q] <= -1) return { code: 'growth', quarter: q, message: 'Sales cannot fall by 100% or more in a year.' };
    if (path.margin[q] <= -1 || path.margin[q] >= 1) return { code: 'margin', quarter: q, message: 'A net margin must be between -100% and 100%.' };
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
  let discount = 1;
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
  const equity = pvSum + pvTerminal;
  const perShare = equity / base.shares;
  if (!Number.isFinite(perShare)) return err('overflow', 'These inputs give a value too large to compute. Bring the numbers closer to reality.');
  return {
    ok: true, quarters, pvForecast: pvSum,
    terminal: { growth: gT, margin: mT, ret: rT, nextYearProfit, value: terminalValue, discount, pv: pvTerminal },
    equity, shares: base.shares, perShare,
    terminalShare: equity !== 0 ? pvTerminal / equity : 0,
  };
}

/**
 * Weighted value of several scenarios [{ path, weight }]. Weights are shares of the total (they need not add to 100).
 * Any scenario that cannot be valued makes the whole result an error naming it.
 */
export function valueWeighted(base, scenarios) {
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
    perShare += share * r.perShare;
    items.push({ ok: true, weight: s.weight, share, perShare: r.perShare, result: r });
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
 * return to keep). Never returns NaN: { ok, level, path, perShare } or { ok: false, error }.
 */
export function solveImplied(base, path, trend, key, price, anchor = 5) {
  if (!KEYS.includes(key)) return err('key', 'Choose growth, margin or required return to solve.');
  if (!(price > 0)) return err('price', 'A market price above zero is needed.');
  const H = path.growth.length;
  const start = { growth: [...path.growth], margin: [...path.margin], ret: [...path.ret] };
  const keep = key === 'ret' ? 0 : Math.min(anchor, H - 1);
  if (keep > 0 && (!trend || trend.length !== 4)) return err('trend', 'The last eight reported quarters are needed to start from them.');
  for (let q = 0; q < keep; q++) {
    start.growth[q] = trend[q % 4].growth;
    start.margin[q] = trend[q % 4].margin;
  }
  const make = (level) => { const p = { ...start, [key]: [...start[key]] }; for (let q = keep; q < H; q++) p[key][q] = level; return p; };
  const rT = start.ret[H - 1], gT = start.growth[H - 1];
  const ranges = {
    growth: [-0.5, rT - MIN_SPREAD - 1e-9],
    margin: [-0.5, 0.95],
    ret: [gT + MIN_SPREAD + 1e-9, 1],
  };
  let [lo, hi] = ranges[key];
  if (!(hi > lo)) return err('range', 'With these other assumptions no level can be tried: raise the required return of the last period.');
  const f = (x) => valueScenario(base, make(x));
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
