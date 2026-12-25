// DeAnalyst mock-up: the page. Maths in valuation.js, words in strings.js, figures in data/.
import {
  periodsFromLengths, editPeriods, pathFromPeriods, periodsFromPath, horizonOf, valueScenario, valueWeighted, sensitivity, solveImplied, impliedShift, recentTrend, gap, shiftPath,
  KEYS, MAX_QUARTERS, SENSITIVITY_STEPS, MIN_SPREAD,
} from './valuation.js';
import { parAt, CURVE_QUARTERS, quarterRates } from './rates.js';
import { startingPoint, spareCash, recentPace, returnStep, ownProfit, growthPoint, HARD_TO_VALUE, moneyEarns, cashBefore, NEW_MONEY_EARNS, startGrowth, START_LENGTHS, PLAN_LENGTHS, USUAL_SPREAD } from './start.js';
import { t } from './strings.js';
import { analystsMiddle, analystWeight, latestOfEach, varied } from './community.js';
import { VERSION } from './version.js';
import { summaryOf, differences, checks, rootOf, versionsOf } from './review.js';
import { factSheet, cashOver, returnBeside } from './factsheet.js';
import { threads, pieces, stocksOf, inOrder } from './talk.js';
import { fitPost, postLength, X_LIMIT } from './xpost.js';
import { stockAt, stockName, tickerOf } from './address.js';
import { classify, benchmark, sameAt, goodMargin } from './classify.js';
import { PROVIDERS, FUNDS, dayChange, marketGap, rankGaps, fitBoxes, fetchQuotes } from './prices.js';

const $ = (sel, root = document) => root.querySelector(sel);
// On the public site the pages are files and a small server answers the sign-in and the search (decision 040).
// Anywhere else (the local copy) the same address serves both.
const API = ['deanalyst.org', 'www.deanalyst.org'].includes(location.hostname) ? 'https://api.deanalyst.org' : '';
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(String(k)));
  return n;
};
const svg = (tag, attrs = {}) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

// ---------- Formats ----------
// Built once: making a formatter is slow, and a drag formats hundreds of numbers.
const USD = [0, 2].map((d) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: d })), WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = (v) => USD[Math.abs(v) >= 1000 ? 0 : 1].format(v);
const pct = (x, d = 1) => `${(x * 100).toFixed(d).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')}%`;
const pctSigned = (x, d = 1) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${pct(Math.abs(x), d)}`;
const signedPct = (x) => (x < 0 ? `−${pct(-x)}` : pct(x));
const points = (x) => pct(x).slice(0, -1);
const mill = (v) => WHOLE.format(v / 1e6);
const bigMoney = (v) => {
  const a = Math.abs(v);
  return `${v < 0 ? '−' : ''}$${a >= 1e12 ? t('trillions', { v: (a / 1e12).toFixed(2) }) : a >= 1e9 ? t('billions', { v: (a / 1e9).toFixed(1) }) : t('millions', { v: (a / 1e6).toFixed(0) })}`;
};
const signedMoney = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${money(Math.abs(v))}`;
const signedBig = (v) => `${v > 0 ? '+' : ''}${bigMoney(v)}`;
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
const shortDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dayMonth = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const round = (x, step) => Math.round(x / step) * step;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

// Calendar quarter of a date, and of the forecast quarter q (0 is the first after the last reported one).
const qOfDate = (d) => `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`;
// A quarter is named by its end date less two weeks: Coca-Cola's quarter ending 2 October is the July to September one.
const qEnd = (iso) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 14); return d; };
const qName = (iso) => qOfDate(qEnd(iso));
function forecastQ(c, q) {
  const d = qEnd(c.quarters.at(-1).end);
  d.setUTCDate(15);
  d.setUTCMonth(d.getUTCMonth() + 3 * (q + 1));
  return qOfDate(d);
}
const periodLabel = (c, p) => (p.length === 1 ? forecastQ(c, p.start) : t('to', { a: forecastQ(c, p.start), b: forecastQ(c, p.start + p.length - 1) }));

/** A period in words: a quarter by its name, whole years by their number, and the last one as the long term. */
function periodName(c, m, p) {
  const a = p.start / 4 + 1, b = (p.start + p.length) / 4;
  if (m.periods.length > 1 && p === m.periods.at(-1)) return t('longTermFrom', { from: Number.isInteger(a) ? t('splitYear', { a }).toLowerCase() : forecastQ(c, p.start) });
  if (p.length === 1 || !Number.isInteger(a) || !Number.isInteger(b)) return periodLabel(c, p);
  return a === b ? t('splitYear', { a }) : t('splitYears', { a, b });
}
/** The same, short enough for the bar over the graphs. */
function periodShort(c, m, p) {
  const a = p.start / 4 + 1, b = (p.start + p.length) / 4;
  if (m.periods.length > 1 && p === m.periods.at(-1)) return t('longTerm');
  if (p.length === 1) return forecastQ(c, p.start).slice(0, 2);
  if (!Number.isInteger(a) || !Number.isInteger(b)) return p.length % 4 ? t('quartersN', { n: p.length }) : p.length === 4 ? t('oneYear') : t('yearsN', { y: p.length / 4 });
  return a === b ? t('yearShort', { a }) : t('yearsShort', { a, b });
}

// ---------- Company figures ----------
const sum = (xs) => xs.reduce((s, x) => s + x, 0);
const hasCash = (c) => c.quarters.slice(-4).every((x) => Number.isFinite(x.fcf));
/** A reported quarter's free cash flow; its net profit for a company whose filings give no cash flow; null when only this quarter lacks it. */
const flowOf = (c, x) => (hasCash(c) ? x.fcf ?? null : x.netIncome);
function facts(c) {
  const q = c.quarters, usual = median(q.slice(-8).map((x) => ownProfit(x) / x.revenue));
  const ttm = sum(q.slice(-4).map((x) => x.revenue));
  const prev = sum(q.slice(-8, -4).map((x) => x.revenue));
  return {
    ttm, ttmGrowth: ttm / prev - 1, pace: recentPace(q, c.years),
    ttmMargin: sum(q.slice(-4).map((x) => x.netIncome)) / ttm,
    // Free cash flow (decision 061): null when the filings do not give it for the last four quarters.
    cashMargin: hasCash(c) ? sum(q.slice(-4).map((x) => x.fcf)) / ttm : null,
    cashUsual: cashOver(q)?.margin ?? null, // over up to three years
    lastGrowth: q.at(-1).revenue / q.at(-5).revenue - 1,
    medianMargin: usual,
    // What the money in the company earns (decision 062). A bank's debt is its raw material: only its own funds count.
    earns: moneyEarns({ profit: usual * c.latest.revenue, equity: c.latest.equity, debt: q.some((x) => x.kept != null) ? 0 : c.latest.debt }),
  };
}
// The four levels of a stock's classification (decision 045), or null when its code is not known yet.
const levelsOf = (c) => classify(c.sic?.code ?? state.sic?.companies?.[c.id], state.sic?.names ?? {}, c.sic?.name ?? null)
  ?.map((l) => (l.name && (l.level === 'group' || l.level === 'industry') ? { ...l, name: tidyIndustry(l.name) } : l)) ?? null;
// The SEC's own words, without the prefix the wider level already says ("Services-", "Retail-", "Wholesale-").
const tidyIndustry = (s) => { const low = s.toLowerCase().replace(/^(services|retail|wholesale)-/, '').replace(/,? ?\bnec\b/g, ', not elsewhere classified').replace(/ & /g, ' and '); return low[0].toUpperCase() + low.slice(1); };
function classLine(c) {
  // A code that ends in 0 names an industry group, so its last two levels carry the same name: say it once.
  const levels = levelsOf(c)?.filter((l, i, all) => !i || !l.name || l.name !== all[i - 1].name);
  if (!levels) return null;
  return el('div', { class: 'class-line small muted', id: 'class-line', title: t('classSource') },
    levels.map((l, i) => [i ? el('span', { class: 'sep', 'aria-hidden': 'true' }, '›') : null, el('span', { 'data-level': l.level, title: t(`classLevel.${l.level}`, { code: l.code }) }, l.name ?? t('classCode', { code: l.code }))]));
}
// The stock against its industry (decisions 044 and 046): net margin and sales growth of the company, of the
// scenario on screen and of the typical company of its narrowest level with at least five companies; then the peers.
const codeOf = (c) => c?.sic?.code ?? state.sic?.companies?.[c?.id];
const first10 = (xs) => sum(xs.slice(0, 40)) / Math.min(40, xs.length);
/** What scenarios say over their first 10 years, by their weights: net margin, sales growth, and the return asked above the government curve (the spread). */
function viewOf(scens) {
  const total = sum(scens.map((s) => s.weight)), w = (s) => (total > 0 ? s.weight / total : 1 / scens.length);
  const one = (s) => { const e = eff(s), cv = curveOf(s); return { margin: first10(s.path.margin), growth: first10(s.path.growth), spread: first10(e.ret.map((x, q) => x - cv[q])) }; };
  const out = { margin: 0, growth: 0, spread: 0 };
  for (const s of scens) { const v = one(s); for (const k of Object.keys(out)) out[k] += w(s) * v[k]; }
  return out;
}
/** The plain average of several analyses, or null when there is none. */
function viewsMean(vals) {
  if (!vals.length) return null;
  const vs = vals.map((v) => viewOf(scenariosOf(v)));
  return { n: vals.length, margin: mean(vs.map((x) => x.margin)), growth: mean(vs.map((x) => x.growth)), spread: mean(vs.map((x) => x.spread)) };
}
/**
 * The sales growth the price implies (decision 044): the average growth of the first 10 years at which these scenarios'
 * weighted value is the market price, everything else as set. Null without a price, or when no growth alone reaches it.
 */
function impliedGrowth(c, scens, h) {
  if (!(c.marketPrice > 0)) return null;
  const list = sum(scens.map((s) => s.weight)) > 0 ? scens : scens.map((s) => ({ ...s, weight: 1 }));
  const r = impliedShift(baseOf(c, h), list.map((s) => ({ weight: s.weight, path: eff(s) })), 'growth', c.marketPrice);
  return r.ok ? viewOf(list).growth + r.delta : null;
}
/** The latest analysis of each analyst on each stock of the same industry level as `c`. */
function industryAnalyses(c, b) {
  const seen = new Set();
  return allValuations().filter((v) => sameAt(b.level, codeOf(c), codeOf(state.companies[v.company])) && !seen.has(`${v.analyst} ${v.company}`) && seen.add(`${v.analyst} ${v.company}`));
}
const benchOf = (c) => benchmark(codeOf(c), state.industries?.levels, 5, state.sic?.names ?? {});
const levelNameOf = (b) => (b.level === 'group' || b.level === 'industry' ? (b.name ? tidyIndustry(b.name) : t('classCode', { code: b.code })) : b.name);
const numCell = (x) => el('td', { class: 'num' }, x == null ? '–' : x < 0 ? `−${pct(-x)}` : pct(x));
/** Margin, growth (with the growth the price implies) and spread side by side: the company (when asked), `own` ({ head, scens }), the analysts on the stock, the industry. */
function compareTable(c, b, own, withCompany) {
  const f = withCompany ? facts(c) : null;
  const reviews = reviewsOf(c.id), on = viewsMean(reviews), inInd = industryAnalyses(c, b), ind = viewsMean(inInd);
  const stocks = new Set(inInd.map((v) => v.company)).size;
  const view = viewOf(own.scens);
  const priced = c.marketPrice > 0, asked = priced ? reviews.map((v) => impliedGrowth(c, scenariosOf(v), v)).filter((x) => x != null) : [];
  // The industry's figure is of net profit: the filings of 1,500 companies were read for that only.
  const cells = (id, label, company, ownValue, analysts, industry) => el('tr', { 'data-row': id }, el('td', {}, label), f ? numCell(company) : null, numCell(ownValue), numCell(analysts), numCell(industry));
  const row = (id, label, company, k, industry) => cells(id, label, company, view[k], on?.[k], industry);
  return [
    el('div', { class: 'calc-wrap' }, el('table', { class: 'calc compare' },
      el('thead', {}, el('tr', {}, el('th', {}), f ? el('th', { class: 'num' }, t('compareCompany', { name: c.name })) : null, el('th', { class: 'num' }, own.head), el('th', { class: 'num' }, t('compareAnalysts', { n: on?.n ?? 0 })), el('th', { class: 'num' }, t('compareIndustry')))),
      el('tbody', {},
        row('margin', t('compareCash'), f?.cashMargin, 'margin', null),
        cells('profit', t('compareMargin'), facts(c).ttmMargin, null, null, b.margin),
        row('growth', t('compareGrowth'), f?.ttmGrowth, 'growth', b.growth),
        priced ? cells('implied', t('compareImplied'), null, impliedGrowth(c, own.scens, own.holder), asked.length ? mean(asked) : null, null) : null,
        row('spread', t('compareSpread'), null, 'spread', ind?.spread)))),
    priced ? el('p', { class: 'small muted', style: 'margin-top:8px' }, t('compareImpliedNote', { price: money(c.marketPrice) })) : null,
    el('p', { class: 'small muted', style: 'margin-top:8px' }, t('compareColumns'), ' ', ind ? t('compareSpreadNote', { n: ind.n, m: stocks }) : t('compareSpreadNone'),
      b.growthLong != null ? ` ${t('compareLong', { span: state.industries.span, g: pctSigned(b.growthLong) })}` : ''),
  ];
}
function renderCompare(c, m, card = $('#compare-card'), head = null) {
  if (!card) return;
  const code = codeOf(c), ind = state.industries;
  const b = benchOf(c);
  card.hidden = !b;
  if (!b) return;
  const s = m.scenarios[m.active];
  const levelName = levelNameOf(b);
  const num = numCell;
  const peers = (ind.levels[`industry:${classify(code)[3].code}`]?.peers ?? []);
  card.replaceChildren(
    el('h2', {}, t('compareTitle', { name: c.name })),
    el('p', { class: 'small muted' }, t('compareNote', { level: levelName, n: b.n, year: ind.year })),
    ...compareTable(c, b, { head: head ?? t('compareScenario', { name: s.name }), scens: head ? m.scenarios : [s], holder: m }, true).filter(Boolean),
    ...(peers.length > 1 ? [
      el('h3', { style: 'margin-top:14px' }, t('peersTitle')),
      el('div', { class: 'calc-wrap' }, el('table', { class: 'calc compare', id: 'peers' },
        el('thead', {}, el('tr', {}, el('th', {}), el('th', { class: 'num' }, t('peersSales')), el('th', { class: 'num' }, t('compareMargin')), el('th', { class: 'num' }, t('compareGrowth')))),
        el('tbody', {}, peers.map((p) => el('tr', { class: p.ticker === c.ticker ? 'go total' : 'go', tabindex: '0', 'data-cik': p.cik, onclick: () => openListed(p), onkeydown: (e) => { if (e.key === 'Enter') openListed(p); } }, el('td', {}, el('span', { class: 'peer' }, p.name), el('span', { class: 'muted' }, ` ${p.ticker}`)), el('td', { class: 'num' }, t('billions', { v: (p.sales / 1e9).toFixed(1) })), num(p.margin), num(p.growth)))))),
      el('p', { class: 'small muted', style: 'margin-top:8px' }, t('peersNote', { year: ind.year })),
    ] : []));
}
/** What the engine starts from. `h` is the draft or the published analysis whose number of shares is used. */
// The value is that of today, or of the day the analysis was published (h.date).
const sinceQuarter = (c, h) => clamp((Date.parse(h?.date ?? new Date().toISOString().slice(0, 10)) - Date.parse(h?.base?.end ?? c.quarters.at(-1).end)) / (365.25 * 86400000), 0, 1);
const baseOf = (c, h) => ({ recent: h?.base?.recent ?? c.quarters.slice(-4).map((x) => x.revenue), shares: sharesOf(c, h), elapsed: sinceQuarter(c, h), cash: h?.cash?.n ?? 0, other: sum((h?.other ?? []).map((x) => x.n)) });
/** The same for the starting point, which counts the cash of the filings. */
const startBase = (c) => ({ ...baseOf(c), cash: cashOf(c).n });

// ---------- Plans and scenarios ----------
// What "Back to one period" gives: one period for the 30 years. A stock opens with the plan of start.js.
const DEFAULT_LENGTHS = [MAX_QUARTERS];
// Sample analysts set three levels: the first 6 quarters, to year 10, years 11 to 30.
const SPEC_LENGTHS = [6, 34, 84];
// Valuations published before periods had free lengths kept blocks of units.
const OLD_UNITS = { quarter: 1, half: 2, year: 4, five: 20 };
const lengthsOfPlan = (plan) => plan.flatMap((b) => Array(b.count).fill(OLD_UNITS[b.unit] ?? 4));
const clonePath = (p) => ({ growth: [...p.growth], margin: [...p.margin], ret: [...p.ret] });

/** Make every quarter of a period equal to the period's first quarter, at the plan's horizon. */
function fitPath(path, periods) {
  const H = horizonOf(periods);
  const out = { growth: new Array(H), margin: new Array(H), ret: new Array(H) };
  for (const k of KEYS) {
    const src = path[k];
    for (const p of periods) {
      const v = src[Math.min(p.start, src.length - 1)];
      for (let q = p.start; q < p.start + p.length; q++) out[k][q] = v;
    }
  }
  return out;
}
/** A path of every quarter from three levels per variable (first 6 quarters, to year 10, years 11 to 30), in percent. */
function specPath(s) {
  const path = { growth: [], margin: [], ret: [] };
  for (let q = 0; q < MAX_QUARTERS; q++) {
    const i = q < 6 ? 0 : q < 40 ? 1 : 2;
    for (const k of KEYS) path[k].push(s[k][i] / 100);
  }
  return path;
}
/** The margin of a good company of its industry, for a company with losses. */
const peersOf = (c) => state.industries?.levels?.[`industry:${classify(c.sic?.code ?? state.sic?.companies?.[c.id], state.sic?.names ?? {})?.[3]?.code}`]?.peers ?? [];
const goodOf = (c) => goodMargin(peersOf(c), c.cik);
/** The starting point of a stock (start.js): what is reported, its industry, and the market price when there is one. */
function startOf(c) {
  const f = facts(c), industryGrowth = benchOf(c)?.growth ?? null, price = c.marketPrice > 0 ? c.marketPrice : null;
  const p = startingPoint({ base: startBase(c), growth: f.pace.growth, slowed: f.pace.slowed, margin: f.medianMargin, cashMargin: f.cashMargin, cashUsual: f.cashUsual, earns: f.earns, industryGrowth, goodMargin: goodOf(c), price, curve: state.rf });
  return {
    scenarios: p.scenarios.map((s) => ({ name: t(`defaultNames.${s.id}`), weight: s.weight, retMode: 'spread', path: s.path })),
    start: { by: p.by, spread: p.spread, near: p.near, mature: p.margin, levels: p.loss ? p.growth : startGrowth(f.pace.growth, industryGrowth), raised: p.growth[0] - startGrowth(f.pace.growth, industryGrowth)[0], industryGrowth, price, live: !!c.livePrice, loss: p.loss, cash: p.loss ? cashBefore(baseOf(c).recent, p.scenarios[1].path) : null },
  };
}
const startingScenarios = (c) => startOf(c).scenarios;
const planKey = (m) => JSON.stringify([m.lengths, m.scenarios, m.shares, m.cash, m.other]);
function newModel(c, from) {
  const fresh = from ? null : startOf(c);
  const lengths = [...(from?.lengths ?? (from?.plan ? lengthsOfPlan(from.plan) : from ? DEFAULT_LENGTHS : PLAN_LENGTHS))];
  const periods = periodsFromLengths(lengths);
  const scenarios = (from ?? fresh).scenarios.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, rf: s.rf, rfDate: s.rfDate, path: fitPath(s.path, periods) }));
  const m = { lengths: periods.map((p) => p.length), periods, scenarios, shares: from?.shares ?? { basis: 'circulating' }, cash: from ? from.cash ?? { basis: 'none', n: 0 } : { basis: cashOf(c).n ? 'filings' : 'none', n: cashOf(c).n }, other: (from?.other ?? []).map((x) => ({ ...x })), together: true, active: Math.min(1, scenarios.length - 1), implied: { key: 'growth', from: Math.min(1, scenarios.length - 1), anchor: 5 } };
  if (fresh) m.start = { ...fresh.start, key: planKey(m) };
  return m;
}
/** A start made without the market price is made again when the real price comes, unless the analyst has changed it. */
function restart(c) {
  const m = state.models[c.id];
  if (!m?.start || (m.start.live === !!c.livePrice && (m.start.price != null) === (c.marketPrice > 0)) || planKey(m) !== m.start.key) return false;
  state.models[c.id] = { ...newModel(c), active: m.active, implied: m.implied };
  return true;
}
/** How the starting point was made, in words. */
function startNote(c, m) {
  const f = facts(c), st = m.start ?? startOf(c).start, [g1, g2, g3] = st.levels.map((x) => signedPct(x));
  if (st.loss) return [
    t('startLoss', { name: c.name, now: signedPct(st.near), m: signedPct(st.mature), from: t(goodOf(c) == null ? 'startLossStandIn' : 'startLossGood') }), ' ',
    t(st.by ? 'startLossGrowth' : st.price ? 'startLossUnmet' : 'startLossNoPrice', { price: money(st.price), g1, g2, g3, own: signedPct(f.ttmGrowth), last: signedPct(f.lastGrowth), s: points(st.spread) }), ' ',
    st.cash ? t('startCash', { need: bigMoney(st.cash.need), year: String(st.cash.year), cash: c.latest.cash == null ? '–' : bigMoney(c.latest.cash), date: shortDate(c.latest.fiscalYearEnd) }) : '',
  ];
  return [
    t('startGrowthNote', { g1, g2, g3 }), ' ',
    t(`startPace.${f.pace.from}`, { ttm: signedPct(f.pace.ttm), two: signedPct(f.pace.two), last: signedPct(f.pace.last) }), ' ',
    f.pace.eased ? `${t('startPaceYears', { years: signedPct(f.pace.years), own: signedPct(f.pace.growth) })} ` : '',
    t(`${st.industryGrowth == null ? 'startOwn' : 'startHalf'}Note`, { own: signedPct(f.pace.growth), ind: signedPct(st.industryGrowth ?? 0) }), ' ',
    t(f.cashMargin == null ? 'startMarginOnly' : 'startMarginNote', { from: t(f.pace.slowed ? 'startNearSlow' : 'startNearYear'), now: signedPct(st.near), m: signedPct(st.mature), usual: signedPct(f.medianMargin), years: signedPct(f.cashUsual ?? f.cashMargin ?? 0) }), ' ',
    f.cashMargin == null ? '' : `${t(f.earns == null ? 'startEarnsUnknown' : 'startEarnsNote', { r: pct(f.earns ?? NEW_MONEY_EARNS, 0), what: t(c.quarters.some((x) => x.kept != null) ? 'moneyOwn' : 'moneyAll') })} `,
    st.by === 'return' ? t('startByReturn', { s: points(st.spread), price: money(st.price) })
      : st.by === 'growth' ? t(st.raised > 0 ? 'startByGrowth' : 'startByLessGrowth', { d: points(Math.abs(st.raised)), s: points(st.spread), price: money(st.price) })
        : t(st.price ? 'startByNone' : 'startNoPrice', { s: points(USUAL_SPREAD) }),
  ];
}

// ---------- State ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('deanalyst.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('deanalyst.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
// 'near' shows all 30 years with the first quarters drawn wide; the others show so many years evenly.
const VIEWS = ['near', 5, 10, 30];
const state = {
  screen: 'home',
  companies: {},
  order: [],
  companyId: 'coca-cola',
  models: {},
  social: null,
  // What was "shared" before there was a shared place was never seen by anyone: it is one's own only, until published again.
  published: store.get('published2', []).map((v) => (v.sent ? v : { ...v, shared: false })),
  follows: new Set(store.get('follows', [])),
  // What you wrote in the chats. The comments kept by versions before v0.0.1.19 (`chat`) are taken over once.
  posts: store.get('posts', null) ?? Object.entries(store.get('chat', {})).flatMap(([v, xs]) => xs.map((m, i) => ({ id: `me-${v}-${i}`, who: 'me', text: m.text, at: `${m.date}T12:00:00.000Z`, re: `analysis:${v}`, to: null, likes: 0 }))),
  likes: new Set(store.get('likes', [])),
  prefs: store.get('prefs', { analystUpdates: true, results: true, guidance: true, replies: false }),
  curves: store.get('curves', []),
  prices: store.get('prices', {}),
  picture: store.get('picture', {}), // { use: 'x' | 'own' | 'none', own: the picture itself } (decision 096)
  ratings: store.get('analysisRatings', {}),
  myStocks: store.get('myStocks', []),
  x: store.get('x', null),
  dataKey: store.get('dataKey', ''),
  // Both start as they were last time, until the server answers.
  feedKey: store.get('feedKey', false), // true when the local server keeps a key, reading or not
  feed: store.get('feed', false), // true once the local server says it reads the prices itself (decision 063)
  chartMode: store.get('chartMode', 'amount'),
  view: VIEWS.includes(store.get('timeView', 'near')) ? store.get('timeView', 'near') : 'near',
  quotes: store.get('quotes', { at: null, bySymbol: {} }),
  quoteError: null,
  rf: [],
  treasury: null,
  guidance: {},
  lesson: { step: 0, shift: 0 },
};
const company = () => state.companies[state.companyId];
const model = () => state.models[state.companyId];
const weightedOf = (c, m) => valueWeighted(baseOf(c, m), forEngine(m));

// ---------- Small UI helpers ----------
let toastTimer;
function toast(msg) {
  const n = $('#toast');
  n.textContent = msg;
  n.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { n.hidden = true; }, 3800);
}
function showTip(e, text) {
  const n = $('#tip');
  n.textContent = text;
  n.hidden = false;
  const r = n.getBoundingClientRect();
  n.style.left = `${clamp(e.clientX - r.width / 2, 6, window.innerWidth - r.width - 6)}px`;
  n.style.top = `${e.clientY - r.height - 12}px`;
}
const hideTip = () => { $('#tip').hidden = true; };
function withTip(node, text) {
  node.addEventListener('pointermove', (e) => showTip(e, typeof text === 'function' ? text() : text));
  node.addEventListener('pointerleave', hideTip);
  return node;
}
function openSheet(content) {
  const s = $('#sheet');
  s.replaceChildren(el('button', { class: 'btn ghost small sheet-close', onclick: closeSheet }, t('close')), content);
  s.hidden = false;
  $('#sheet-backdrop').hidden = false;
  s.scrollTop = 0;
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet-backdrop').hidden = true; }
const ICONS = {
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-6h4v6"/>',
  mine: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 16h7"/>',
  value: '<path d="M4 19l5-6 4 3 7-9"/><path d="M4 4v15h16"/>',
  about: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/><path d="M9 7h6"/>',
  publish: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M5 20h14"/>',
  alerts: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',
  analyst: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  results: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 15v-3M12 15V9M16 15v-5"/>',
  guidance: '<path d="M4 17l6-6 4 4 6-6"/><path d="M15 9h5v5"/>',
};
const icon = (name) => { const s = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.innerHTML = ICONS[name]; return s; };

// ---------- Navigation ----------
// Two places in the menu (decision 064): Home, the same for everyone, and My stocks. Alerts are a bell in the header, and a third entry
// at the foot of a phone's screen; one's own page and the settings are under the account. A stock holds facts, an analysis one person's view of one stock, 'value' is
// where one makes one's own. Each page has its address, so it can be linked to and the browser's Back works.
const NAV = ['home', 'mine', 'about'];
const SCREENS = [...NAV, 'stock', 'analysis', 'analyst', 'value', 'publish', 'method', 'alerts', 'settings'];
// Parts of other pages that have an address of their own (decisions 099 and 101): two tabs of one's own page, and the method, in About.
const MY_TABS = ['alerts', 'settings'];
const ENTRY = { stock: 'home', analysis: 'home', analyst: 'home' };
const entryOf = (screen) => (NAV.includes(screen) ? screen : screen in ENTRY ? ENTRY[screen] : 'mine');
const ADDRESS = { analyst: 'people', mine: 'my-stocks', value: 'my-analysis' };
const OLD_ADDRESS = { work: 'mine', profile: 'settings' }; // before decision 064
const STOCK_PAGES = ['stock', 'value', 'publish']; // their address holds the ticker (decision 106)
const addressOf = (screen, id) => `#${ADDRESS[screen] ?? screen}${id ? `/${encodeURIComponent(id)}` : ''}`;
/** The tab of one's own page on the screen, when it has an address of its own. */
const myTab = () => (state.screen === 'analyst' && state.pageId === 'me' && MY_TABS.includes(state.personTab) ? state.personTab : null);
const onSettings = () => myTab() === 'settings';
/** The page an address asks for: [screen, id]. */
function pageAt(hash) {
  const [name, id, tab] = hash.replace(/^#/, '').split('/');
  if (name === ADDRESS.analyst && id === 'me' && MY_TABS.includes(tab)) return [tab, null];
  if (name === 'about' && id === 'method') return ['method', null];
  return [Object.keys(ADDRESS).find((k) => ADDRESS[k] === name) ?? OLD_ADDRESS[name] ?? (name || 'home'), id ? decodeURIComponent(id) : null];
}
function renderNav() {
  $('#nav').replaceChildren(...NAV.map((s) => {
    const b = el('button', { 'data-go': s, onclick: () => go(s) }, icon(s), el('span', {}, t(`nav.${s}`)));
    if (s === 'mine' && state.myStocks.length) b.append(el('span', { class: 'nav-count num' }, String(state.myStocks.length)));
    if (s === entryOf(state.screen) && !(state.screen === 'analyst' && state.pageId === 'me')) b.setAttribute('aria-current', 'page');
    return b;
  }));
  markAccount();
}
function go(screen, { id = null, scroll = true, replace = false } = {}) {
  if (!SCREENS.includes(screen)) screen = 'home';
  const mine = MY_TABS.includes(screen) ? screen : null, method = screen === 'method';
  if (mine) { screen = 'analyst'; id = 'me'; state.personAt = 'me'; state.personTab = mine; }
  else if (MY_TABS.includes(state.personTab)) state.personTab = 'posts';
  if (method) screen = 'about';
  if (screen === 'analysis' && !allValuations().some((v) => v.id === id)) screen = 'home';
  if (screen === 'analyst' && !analyst(id)) screen = 'home';
  if (STOCK_PAGES.includes(screen)) { if (state.companies[id]) state.companyId = id; id = state.companyId; }
  else if (!['analysis', 'analyst'].includes(screen)) id = null;
  state.screen = screen; state.pageId = id;
  redrawPage = null;
  // The page left behind is emptied, so nothing of it is drawn again and no name is used twice.
  for (const x of document.querySelectorAll('.screen')) { x.hidden = x.dataset.screen !== screen; if (x.hidden) x.replaceChildren(); }
  renderPage();
  renderNav();
  renderStrip();
  const to = `${addressOf(screen, STOCK_PAGES.includes(screen) && state.companies[id] ? stockName(state.companies[id]) : id)}${mine ? `/${mine}` : method ? '/method' : ''}`;
  if (location.hash !== to) history[location.hash && !replace ? 'pushState' : 'replaceState'](null, '', to);
  if (method) $('#about-method').scrollIntoView({ block: 'start' });
  else if (scroll) window.scrollTo({ top: 0 });
}
const PAGES = { home: () => renderHome(), stock: () => renderStock(), analysis: () => renderAnalysis(), analyst: () => renderAnalyst(), value: () => renderValue(), mine: () => renderMine(), publish: () => renderPublish(), about: () => renderAbout() };
const renderPage = () => PAGES[state.screen]();
// What a page with graphs draws again when the window changes size.
let redrawPage = null;

// ---------- Value screen ----------
// One column: what the market says and what your analysis says, the quarters reported and forecast to 30 years,
// the scenarios, the periods with their assumptions, then the reverse engineering and the details.
/** How much time the graphs show, and amounts of the day or today's worth. */
const graphTabs = (redraw) => {
  const tabs = (name, all, now, set, label, help) => el('div', { class: 'tabs mode-tabs', role: 'tablist', 'aria-label': name }, all.map((x) => el('button', { role: 'tab', 'data-view': String(x), title: help?.(x), 'aria-selected': String(now() === x), onclick: (e) => {
    set(x);
    for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-selected', String(b.dataset.view === String(x)));
    redraw();
  } }, label(x))));
  return [
    tabs(t('viewYears'), VIEWS, () => state.view, (y) => { state.view = y; store.set('timeView', y); }, (y) => (y === 'near' ? t('viewNear') : t('yearsN', { y })), (y) => (y === 'near' ? t('viewNearHelp') : null)),
    tabs(t('chartModes'), ['amount', 'today'], () => state.chartMode, (k) => { state.chartMode = k; store.set('chartMode', k); }, (k) => t(`chartMode.${k}`))];
};
const graphLegend = () => el('div', { class: 'legend' },
  el('span', {}, el('i', { class: 'sw sales' }), t('chartSales')),
  el('span', {}, el('i', { class: 'sw profit' }), t('chartCash')),
  el('span', {}, el('i', { class: 'sw past' }), t('chartReported')));
function renderValue() {
  const c = company();

  const chartCard = el('div', { class: 'card', id: 'chart-card' },
    el('div', { class: 'card-head' }, el('h2', {}, t('playTitle')), el('div', { class: 'small chart-scen', id: 'chart-scen' })),
    el('div', { class: 'score', id: 'score' }),
    el('div', { class: 'small share-basis', id: 'share-basis' }),
    el('div', { class: 'small share-basis', id: 'cash-basis' }),
    el('div', { class: 'small share-basis', id: 'other-basis' }),
    el('div', { class: 'graph-head' }, el('strong', {}, t('chartTitle')),
      graphTabs(renderChart)),
    el('div', { class: 'chart', id: 'chart' }),
    graphLegend(),
    el('p', { class: 'small muted play-hint' }, t('playHint')),
    el('div', { class: 'play-scroll' },
      el('div', { class: 'period-bar', id: 'period-bar', role: 'group', 'aria-label': t('periodBar') }),
      el('div', { class: 'strips', id: 'strips' })),
    el('div', { class: 'value-split', id: 'value-split' }),
    el('div', { class: 'period-edit', id: 'period-edit' }));
  const chartNotes = el('div', { class: 'chart-notes small muted' },
    el('p', {}, t('chartNote')),
    el('p', { id: 'start-note' }),
    el('p', {}, t('source', { source: c.source.replace('10-K filings', '10-K and 10-Q filings'), date: shortDate(c.extractedAt) })));

  $('#screen-value').replaceChildren(
    el('div', { class: 'mini-value', id: 'mini-value', 'aria-hidden': 'true', hidden: true }),
    backTo(c),
    el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, t('myAnalysisOf', { name: c.name }), el('span', { class: 'muted' }, ` ${c.ticker}`)),
      el('button', { class: 'btn small', onclick: () => go('publish') }, t('writeHypotheses'))),
    el('p', { class: 'small muted' }, t('draftKept'), ' ', startedFrom(model().from)),
    el('div', { class: 'card value-card', id: 'value-card', 'aria-live': 'polite' }),
    // The first period sits right under the chart, so its sliders and the bars are seen together.
    chartCard,
    chartNotes,
    el('div', { class: 'card', id: 'compare-card', hidden: true }),
    el('div', { class: 'card', id: 'guidance-card' }),
    el('div', { class: 'card', id: 'discount-card' }),
    el('div', { class: 'card', id: 'scenarios-card' }),
    el('div', { class: 'card', id: 'implied-card' }),
    el('div', { class: 'card' },
      el('h2', {}, t('whatMoves')),
      el('p', { class: 'small muted' }, t('whatMovesNote')),
      el('div', { class: 'tornado', id: 'tornado', role: 'img', 'aria-label': t('tornadoAria') }),
      el('div', { class: 'legend' },
        el('span', {}, el('i', { style: 'background:var(--down)' }), t('lower')),
        el('span', {}, el('i', { style: 'background:var(--up)' }), t('higher')))),
    el('div', { class: 'card' }, el('details', { class: 'calc', id: 'calc' }, el('summary', {}, t('seeCalculation')), el('div', { id: 'calc-body' }))),
    el('button', { class: 'btn block', onclick: () => go('publish') }, t('writeHypotheses')));
  renderScenarios();
  renderGuidance(c, $('#guidance-card'));
  renderPeriods();
  renderDiscount();
  renderImpliedControls();
  playable($('#strips'));
  renderShares(c, model());
  renderCash(c, model());
  renderOther(model());
  update();
  watchValueCard();
}
// ---------- Search any company ----------
// The local server reads the SEC's list and the company's filings (tools/lookup.mjs). What it found is kept in this
// browser, so a company already opened does not need it again.
function addCompany(c, guidance) {
  c.marketPrice ??= state.prices[c.id] ?? null;
  state.companies[c.id] = c;
  if (guidance) state.guidance[c.id] = guidance;
  if (!state.order.includes(c.id)) state.order.push(c.id);
  state.models[c.id] ??= openModel(c);
}
// The strip under the header, on every page: my stocks first, then the stocks most recently reviewed, then any other
// stock opened. Each one shows its ticker and the day's change, and opens the stock's page.
function renderStrip() {
  if (!state.social) return;
  const chip = (id) => {
    const c = state.companies[id];
    return el('button', { class: 'chip', 'data-chip': id, title: c.name, 'aria-pressed': String(['stock', 'value'].includes(state.screen) && id === state.companyId), onclick: () => openCompany(id) },
      el('span', { class: 'nm' }, c.name), el('span', { class: 'tk' }, c.ticker), changeTag(c));
  };
  const mine = state.myStocks.filter((id) => state.companies[id]);
  const reviewed = state.order.filter((id) => !mine.includes(id)).map((id) => ({ id, k: consensus(id) })).filter((x) => x.k.value != null).sort((x, y) => y.k.date.localeCompare(x.k.date)).map((x) => x.id);
  const others = state.order.filter((id) => !mine.includes(id) && !reviewed.includes(id));
  const label = (text, onclick, opens) => el('button', { class: opens ? 'strip-label opens' : 'strip-label', onclick }, text);
  $('#strip').replaceChildren(...[
    label(t('myStocksTitle'), () => go('mine'), true), mine.length ? mine.map(chip) : el('span', { class: 'small muted strip-none' }, t('stripNone')),
    reviewed.length ? [label(t('stripReviewed'), () => go('home')), reviewed.map(chip)] : null,
    others.length ? [label(t('stripOpened'), null), others.map(chip)] : null].flat(Infinity).filter(Boolean));
  const on = $('#strip [aria-pressed="true"]');
  if (on) requestAnimationFrame(() => { $('#strip').scrollLeft = Math.max(0, on.offsetLeft - $('#strip').offsetLeft - 120); });
}
/** The company of an SEC number: the one on the page, or read from its filings through the server. Gives { id } or { why }. */
async function companyOf({ cik }) {
  const known = Object.values(state.companies).find((c) => Number(c.cik) === Number(cik));
  if (known && !known.id.startsWith('cik-')) return { id: known.id };
  let res, body;
  try { res = await fetch(`${API}/api/company?cik=${Number(cik)}`); body = await res.json(); } catch { /* said below */ }
  if (!res?.ok || !body?.company) return known ? { id: known.id } : { why: body?.why ?? t('searchFailed') };
  // Newer figures than the ones kept: start from them.
  if (known && known.quarters.at(-1).end !== body.company.quarters.at(-1).end) delete state.models[known.id];
  addCompany(body.company, body.guidance);
  store.set('companies', { ...store.get('companies', {}), [body.company.id]: body });
  return { id: body.company.id };
}
/** Opens the page of any listed company from a list. The last one pressed wins, unless the reader has gone elsewhere. */
let opening = 0;
async function openListed(x) {
  const mine = ++opening, from = location.hash;
  const known = Object.values(state.companies).find((c) => Number(c.cik) === Number(x.cik));
  if (known) { openCompany(known.id); return; }
  toast(t('searchReading', { name: x.name }));
  const r = await companyOf(x);
  if (mine !== opening || location.hash !== from) return;
  if (r.id) openCompany(r.id); else toast(r.why);
}
/** A typed address of a stock that is not here yet: its ticker is looked up among all listed companies, and its page opens. */
async function openTyped(screen, name) {
  const mine = ++opening, tk = tickerOf(name);
  go('home', { replace: true });
  const from = location.hash, still = () => mine === opening && location.hash === from;
  toast(t('searchReading', { name: tk }));
  const found = await fetch(`${API}/api/search?q=${encodeURIComponent(tk)}`).then((r) => (r.ok ? r.json() : null), () => null).catch(() => null);
  if (!still()) return;
  const hit = Array.isArray(found) ? found.find((x) => tickerOf(x.ticker) === tk) : null;
  if (!hit) { toast(found ? t('tickerNothing', { q: tk }) : t('searchFailed')); return; }
  const r = await companyOf(hit);
  if (!still()) return;
  if (!r.id) { toast(r.why); return; }
  if (screen === 'stock') openCompany(r.id); else go(screen, { id: r.id });
}
function searchBox() {
  const input = el('input', { type: 'search', id: 'company-search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'company-results', 'aria-autocomplete': 'list', autocomplete: 'off', placeholder: t('searchPlaceholder'), 'aria-label': t('searchPlaceholder') });
  const listBox = el('div', { class: 'search-results', id: 'company-results', role: 'listbox', hidden: true });
  let timer, asked = 0, hits = [], at = 0;
  const show = (...kids) => { listBox.replaceChildren(...kids); listBox.hidden = false; input.setAttribute('aria-expanded', 'true'); };
  const hide = () => { listBox.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const message = (text) => show(el('p', { class: 'small muted', role: 'status' }, text));
  const mark = () => { [...listBox.children].forEach((n, i) => n.setAttribute('aria-selected', String(i === at))); input.setAttribute('aria-activedescendant', `hit-${at}`); };
  const open = (id) => { input.value = ''; hits = []; hide(); input.blur(); openCompany(id); };
  async function pick(x) {
    if (x.go) { input.value = ''; hits = []; hide(); input.blur(); x.go(); return; }
    const mine = ++asked;
    input.value = x.name;
    message(t('searchReading', { name: x.name }));
    const r = await companyOf(x);
    if (mine !== asked) return;
    if (r.id) open(r.id); else message(r.why);
  }
  async function look() {
    const q = input.value.trim();
    const mine = ++asked;
    if (!q) { hits = []; hide(); return; }
    // What this page holds is shown at once; the server's list of companies follows.
    // Analysts and analyses are found from the start of a word, with or without accents. A short text is first a ticker.
    const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), low = plain(q), starts = (x) => ` ${plain(x)}`.includes(` ${low}`);
    const persons = people().filter((p) => starts(p.name)).slice(0, 4).map((p) => ({ name: p.name, note: t(isReader(p) ? 'reader' : 'colAnalyst'), go: () => go('analyst', { id: p.id }) }));
    const works = sharedAnalyses().map(lineOf).filter((x) => starts(x.c.name) || plain(x.c.ticker) === low || starts(x.p.name)).slice(0, 5).map((x) => ({ name: t('searchAnalysis', { stock: x.c.name, name: x.p.name }), note: x.value == null ? '' : money(x.value), go: () => openValuation(x.v) }));
    const here = state.order.map((id) => state.companies[id]).filter((c) => plain(c.name).includes(low) || plain(c.ticker).startsWith(low)).map((c) => ({ name: c.name, ticker: c.ticker, cik: c.cik }));
    const list = (companies) => {
      const kept = hits[at], first = companies.slice(0, 6);
      hits = q.length > 2 ? [...persons, ...first, ...works] : [...first, ...works, ...persons];
      at = Math.max(0, hits.findIndex((x) => kept && x.name === kept.name && x.ticker === kept.ticker));
      if (!hits.length) return false;
      show(...hits.map((x, i) => el('button', { type: 'button', role: 'option', id: `hit-${i}`, tabindex: '-1', onmousedown: (e) => e.preventDefault(), onclick: () => pick(x) }, x.name, el('span', { class: 'tk' }, x.note ?? x.ticker))));
      mark();
      return true;
    };
    if (!list(here)) hide();
    let res, body;
    try { res = await fetch(`${API}/api/search?q=${encodeURIComponent(q)}`); body = await res.json(); } catch { /* shown below */ }
    if (mine !== asked) return;
    // Where no server answers (the public site for now), the search covers what is already on the page.
    const found = res?.ok && Array.isArray(body);
    if (!list(found ? body : here)) message(found ? t('searchNothing', { q }) : t('searchSampleOnly', { names: state.order.map((id) => state.companies[id].name).join(', ') }));
  }
  input.addEventListener('input', () => { clearTimeout(timer); hits = []; at = 0; timer = setTimeout(look, 160); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { asked++; hide(); }
    if (e.key === 'Enter' && hits[at]) pick(hits[at]);
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; mark(); }
  });
  input.addEventListener('blur', hide);
  input.addEventListener('focus', () => { if (hits.length) { show(...listBox.childNodes); mark(); } });
  return el('div', { class: 'search' }, input, listBox);
}

// ---------- The company's reported figures ----------
function financialsCard(c) {
  const last = c.quarters.at(-1), cell = (x) => el('td', { class: 'num' }, x ?? '');
  const table = (heads, rows) => el('div', { class: 'calc-wrap' }, el('table', { class: 'calc fin' },
    el('thead', {}, el('tr', {}, el('th', {}, t('finMillions')), heads.map((h) => el('th', { class: 'num' }, h)))),
    el('tbody', {}, rows.filter(Boolean).map(([k, xs]) => el('tr', {}, el('td', {}, k), xs.map(cell))))));
  const growth = (xs, lag) => xs.map((x, i) => (i >= lag ? pctSigned(x.revenue / xs[i - lag].revenue - 1) : ''));
  const q = c.quarters, y = c.years;
  const late = (Date.now() - Date.parse(last.end)) / 86400000 > 150;
  return el('div', { class: 'card', id: 'financials-card' },
    el('h2', {}, t('finTitle', { name: c.name })),
    el('p', { class: 'small muted' }, t('finNote', { q: qName(last.end), date: shortDate(last.end) }), late ? ` ${t('finLate')}` : ''),
    el('h3', {}, t('finQuarters')),
    table(q.map((x) => qName(x.end)), [[t('chartSales'), q.map((x) => mill(x.revenue))], [t('finGrowth'), growth(q, 4)], [t('chartProfit'), q.map((x) => mill(x.netIncome))], [t('finMargin'), q.map((x) => pct(x.netIncome / x.revenue))],
      ...(hasCash(c) ? [q.some((x) => x.cfo != null) ? [t('finCfo'), q.map((x) => (x.cfo == null ? '' : mill(x.cfo)))] : null, q.some((x) => x.capex != null) ? [t('finCapex'), q.map((x) => (x.capex == null ? '' : mill(-x.capex)))] : null, q.some((x) => x.stockPay != null) ? [t('finStockPay'), q.map((x) => (x.stockPay == null ? '' : mill(-x.stockPay)))] : null, q.some((x) => x.kept != null) ? [t('finKept'), q.map((x) => (x.kept == null ? '' : mill(-x.kept)))] : null, q.some((x) => x.preferred > 0) ? [t('finPreferred'), q.map((x) => (x.preferred ? mill(-x.preferred) : ''))] : null,
        [t('finCash'), q.map((x) => (x.fcf == null ? '' : mill(x.fcf)))], [t('finCashMargin'), q.map((x) => (x.fcf == null ? '' : signedPct(x.fcf / x.revenue)))]] : [])]),
    el('h3', { style: 'margin-top:14px' }, t('finYears')),
    table(y.map((x) => shortDate(x.fiscalYearEnd)), [[t('chartSales'), y.map((x) => mill(x.revenue))], [t('finGrowth'), growth(y, 1)], y.some((x) => x.operatingIncome != null) ? [t('finOperating'), y.map((x) => (x.operatingIncome == null ? '' : mill(x.operatingIncome)))] : null, [t('chartProfit'), y.map((x) => mill(x.netIncome))], [t('finMargin'), y.map((x) => pct(x.netIncome / x.revenue))]]),
    el('p', { class: 'small muted', style: 'margin-top:8px' }, t('finShares', { n: t('billions', { v: (c.latest.shares / 1e9).toFixed(2) }), source: c.latest.sharesSource, date: shortDate(c.latest.sharesAsOf) })));
}

// ---------- The analysts reviewing this company in public ----------
/** Each analyst's latest published valuation of a company, newest first; yours too. */
function reviewsOf(id) {
  const seen = new Set();
  return allValuations().filter((v) => v.company === id && !seen.has(v.analyst) && seen.add(v.analyst));
}
// The day's change goes with a share's market price wherever it is shown (founder, 2026-12-22). With the person's
// key it is the fetched price against the previous close; without a fetched price there is none (decision 093).
const changeOf = (c) => (c.livePrice ? dayChange(state.quotes.bySymbol[c.ticker]) : null);
function changeTag(c) {
  const ch = c.marketPrice ? changeOf(c) : null;
  return ch == null ? null : el('span', { class: `chg num ${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}`, 'data-change': c.id }, pctSigned(ch, 2));
}
const priceWords = (c) => { const ch = changeOf(c); return ch == null ? money(c.marketPrice) : t('priceToday', { price: money(c.marketPrice), pct: pctSigned(ch, 2) }); };
const gapNote = (v, c) => (c.marketPrice ? `, ${t('gapVs', { gap: pctSigned(gap(v, c.marketPrice), 0), price: priceWords(c) })}` : '');

// The small value bar shows only once the results card has scrolled out of view.
let valueObserver;
function watchValueCard() {
  valueObserver?.disconnect();
  valueObserver = new IntersectionObserver((entries) => { const mv = $('#mini-value'); if (mv) mv.hidden = entries.at(-1).isIntersecting; }, { rootMargin: '-60px 0px 0px 0px' });
  valueObserver.observe($('#value-card'));
}
function figure(k, v) { return el('div', { class: 'figure' }, el('div', { class: 'k' }, k), el('div', { class: 'v num' }, v)); }

// Sales and net profit by quarter: the 12 reported, then the active scenario's forecast to 30 years.
// Quarters after the last period's end follow its levels (they continue forever), drawn lighter.
function forecastQuarters(c, s, H) {
  const sales = [], out = [];
  const recent = c.quarters.slice(-4).map((x) => x.revenue);
  for (let q = 0; q < MAX_QUARTERS; q++) {
    const k = Math.min(q, H - 1);
    const g = s.path.growth[k], mg = s.path.margin[k];
    const v = (q < 4 ? recent[q] : sales[q - 4]) * (1 + g);
    sales.push(v);
    out.push({ name: forecastQ(c, q), sales: v, profit: v * mg, growth: g, margin: mg, after: q >= H, q });
  }
  return out;
}
function niceStep(x) {
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= x) ?? 10 * p;
}
const reported = (c) => c.quarters.map((x, i) => ({ name: qName(x.end), sales: x.revenue, profit: flowOf(c, x), growth: i >= 4 ? x.revenue / c.quarters[i - 4].revenue - 1 : null, margin: flowOf(c, x) == null ? null : flowOf(c, x) / x.revenue, past: true }));
// The share of the width each stretch of time gets in the 'near' view: reported, years 1 to 3, 4 to 10, 11 to 20, 21 to 30, long term.
const NEAR = [[12, 0.45], [28, 0.21], [40, 0.1], [40, 0.0505], [4, 0.0695]], NEAR_SMALL = [[12, 0.54], [28, 0.18], [40, 0.09], [40, 0.05], [4, 0.08]];
/** What the graphs share, so that one quarter sits at the same place in all of them. x: left edge of a column; w: its width; find: the column under a pixel, with its fraction. */
function frameOf(box, P) {
  // On a narrow screen the controls keep a width a finger can use, and slide sideways.
  const near = state.view === 'near', seen = Math.max(300, Math.round(box.clientWidth || 340)), W = near && box.classList.contains('strips') ? Math.max(seen, 900) : seen, big = window.innerWidth >= 1100;
  const N = near ? MAX_QUARTERS : state.view * 4, padL = big ? 84 : 46, padR = 4, room = W - padL - padR, zones = W < 600 ? NEAR_SMALL : NEAR;
  const widths = near ? [...Array(P).fill((1 - sum(zones.map((z) => z[1]))) / P), ...zones.flatMap(([n, part]) => Array(n).fill(part / n))] : Array(P + N).fill(1 / (P + N));
  const left = [padL];
  for (const w of widths) left.push(left.at(-1) + w * room);
  const x = (i) => left[clamp(Math.floor(i), 0, P + N)] + (i % 1 ? (i % 1) * widths[Math.floor(i)] * room : 0), w = (i) => widths[clamp(i, 0, P + N - 1)] * room;
  const find = (px) => { let i = 0; while (i < P + N - 1 && px >= left[i + 1]) i++; return i + (px - left[i]) / w(i); };
  return { W, big, near, padL, padR, P, N, x, w, find };
}
/** The first quarter of the long term when it is a period of its own after year 30, else none: the graphs draw it as one column. */
const longStart = (m) => { const p = m.periods.at(-1); return m.periods.length > 1 && p.start >= 120 && p.length > 1 ? p.start : Infinity; };
/** Today's worth of one dollar received in each forecast quarter, at the scenario's required return. */
function discounts(s, elapsed = 0) {
  const ret = eff(s).ret, out = [];
  let d = Math.pow(1 + ret[0], elapsed);
  for (let q = 0; q < MAX_QUARTERS; q++) { d /= Math.pow(1 + ret[Math.min(q, ret.length - 1)], 0.25); out.push(d); }
  return out;
}
const svgText = (sv, cls, x, y, text, anchor = 'start') => { const e = svg('text', { class: cls, x, y, 'text-anchor': anchor }); e.textContent = text; sv.append(e); return e; };
function renderChart() {
  if (!$('#chart')) return;
  const c = company(), m = model(), s = m.scenarios[m.active];
  drawChartHead(m);
  drawMoney($('#chart'), c, m, s);
  drawStrips($('#strips'), c, m, s);
  drawSplit($('#value-split'), c, m, s);
}
/** Which scenario the graphs show, and whether a move applies to all of them. */
function drawChartHead(m) {
  const box = $('#chart-scen'), key = JSON.stringify([m.scenarios.map((s) => s.name), m.active, m.together]);
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.replaceChildren(
    el('label', {}, t('showScenario'), ' ', el('select', { id: 'chart-pick', onchange: (e) => { m.active = Number(e.target.value); renderScenarios(); renderPeriods(); renderDiscount(); update(); } },
      m.scenarios.map((s, i) => el('option', { value: i, selected: i === m.active }, s.name)))),
    m.scenarios.length > 1 ? el('label', { title: t('togetherHelp') }, el('input', { type: 'checkbox', id: 'together', checked: m.together, onchange: (e) => { m.together = e.target.checked; } }), ' ', t('together')) : '');
}
/** Sales and net profit, quarter by quarter: the amounts themselves, or what they are worth today. */
function drawMoney(box, c, m, s) {
  const H = horizonOf(m.periods), today = state.chartMode === 'today', worth = discounts(s, sinceQuarter(c, m));
  const past = reported(c), P = past.length, F = frameOf(box, P), { W, big, padL, padR, N, x, w } = F;
  const fut = forecastQuarters(c, s, H).slice(0, N).map((d) => ({ ...d, shownSales: today ? d.sales * worth[d.q] : d.sales, shownProfit: today ? d.profit * worth[d.q] : d.profit }));
  const all = [...past.map((d) => ({ ...d, shownSales: d.sales, shownProfit: d.profit })), ...fut];
  // Each quarter is named over its column: on the first row when the column is wide enough, else upright under it.
  const long = P + longStart(m), names = quarterNames(F, all, long), Ht = (big ? clamp(window.innerHeight - 640, 210, 420) : W < 500 ? 160 : 200) + names.tall;
  const row = big ? 24 : 16, padT = (big ? 28 : 20) + names.tall, padB = big ? 28 : 20;
  const finite = all.filter((d) => Number.isFinite(d.shownSales)); // a flow not reported counts as zero for the scale
  // A steady scale while the analyst edits, so the bars visibly move; it changes only when bars would leave the
  // chart or shrink below half of it.
  const rawMax = Math.max(1, ...finite.map((d) => Math.max(d.shownSales, d.shownProfit)));
  const scale = `max-${today ? 'today' : 'amount'}-${N}`;
  if (!m[scale] || (!chartHeld && (rawMax > m[scale] || rawMax < m[scale] / 2))) m[scale] = rawMax * 1.25;
  const yMax = m[scale], yMin = Math.min(0, ...finite.map((d) => Math.min(d.shownSales, d.shownProfit)));
  const plotH = Ht - padT - padB, y = (v) => padT + ((yMax - v) / (yMax - yMin)) * plotH;
  const sv = svg('svg', { class: big ? 'fc-chart big' : 'fc-chart', viewBox: `0 0 ${W} ${Ht}`, width: W, height: Ht, role: 'img', 'aria-label': t(today ? 'chartAriaToday' : 'chartAria', { name: s.name }) });
  drawBands(sv, c, m, F, { top: row - 10, height: padT + plotH - row + 10, labelY: row });
  const tick = niceStep((yMax - yMin) / 4);
  for (let v = Math.ceil(yMin / tick) * tick; v <= yMax + 1e-6; v += tick) {
    sv.append(svg('line', { class: v === 0 ? 'base' : 'grid', x1: padL, x2: W - padR, y1: y(v) + 0.5, y2: y(v) + 0.5 }));
    svgText(sv, 'axis', padL - 5, y(v) + 3, v === 0 ? '0' : bigMoney(v).replace(' ', '\u202f'), 'end');
  }
  names.draw(sv, padT - 8);
  // Bars: sales, with net profit drawn inside.
  const bar = (cls, i, v) => {
    const wide = i === long ? x(P + N) - x(i) : w(i), bw = Math.max(1, wide * 0.74), top = Math.max(padT - 4, y(Math.max(v, 0))), bot = y(Math.min(v, 0));
    return svg('rect', { class: cls, x: x(i) + (wide - bw) / 2, y: top, width: bw, height: Math.max(0.5, bot - top), rx: Math.min(2, bw / 3) });
  };
  all.forEach((one, i) => {
    if (i > long || !Number.isFinite(one.shownSales)) return;
    const d = i === long ? { ...one, ...Object.fromEntries(['shownSales', 'shownProfit', 'sales', 'profit'].map((k) => [k, mean(all.slice(i).map((z) => z[k]))])) } : one;
    const kind = d.past ? 'past' : d.after ? 'after' : 'fc';
    sv.append(bar(`b-sales ${kind}`, i, d.shownSales), bar(`b-profit ${kind}`, i, d.shownProfit));
    const hit = svg('rect', { class: 'hit', x: x(i), y: row - 10, width: i === long ? x(P + N) - x(i) : w(i), height: padT + plotH - row + 10 });
    const where = d.past ? t('chartTipReported') : d.after ? t('chartTipAfter') : t('chartTipForecast');
    withTip(hit, i === long ? t('chartTipLong', { from: periodName(c, m, m.periods.at(-1)), sales: bigMoney(d.sales), profit: bigMoney(d.profit), margin: signedPct(d.margin), growth: pctSigned(d.growth) }) : t('chartTip', { q: d.name, where, sales: bigMoney(d.sales), profit: d.profit == null ? t('notGiven') : bigMoney(d.profit), margin: d.margin == null ? '–' : signedPct(d.margin), growth: d.growth == null ? '' : t('chartTipGrowth', { g: pctSigned(d.growth) }) })
      + (d.past ? '' : t('chartTipToday', { sales: bigMoney(d.sales * worth[d.q]), profit: bigMoney(d.profit * worth[d.q]) })));
    sv.append(hit);
  });
  drawYears(sv, all, F, padT + plotH, Ht - 6, long);
  sv.append(svg('line', { class: 'now', x1: x(P), x2: x(P), y1: row - 10, y2: padT + plotH }));
  box.replaceChildren(sv);
}
/** The quarter over each column, Q1 to Q4, on a row of its own that takes `tall` pixels; its year stands under the graph (decision 107). Upright where the column is thinner than the text. */
function quarterNames({ x, w, big }, all, long = Infinity) {
  const shown = (i) => i < long && w(i) >= 8.4, flat = (i) => w(i) >= (big ? 19 : 16);
  const draw = (sv, foot) => all.forEach((d, i) => {
    if (!shown(i)) return;
    const mid = x(i) + w(i) / 2, text = d.name.slice(0, 2);
    if (flat(i)) { svgText(sv, 'quarter', mid, foot, text, 'middle').style.fontSize = `${big ? 13 : 11}px`; return; }
    const size = clamp(w(i) - 0.4, 8.5, big ? 13 : 11), at = mid + size * 0.35, n = svgText(sv, 'quarter', at, foot + 1, text);
    n.setAttribute('transform', `rotate(-90 ${at} ${foot + 1})`); n.style.fontSize = `${size}px`;
  });
  const room = big ? 22 : 18; // upright takes a little more
  return { tall: all.some((d, i) => shown(i) && !flat(i)) ? room + 7 : all.some((d, i) => shown(i)) ? room : 0, draw };
}
/** The reported part, one band per period, and what continues after the last one. */
function drawBands(sv, c, m, { P, N, x }, { top, height, labelY, pick = false }) {
  const band = (cls, i, n, text) => {
    const wide = x(i + n) - x(i);
    sv.append(svg('rect', { class: `band ${cls}`, x: x(i), y: top, width: wide, height }));
    if (labelY && text && wide >= text.length * 7.2 + 4) svgText(sv, 'band-label', x(i) + 3, labelY, text);
  };
  band('past', 0, P, t('chartReportedShort'));
  m.periods.forEach((p, j) => {
    const n = Math.min(p.length, N - p.start);
    if (n > 0) band(j === m.sel && m.periods.length > 1 && pick ? 'sel' : j % 2 ? 'odd' : 'even', P + p.start, n, p.length === 1 ? '' : periodShort(c, m, p));
  });
  const H = horizonOf(m.periods);
  if (H < N) band('after', P + H, N - H, t('chartContinues'));
}
/** The years under a graph, each centred under its quarters, with a mark where the next one starts. `top`: the foot of the graph; y: the line of the text. */
function drawYears(sv, all, { x, big }, top, y, long = Infinity) {
  const end = Math.min(all.length, long), full = big ? 34 : 25, half = big ? 18 : 13, groups = [];
  for (let i = 0; i < end; i++) { const year = all[i].name.slice(3); if (groups.at(-1)?.year === year) groups.at(-1).to = i + 1; else groups.push({ year, from: i, to: i + 1 }); }
  let free = -1e9;
  for (const g of groups) {
    const wide = x(g.to) - x(g.from), mid = (x(g.from) + x(g.to)) / 2;
    if (wide >= half && g.from) sv.append(svg('line', { class: 'year-mark', x1: x(g.from), x2: x(g.from), y1: top, y2: y + 2 }));
    // Too thin for its name: the last two figures, and thinner still, one year in five.
    const text = wide >= full ? g.year : wide >= half ? `’${g.year.slice(2)}` : Number(g.year) % 5 ? null : g.year, room = (text?.length === 4 ? full : half) / 2;
    if (!text || mid - room < free || mid + room > x(end) + 4) continue;
    free = mid + room;
    svgText(sv, 'axis', mid, y, text, 'middle');
  }
  if (long < all.length) { const mid = (x(long) + x(all.length)) / 2; if (mid - 22 > free) svgText(sv, 'axis', mid, y, t('axisLong'), 'middle'); }
}
/** What the price asks of each variable, the two others as set: the move, and the quarters it covers. */
const IMPLIED_SPAN = { growth: 40, margin: MAX_QUARTERS, ret: MAX_QUARTERS };
/**
 * Growth, net margin and required return under the money, on the same time line. They are also the controls: a level is
 * dragged up or down, the edge of a period left or right. The dashed line is what the market price implies.
 */
function drawStrips(box, c, m, s, { bar = $('#period-bar'), still = false, mine = 'stripMine', implies = true } = {}) {
  const past = reported(c), H = horizonOf(m.periods), e = eff(s), gov = curveOf(s), names = [...past, ...forecastQuarters(c, s, H)];
  m.scales ??= {};
  const axis = frameOf(box, past.length), shown = names.slice(0, axis.P + axis.N), named = quarterNames(axis, shown, axis.P + longStart(m)), row = axis.big ? 16 : 13, head = row + 6 + named.tall, foot = axis.big ? 24 : 18;
  box.replaceChildren(...KEYS.map((k) => {
    const wrap = el('div', { class: 'strip-graph' }), F = frameOf(box, past.length), { W, big, padL, padR, P, N, x, w } = F;
    const at = (q) => e[k][Math.min(q, H - 1)];
    const r = implies && c.marketPrice > 0 ? impliedShift(baseOf(c, m), [{ weight: 1, path: e }], k, c.marketPrice, IMPLIED_SPAN[k]) : null;
    const span = Math.min(N, IMPLIED_SPAN[k]), implied = r?.ok ? (q) => at(q) + (q < span ? r.delta : 0) : null;
    const quarters = Array.from({ length: N }, (_, q) => q);
    const vals = [0, ...quarters.map(at), ...(implied ? quarters.map(implied) : []), ...(k === 'ret' ? gov.slice(0, N) : past.map((d) => d[k]).filter((v) => v != null))].filter(Number.isFinite);
    if (!m.scales[k] || !chartHeld) { const lo = Math.min(...vals), hi = Math.max(...vals, lo + 0.06); m.scales[k] = [lo - (lo < 0 ? 0.08 : 0) * (hi - lo), hi + 0.28 * (hi - lo)]; }
    const [lo, hi] = m.scales[k], Ht = (big ? 112 : 86) + head, padT = head, padB = 6, plotH = Ht - padT - padB; // the graph itself; the years come under it
    const y = (v) => padT + ((hi - clamp(v, lo, hi)) / (hi - lo)) * plotH;
    const sv = svg('svg', { class: `fc-chart strip-svg${big ? ' big' : ''}`, 'data-k': k, 'data-plot': plotH, viewBox: `0 0 ${W} ${Ht + foot}`, width: W, height: Ht + foot, role: 'img', 'aria-label': t('stripAria', { label: t(`inputs.${k}.label`), name: s.name }) });
    drawBands(sv, c, m, F, { top: 0, height: Ht, labelY: row, pick: true });
    named.draw(sv, head - 7);
    drawYears(sv, shown, F, Ht, Ht + foot - 6, P + longStart(m));
    const tick = niceStep((hi - lo) / 3);
    for (let v = Math.ceil(lo / tick) * tick; v <= hi; v += tick) {
      sv.append(svg('line', { class: Math.abs(v) < 1e-9 ? 'base' : 'grid', x1: padL, x2: W - padR, y1: y(v), y2: y(v) }));
      if (y(v) > padT + 3) svgText(sv, 'axis', padL - 5, y(v) + 4, signedPct(Math.abs(v) < 1e-9 ? 0 : v), 'end');
    }
    // One step per quarter.
    const line = (f, a, b) => { let d = ''; for (let q = a; q < b; q++) { const v = f(q); if (v == null || !Number.isFinite(v)) continue; d += `${d ? 'L' : 'M'}${x(P + q)} ${y(v)}L${x(P + q + 1)} ${y(v)}`; } return d; };
    if (k === 'ret') {
      sv.append(svg('path', { class: 'gov', d: `${line((q) => gov[q], 0, N)}L${x(P + N)} ${y(0)}L${x(P)} ${y(0)}Z` }));
      svgText(sv, 'band-label', x(P) + 6, y(0) - 5, t('govRate'));
    } else sv.append(svg('path', { class: 'ln-past', d: line((q) => past[q + P]?.[k], -P, 0) }));
    if (implied) sv.append(svg('path', { class: 'ln-implied', d: line(implied, 0, span) }));
    sv.append(svg('path', { class: 'ln-mine', d: line(at, 0, N) }), svg('line', { class: 'now', x1: x(P), x2: x(P), y1: 0, y2: Ht }));
    // Every quarter is a point of its own, reported and forecast.
    const point = (cls, i, v) => sv.append(svg('circle', { class: cls, cx: x(i) + w(i) / 2, cy: y(v), r: clamp(w(i) * 0.17, 1.2, 3.5) }));
    if (k !== 'ret') past.forEach((d, i) => { if (Number.isFinite(d[k])) point('pt-past', i, d[k]); });
    const long = longStart(m);
    for (const q of quarters) if (q < long) point('pt-mine', P + q, at(q));
    if (still && long < N) sv.append(svg('circle', { class: 'pt-mine', cx: (x(P + long) + x(P + N)) / 2, cy: y(at(long)), r: 3.5 }));
    const hover = svg('rect', { class: 'grab', x: x(P), y: 0, width: x(P + N) - x(P), height: Ht });
    hover.addEventListener('pointerleave', hideTip);
    hover.addEventListener('pointermove', (ev) => {
      const q = clamp(Math.floor(F.find(ev.clientX - sv.getBoundingClientRect().left)) - P, 0, N - 1);
      showTip(ev, t('stripTip', { q: q >= long ? periodName(c, m, m.periods.at(-1)) : names[P + q].name, label: t(`inputs.${k}.label`), v: signedPct(at(q)) }) + (implied && q < span ? t('stripTipImplied', { v: signedPct(implied(q)) }) : '') + (k === 'ret' ? t('stripTipGov', { v: pct(gov[q]) }) : ''));
    });
    sv.append(hover);
    // The reported quarters say their name and figure too, with their point made larger. A required return has no past.
    if (k !== 'ret' && P) {
      const seen = svg('circle', { class: 'pt-seen', r: 5, visibility: 'hidden' }), before = svg('rect', { class: 'look', 'data-past': k, x: x(0), y: 0, width: x(P) - x(0), height: Ht });
      const tell = (ev) => {
        const i = clamp(Math.floor(F.find(ev.clientX - sv.getBoundingClientRect().left)), 0, P - 1), v = past[i][k], has = Number.isFinite(v);
        showTip(ev, t(k === 'growth' && has ? 'stripTipPastGrowth' : 'stripTipPast', { q: past[i].name, label: t(`inputs.${k}.label`), v: has ? signedPct(v) : t('notGiven') }));
        seen.setAttribute('visibility', has ? 'visible' : 'hidden');
        if (has) { seen.setAttribute('cx', x(i) + w(i) / 2); seen.setAttribute('cy', y(v)); }
      };
      before.addEventListener('pointermove', tell); before.addEventListener('pointerdown', tell);
      before.addEventListener('pointerleave', () => { hideTip(); seen.setAttribute('visibility', 'hidden'); });
      sv.append(seen, before);
    }
    m.periods.forEach((p, j) => {
      if (p.start >= N) return;
      const n = Math.min(p.length, N - p.start), from = x(P + p.start), wide = x(P + p.start + n) - from, mid = from + wide / 2;
      if (j < m.periods.length - 1 && p.start + p.length < N) {
        // Between single quarters there is no room for an edge to hold: the mouse draws across them instead.
        const ex = x(P + p.start + p.length), room = p.length + m.periods[j + 1].length > 2;
        sv.append(svg('line', { class: 'edge-line', x1: ex, x2: ex, y1: 0, y2: Ht }));
        if (room && !still) sv.append(svg('rect', { class: 'edge-grip', x: ex - 3, y: padT + plotH / 2 - 11, width: 6, height: 22, rx: 3 }), svg('rect', { class: 'edge', 'data-edge': j, x: ex - 7, y: 0, width: 14, height: Ht }));
      }
      const v = mean(quarters.slice(p.start, p.start + n).map(at)), cy = y(at(p.start + Math.floor(n / 2)));
      if (wide >= 16 && !still) sv.append(svg('circle', { class: 'knob', cx: mid, cy, r: 7 }));
      if (!still) sv.append(svg('circle', { class: 'knob-hit', 'data-period': j, cx: mid, cy, r: clamp(wide / 2 - 8, 4, 20) }));
      if (wide > 60 || (big && wide > signedPct(v).length * 7.4 + 1)) svgText(sv, wide > 60 ? 'knob-label' : 'knob-label close', wide > 110 && !still ? mid + 13 : mid, cy < padT + 18 ? cy + 22 : cy - 11, signedPct(v), wide > 110 && !still ? 'start' : 'middle');
    });
    wrap.append(el('div', { class: 'strip-head' }, el('strong', {}, t(`inputs.${k}.label`)),
      el('span', {}, el('i', { class: 'key mine' }), t(mine, { v: signedPct(first10(e[k])) })),
      implies && c.marketPrice > 0 ? el('span', {}, el('i', { class: 'key implied' }), implied ? t('stripImplied', { v: signedPct(first10(e[k]) + r.delta) }) : t('stripNoImplied')) : null), sv);
    return wrap;
  }));
  drawPeriodBar(c, m, bar, box, still);
}
// While the mouse moves, the page is drawn at most once per frame.
let drawAsked = false;
function drawSoon() {
  if (drawAsked) return;
  drawAsked = true;
  requestAnimationFrame(() => { drawAsked = false; update(); });
}
/** Drag in the graphs: a level up or down, the edge of a period left or right. The value follows at once. */
function playable(box) {
  let drag = null;
  box.addEventListener('pointerdown', (ev) => {
    const sv = ev.target.closest('svg[data-k]');
    if (!sv || ev.button > 0) return;
    const m = model(), s = m.scenarios[m.active], k = sv.dataset.k, F = frameOf(box, company().quarters.length), px = ev.clientX - sv.getBoundingClientRect().left;
    const edge = ev.target.dataset.edge, q = Math.floor(F.find(px)) - F.P;
    // With a finger only the round knobs and the edges take hold, so the page still scrolls.
    if (ev.pointerType === 'touch' && edge == null && ev.target.dataset.period == null) return;
    if (edge == null && ev.target.dataset.period == null && (q < 0 || q >= horizonOf(m.periods))) return;
    const i = edge != null ? Number(edge) : ev.target.dataset.period != null ? Number(ev.target.dataset.period) : m.periods.findIndex((p) => q >= p.start && q < p.start + p.length);
    const [lo, hi] = m.scales[k];
    if (edge == null && m.sel !== i) { m.sel = i; renderPeriods(); }
    drag = { m, s, k, i, sv0: sv.getBoundingClientRect().left, q: m.periods[i].start, edge: edge != null, x0: ev.clientX, y0: ev.clientY, F, perPx: (hi - lo) / Number(sv.dataset.plot), from: edge != null ? m.periods[i].length : s.path[k][m.periods[i].start], both: edge != null ? m.periods[i].length + m.periods[i + 1].length : 0 };
    chartHeld = true;
    try { box.setPointerCapture(ev.pointerId); } catch { /* the pointer is already gone */ }
    box.classList.add(drag.edge ? 'drag-x' : 'drag-y');
    hideTip();
    ev.preventDefault();
  });
  box.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const { m, s, k, i } = drag;
    if (drag.edge) {
      // Where a quarter is only a few pixels wide, the edge stops at whole years.
      const F = drag.F, start = m.periods[i].start, at = F.find(F.x(F.P + start + drag.from) + ev.clientX - drag.x0) - F.P, unit = F.w(F.P + Math.floor(clamp(at, 0, F.N - 1))) < 5 ? 4 : 1;
      const length = clamp(Math.round(at / unit) * unit - start, 1, drag.both - 1);
      if (length !== m.periods[i].length) { applyEdit(m, { op: 'resize', i, length }); update(); }
      showTip(ev, t('edgeTip', { n: i + 1, q: forecastQ(company(), m.periods[i].start + length - 1), y: String((m.periods[i].start + length) / 4) }));
      return;
    }
    const level = (p) => round(limitLevel(m, s, p, k, drag.from + (drag.y0 - ev.clientY) * drag.perPx), 0.001);
    let p = m.periods[i];
    if (p.length === 1) {
      // Over single quarters the mouse draws: each quarter passed takes the level of the hand, evenly in between.
      const q = clamp(Math.floor(drag.F.find(ev.clientX - drag.sv0)) - drag.F.P, 0, drag.F.N - 1), to = m.periods.find((x) => q >= x.start && q < x.start + x.length);
      if (q !== drag.q && to?.length === 1) {
        const a = s.path[k][drag.q], b = level(to), n = Math.abs(q - drag.q), dir = Math.sign(q - drag.q);
        for (let j = 1; j <= n; j++) { const x = m.periods.find((z) => z.start === drag.q + dir * j); if (x?.length === 1) putLevel(m, s, x, k, round(a + ((b - a) * j) / n, 0.001)); }
        drag.q = q; m.sel = m.periods.indexOf(to);
      }
      p = m.periods.find((x) => x.start === drag.q);
    }
    const v = level(p);
    putLevel(m, s, p, k, v);
    drawSoon();
    showTip(ev, t('dragTip', { label: labelOf(s, k), v: signedPct(v), value: $('#score-value')?.textContent ?? '' }));
  });
  const drop = () => {
    if (!drag) return;
    const moved = drag.edge;
    drag = null;
    box.classList.remove('drag-x', 'drag-y');
    hideTip();
    chartHeld = false;
    renderPeriods();
    update();
  };
  // A double click cuts the period between two quarters, where the mouse is.
  box.addEventListener('dblclick', (ev) => {
    const sv = ev.target.closest('svg[data-k]');
    if (!sv) return;
    const m = model(), F = frameOf(box, company().quarters.length), q = Math.round(F.find(ev.clientX - sv.getBoundingClientRect().left)) - F.P;
    if (q <= 0 || q >= horizonOf(m.periods)) return;
    changePeriods(m, { op: 'cuts', at: [q] }, q);
  });
  box.addEventListener('pointerup', drop);
  box.addEventListener('pointercancel', drop);
}
/** Keeps a dragged level where a value exists: the last period continues forever, so there the return stays 3 points above growth, in every scenario that moves. The boxes go further. */
function limitLevel(m, s, p, k, v) {
  const lim = { growth: [-0.5, 1], margin: [-0.9, 0.9], ret: s.retMode === 'spread' ? [0, 0.4] : [0.01, 0.6] }[k];
  let [lo, hi] = lim;
  if (p === m.periods.at(-1) && k !== 'margin') {
    const moving = m.together ? m.scenarios : [s], room = Math.max(0, Math.min(...moving.map((x) => eff(x).ret.at(-1) - x.path.growth.at(-1))) - 0.03), now = s.path[k][p.start];
    if (k === 'growth') hi = Math.min(hi, now + room); else lo = Math.max(lo, now - room);
  }
  return clamp(v, lo, Math.max(lo, hi));
}
/** Where the value of a share comes from: today's worth of each period's profit, then of everything after. */
function drawSplit(box, c, m, s) {
  const r = valueScenario(baseOf(c, m), eff(s));
  if (!r.ok) { box.replaceChildren(); return; }
  // The last period continues forever, so it is one part with what follows it. Many short periods are put together.
  const H = horizonOf(m.periods), last = m.periods.at(-1), single = m.periods.length === 1, H0 = single ? H : last.start;
  const ends = [12, 20, 40, 80].filter((q) => q < H0), short = { periods: [...m.periods, null] };
  const blocks = single || m.periods.length <= 8 ? (single ? m.periods : m.periods.slice(0, -1)) : [...ends, H0].map((e, i) => ({ start: i ? ends[i - 1] : 0, length: e - (i ? ends[i - 1] : 0) }));
  const worth = (a, b) => sum(r.quarters.slice(a, b).map((x) => x.pv)) / r.shares;
  const parts = blocks.map((p, j) => ({ label: periodName(c, short, p), v: worth(p.start, p.start + p.length), mix: 40 + (60 * j) / Math.max(1, blocks.length - 1) }));
  parts.push({ label: single ? t('splitAfter', { a: String(H / 4) }) : periodName(c, m, last), v: worth(H0, H) + r.terminal.pv / r.shares, after: true });
  if (r.cash) parts.push({ label: t('cashAtHand'), v: r.cash / r.shares, cash: true });
  for (const x of m.other) if (x.n) parts.push({ label: otherName(x), v: x.n / r.shares, other: true });
  // An amount taken off has no place in the bar: the bar then shows what is added, without parts in percent.
  const whole = r.perShare, ok = parts.every((p) => p.v >= 0) && whole > 0, bars = parts.filter((p) => !p.other || p.v > 0), drawn = whole > 0 && bars.every((p) => p.v >= 0), all = sum(bars.map((p) => p.v));
  const look = (p) => (p.after ? '' : p.cash ? 'background:#A8792B' : p.other ? `background:${p.v < 0 ? '#9C3B2E' : '#3F7F73'}` : `background:color-mix(in srgb, var(--indigo) ${Math.round(p.mix)}%, #fff)`);
  box.replaceChildren(
    el('div', { class: 'split-head' }, el('strong', {}, t('splitTitle', { name: s.name, v: money(Math.max(0, whole)) })), ' ', el('span', { class: 'small muted' }, `${t(r.other ? 'splitNoteOther' : r.cash ? 'splitNoteCash' : 'splitNote')}${whole < 0 ? ` ${t('splitFloor', { v: money(whole) })}` : ''}`)),
    drawn ? el('div', { class: 'split-bar', 'aria-hidden': 'true' }, bars.map((p) => withTip(el('span', { class: p.after ? 'after' : null, style: `flex:${p.v / all} 0 0;${look(p)}` }), `${p.label}: ${money(p.v)}${ok ? `, ${pct(p.v / whole, 0)}` : ''}`))) : '',
    el('div', { class: 'split-list small num' }, parts.map((p) => el('span', {}, el('i', { class: p.after ? 'after' : null, style: look(p) }), `${p.label}: `, el('strong', {}, p.other ? signedMoney(p.v) : money(p.v)), ok ? ` (${pct(p.v / whole, 0)})` : ''))));
}
/** The score: the value of a share, where it stands against the price, and what the last move did to it. */
function drawScore(c, m, res) {
  const box = $('#score');
  if (!box) return;
  const v = res.ok ? res.perShare : null, price = c.marketPrice > 0 ? c.marketPrice : null, range = rangeOfValues(res, m.scenarios);
  const spot = (x) => `${clamp(x / price / 2, 0, 1) * 100}%`;
  const mv = m.move;
  box.replaceChildren(
    el('div', { class: 'score-main' },
      el('div', { class: 'small muted' }, t('scoreLabel')),
      el('div', { class: 'score-value num', id: 'score-value' }, v == null ? t('noValue') : money(v)),
      el('div', { class: 'small num' }, v != null && price ? gapTextOf(gap(v, price)) : '')),
    el('div', { class: 'score-mid' },
      price && v != null ? el('div', { class: 'gauge', role: 'img', 'aria-label': t('gaugeAria', { v: money(v), p: money(price) }) },
        range ? el('span', { class: 'g-range', style: `left:${spot(range.lo)};right:calc(100% - ${spot(range.hi)})` }) : null,
        el('span', { class: 'g-price' }), el('span', { class: 'g-price-label small num' }, t('gaugePrice', { p: money(price) })), el('span', { class: 'g-dot', style: `left:${spot(v)}` })) : null),
    el('div', { class: 'score-move', id: 'score-move' },
      el('span', { class: 'small muted' }, t('lastMove')),
      el('strong', { class: `num chg ${mv > 0.004 ? 'up' : mv < -0.004 ? 'down' : ''}` }, mv == null || Math.abs(mv) < 0.005 ? '–' : signedMoney(mv))),
    el('div', { class: 'row score-actions' },
      el('button', { class: 'btn small ghost', id: 'undo', disabled: !(m.past?.stack.length || m.past?.key !== planKey(m)), onclick: () => undo(c, m) }, t('undo')),
      el('button', { class: 'btn small ghost', id: 'start-again', disabled: m.start?.key === planKey(m), onclick: () => startAgain(c, m) }, t('startAgain'))));
}
// Every move is remembered once it is finished: it can be undone, and the draft is kept in this browser.
let moveTimer;
function noteMove(c, m, res) {
  const key = planKey(m), value = res.ok ? res.perShare : null;
  m.past ??= { key, value, stack: [] };
  if (key === m.past.key) return;
  m.move = value != null && m.past.value != null ? value - m.past.value : null;
  const settle = () => {
    if (chartHeld) { moveTimer = setTimeout(settle, 400); return; }
    const now = planKey(m);
    if (now === m.past.key) return;
    m.past.stack.push(m.past.key);
    if (m.past.stack.length > 60) m.past.stack.shift();
    const r = weightedOf(c, m);
    m.past.key = now; m.past.value = r.ok ? r.perShare : null;
    keepDraft(c, m);
  };
  clearTimeout(moveTimer);
  moveTimer = setTimeout(settle, 600);
}
function keepDraft(c, m) {
  const drafts = store.get('drafts', {}), key = planKey(m);
  if (m.start?.key === key) delete drafts[c.id]; else drafts[c.id] = { at: new Date().toISOString(), plan: key, from: m.from };
  store.set('drafts', drafts);
}
/** The model of a stock when the page opens: the draft left there, or a fresh start. */
function openModel(c) {
  const d = store.get('drafts', {})[c.id];
  if (d) try { const [lengths, scenarios, shares, cash, other] = JSON.parse(d.plan); return Object.assign(newModel(c, { lengths, scenarios, shares, cash, other }), { from: d.from }); } catch { /* a draft of an older version */ }
  return newModel(c);
}
function redrawAll() { renderShares(company(), model()); renderCash(company(), model()); renderOther(model()); renderScenarios(); renderPeriods(); renderDiscount(); renderImpliedControls(); update(); }
function undo(c, m) {
  clearTimeout(moveTimer);
  const key = planKey(m) !== m.past.key ? m.past.key : m.past.stack.pop();
  if (!key) return;
  const before = weightedOf(c, m), [lengths, scenarios, shares, cash, other] = JSON.parse(key);
  m.periods = periodsFromLengths(lengths); m.lengths = lengths; m.scenarios = scenarios; m.shares = shares; m.cash = cash ?? { basis: 'none', n: 0 }; m.other = other ?? [];
  m.active = Math.min(m.active, scenarios.length - 1); m.implied.from = Math.min(m.implied.from, scenarios.length - 1);
  const after = weightedOf(c, m);
  m.past.key = key; m.past.value = after.ok ? after.perShare : null;
  m.move = after.ok && before.ok ? after.perShare - before.perShare : null;
  keepDraft(c, m);
  redrawAll();
}
function startAgain(c, m) {
  clearTimeout(moveTimer);
  const fresh = newModel(c), before = weightedOf(c, m), after = weightedOf(c, fresh);
  fresh.past = { key: planKey(fresh), value: after.ok ? after.perShare : null, stack: [...(m.past?.stack ?? []), planKey(m)] };
  fresh.move = after.ok && before.ok ? after.perShare - before.perShare : null;
  fresh.together = m.together;
  state.models[c.id] = fresh;
  keepDraft(c, fresh);
  redrawAll();
}
// The number of shares the value is divided by: those in circulation, the diluted number (with the shares promised to
// staff and lenders), or the analyst's own.
const sharesOf = (c, h) => { const s = h?.shares; return s?.basis === 'own' && s.n > 0 ? s.n : s?.basis === 'diluted' && c.latest.sharesDiluted > 0 ? c.latest.sharesDiluted : c.latest.shares; };
const inBn = (n) => t('billions', { v: (n / 1e9).toFixed(n < 1e9 ? 3 : 2) });
const sharesWords = (c, h) => t(`shareWords.${h?.shares?.basis ?? 'circulating'}`, { n: inBn(sharesOf(c, h)) });
function renderShares(c, m) {
  const basis = m.shares.basis, has = c.latest.sharesDiluted > 0;
  const own = el('input', { type: 'number', id: 'own-shares', class: 'cell num', min: 0.001, step: 1, inputmode: 'decimal', value: +(sharesOf(c, m) / 1e6).toFixed(1), 'aria-label': t('ownShares'),
    oninput: (e) => { const n = parseFloat(e.target.value) * 1e6; if (n > 0) { m.shares = { basis: 'own', n }; update(); } } });
  $('#share-basis').replaceChildren(
    el('label', { for: 'share-pick' }, t('shareBasis')), ' ',
    el('select', { id: 'share-pick', onchange: (e) => { m.shares = e.target.value === 'own' ? { basis: 'own', n: sharesOf(c, m) } : { basis: e.target.value }; renderShares(c, m); update(); } },
      el('option', { value: 'circulating', selected: basis === 'circulating' }, t('sharePick.circulating', { n: inBn(c.latest.shares) })),
      el('option', { value: 'diluted', selected: basis === 'diluted', disabled: !has }, has ? t('sharePick.diluted', { n: inBn(c.latest.sharesDiluted) }) : t('shareNoDiluted')),
      el('option', { value: 'own', selected: basis === 'own' }, t('sharePick.own'))),
    ...basis === 'own' ? [' ', own, el('span', { class: 'small muted' }, ` ${t('ownSharesUnit')}`)] : []);
}
// Cash at hand (decision 108): what the filings say, nothing, or the analyst's own amount. The amount is kept with the analysis.
function cashOf(c) {
  const L = c.latest, code = String(codeOf(c) ?? ''), since = c.quarters.filter((q) => q.end > L.fiscalYearEnd).map((q) => (q.cfo != null && q.capex != null ? q.cfo - q.capex : q.fcf ?? 0)); // pay given in shares uses no cash
  return spareCash({ cash: L.cash, debt: L.debt, used: sum(since), tax: L.effectiveTaxRate, rate: mean(state.rf.slice(0, 40)), finance: /^6[0-4]/.test(code) || c.quarters.some((q) => q.kept != null) });
}
/** What the filings say of the cash, in words. */
function cashWords(c) {
  const L = c.latest, x = cashOf(c), vars = { cash: bigMoney(L.cash ?? 0), debt: bigMoney(L.debt ?? 0), date: shortDate(L.fiscalYearEnd), net: bigMoney(x.net ?? 0), used: bigMoney(-x.used), interest: bigMoney(x.interest), n: bigMoney(x.n) };
  if (x.why === 'debt') return t(x.net > 0 ? 'cashNoneUsed' : 'cashNoneDebt', vars);
  if (x.why) return t(x.why === 'finance' ? 'cashNoneFinance' : 'cashNoneUnknown');
  return [t(L.debt > 0 ? 'cashFrom' : 'cashFromNoDebt', vars), x.used < 0 ? t('cashUsed', vars) : '', t('cashInterest', vars)].filter(Boolean).join(' ');
}
function renderCash(c, m) {
  const box = $('#cash-basis');
  if (!box) return;
  const basis = m.cash.basis, x = cashOf(c), shares = () => sharesOf(c, m), set = (cash) => { m.cash = cash; };
  const own = el('input', { type: 'number', id: 'own-cash', class: 'cell num', min: 0, step: 1, inputmode: 'decimal', value: +(m.cash.n / 1e6).toFixed(1), 'aria-label': t('ownCash'),
    oninput: (e) => { const n = parseFloat(e.target.value) * 1e6; if (n >= 0 && n <= 1e13) { set({ basis: 'own', n }); update(); } } });
  box.replaceChildren(
    el('label', { for: 'cash-pick' }, t('cashBasis')), ' ',
    el('select', { id: 'cash-pick', onchange: (e) => { const to = e.target.value; set({ basis: to, n: to === 'filings' ? x.n : to === 'none' ? 0 : m.cash.n || x.n }); renderCash(c, m); update(); } },
      el('option', { value: 'filings', selected: basis === 'filings', disabled: !x.n && basis !== 'filings' }, x.n ? t('cashPick.filings', { v: money(x.n / shares()) }) : t('cashPick.nothing')),
      el('option', { value: 'none', selected: basis === 'none' }, t('cashPick.none')),
      el('option', { value: 'own', selected: basis === 'own' }, t('cashPick.own'))),
    ...basis === 'own' ? [' ', own, el('span', { class: 'small muted' }, ` ${t('ownCashUnit')}`)] : [],
    el('div', { class: 'small muted', id: 'cash-words' }, cashWords(c)));
}
// Other amounts (decision 109): what belongs to the shareholders, or is owed, and is in no future cash flow. Each one has a name, and adds or takes off.
const MOST_OTHER = 8;
const otherName = (x) => x.name.trim() || t('otherUnnamed');
function renderOther(m, focus = null) {
  const box = $('#other-basis');
  if (!box) return;
  const known = t('otherKnown');
  box.replaceChildren(
    el('div', {}, el('strong', {}, t('otherTitle')), ' ', el('span', { class: 'muted' }, t('otherNote'))),
    el('datalist', { id: 'other-known' }, known.map((k) => el('option', { value: k.name }))),
    ...m.other.map((x, i) => {
      // The sign is chosen on its own, so nobody has to type a minus.
      const sign = el('select', { 'aria-label': t('otherSign'), 'data-other': 'sign', onchange: () => { x.off = sign.value === 'off'; x.n = Math.abs(x.n) * (x.off ? -1 : 1); update(); } },
        el('option', { value: 'add', selected: !x.off }, t('otherAdds')), el('option', { value: 'off', selected: !!x.off }, t('otherTakes')));
      return el('div', { class: 'other-row' },
        el('input', { type: 'text', class: 'cell other-name', list: 'other-known', maxlength: 60, value: x.name, placeholder: t('otherNamePlaceholder'), 'aria-label': t('otherNameLabel'), 'data-other': 'name',
          oninput: (e) => { x.name = e.target.value; const k = known.find((z) => z.name === x.name); if (k) { x.off = k.off; sign.value = k.off ? 'off' : 'add'; x.n = Math.abs(x.n) * (k.off ? -1 : 1); } update(); } }),
        sign,
        el('input', { type: 'number', class: 'cell num', min: 0, step: 1, inputmode: 'decimal', value: x.n ? +(Math.abs(x.n) / 1e6).toFixed(1) : '', 'aria-label': t('otherAmount'), 'data-other': 'n',
          oninput: (e) => { const n = Math.abs(parseFloat(e.target.value) || 0) * 1e6; if (n <= 1e13) { x.n = n ? n * (x.off ? -1 : 1) : 0; update(); } } }),
        el('span', { class: 'muted' }, t('ownCashUnit')),
        el('button', { class: 'btn small ghost', 'aria-label': `${t('otherRemove')}: ${otherName(x)}`, title: t('otherRemove'), onclick: () => { m.other.splice(i, 1); renderOther(m, 'add'); update(); } }, '×'));
    }),
    m.other.length < MOST_OTHER ? el('button', { class: 'btn small ghost', id: 'other-add', onclick: () => { m.other.push({ name: '', n: 0, off: false }); renderOther(m, 'name'); update(); } }, t('otherAdd')) : '');
  if (focus === 'name') [...box.querySelectorAll('.other-name')].at(-1)?.focus(); else if (focus === 'add') $('#other-add')?.focus();
}
/** The other amounts that count, as an analysis keeps them. */
const otherKept = (m) => m.other.filter((x) => x.n).map((x) => ({ name: x.name.trim(), n: x.n, off: x.n < 0 }));
// While a slider is held the scale stays put (bars may run off the top); it adjusts when the slider is let go.
let chartHeld = false;
document.addEventListener('pointerdown', (e) => { if (e.target.matches?.('#screen-value input[type=range]')) chartHeld = true; });
document.addEventListener('pointerup', () => { if (chartHeld) { chartHeld = false; if (state.screen === 'value') update(); } });
let chartTimer;
window.addEventListener('resize', () => { clearTimeout(chartTimer); chartTimer = setTimeout(() => { if (state.screen === 'value') { renderChart(); drawCurve(); } else redrawPage?.(); }, 120); });

// Scenarios: tabs, the active one's name and weight, and "move every period" sliders.
function renderScenarios() {
  const m = model();
  const card = $('#scenarios-card');
  const s = m.scenarios[m.active];
  const tabs = el('div', { class: 'tabs scen-tabs', role: 'tablist' },
    m.scenarios.map((x, i) => el('button', {
      role: 'tab', 'aria-selected': String(i === m.active), 'data-scen': i,
      onclick: () => { m.active = i; renderScenarios(); renderPeriods(); renderDiscount(); update(); },
    }, el('span', { class: 'scen-name' }, x.name), el('span', { class: 'scen-w num' }, `${x.weight}%`))),
    el('button', { class: 'scen-add', 'aria-label': t('addScenario'), title: t('addScenario'), onclick: () => {
      const copy = { name: t('copyOf', { name: s.name }), weight: 0, retMode: s.retMode, rf: s.rf, rfDate: s.rfDate, path: clonePath(s.path) };
      m.scenarios.push(copy); m.active = m.scenarios.length - 1;
      renderScenarios(); renderPeriods(); renderDiscount(); renderImpliedControls(); update();
    } }, '+'));
  const weight = el('input', { type: 'range', id: 'scen-weight', min: 0, max: 100, step: 5, value: s.weight,
    oninput: (e) => { s.weight = Number(e.target.value); $('#scen-weight-val').textContent = `${s.weight}%`; update(); } });
  const name = el('input', { type: 'text', id: 'scen-name', value: s.name, 'aria-label': t('scenarioName'),
    oninput: (e) => { s.name = e.target.value || '…'; card.querySelector(`[data-scen="${m.active}"] .scen-name`).textContent = s.name; renderDiscount(); renderImpliedControls(); update(); } });
  const shifts = KEYS.map((k) => {
    let snapshot = null;
    const out = el('output', { class: 'slider-val num', id: `shift-${k}-val` }, t('shiftBy', { delta: '0' }));
    const range = el('input', { type: 'range', id: `shift-${k}`, min: -5, max: 5, step: 0.25, value: 0, 'aria-label': `${t('moveAll', { name: s.name })}: ${t(`inputs.${k}.label`)}` });
    const take = () => { if (!snapshot) snapshot = clonePath(s.path); };
    range.addEventListener('pointerdown', take);
    range.addEventListener('keydown', take);
    range.addEventListener('input', (e) => {
      take();
      const d = Number(e.target.value);
      out.textContent = t('shiftBy', { delta: `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}` });
      s.path = shiftPath(snapshot, k, d / 100);
      update();
    });
    range.addEventListener('change', () => { snapshot = null; range.value = 0; out.textContent = t('shiftBy', { delta: '0' }); update(); });
    return el('div', { class: 'slider' },
      el('div', { class: 'slider-head' }, el('label', { for: `shift-${k}` }, t(`inputs.${k}.label`)), out), range);
  });
  card.replaceChildren(
    el('div', { class: 'card-head' }, el('h2', {}, t('scenarios')), el('span', { class: 'small muted', id: 'weights-total' })),
    el('p', { class: 'small muted' }, t('scenariosNote')),
    tabs,
    el('div', { class: 'row', style: 'margin:4px 0 6px' },
      el('div', { style: 'flex:1;min-width:140px' }, name),
      m.scenarios.length > 1 ? el('button', { class: 'btn small ghost', onclick: () => {
        m.scenarios.splice(m.active, 1);
        m.active = Math.max(0, m.active - 1);
        m.implied.from = Math.min(m.implied.from, m.scenarios.length - 1);
        renderScenarios(); renderPeriods(); renderDiscount(); renderImpliedControls(); update();
      } }, t('removeScenario')) : null),
    el('div', { class: 'slider' },
      el('div', { class: 'slider-head' }, el('label', { for: 'scen-weight' }, t('weight')), el('output', { class: 'slider-val num', id: 'scen-weight-val' }, `${s.weight}%`)),
      weight),
    el('details', { class: 'advanced', open: true }, el('summary', {}, t('moveAll', { name: s.name })), el('p', { class: 'small muted' }, t('moveAllNote')), shifts));
}

// Periods and their assumptions, for the active scenario. It starts as one period. Each period has an end; the next
// period starts after it. In each: sales growth, net margin and required return, each with a box and a slider.
const labelOf = (s, k) => (k === 'ret' && s.retMode === 'spread' ? t('spreadLabel') : t(`inputs.${k}.label`));
function applyEdit(m, edit) {
  const levels = m.scenarios.map((s) => periodsFromPath(m.periods, s.path));
  const r = editPeriods(m.lengths, edit);
  m.periods = periodsFromLengths(r.lengths);
  m.lengths = m.periods.map((p) => p.length);
  m.scenarios.forEach((s, j) => {
    s.path = pathFromPeriods(m.periods, Object.fromEntries(KEYS.map((k) => [k, r.from.map((f) => levels[j][k][f])])));
  });
}
/** Sets one level of a period; the other scenarios move by the same number of points when they move together. */
function putLevel(m, s, p, k, v) {
  const d = v - s.path[k][p.start];
  if (Math.abs(d) < 1e-9) return;
  for (let q = p.start; q < p.start + p.length; q++) {
    s.path[k][q] = v;
    if (m.together) for (const x of m.scenarios) if (x !== s) x.path[k][q] += d;
  }
}
/** Changes the periods, then selects the one that holds quarter `at`. */
function changePeriods(m, edit, at = 0) {
  applyEdit(m, edit);
  m.sel = Math.max(0, m.periods.findIndex((p) => at >= p.start && at < p.start + p.length));
  renderPeriods(); update();
}
/** Cuts a period in the middle, at a whole year when it is long enough. */
function cutInTwo(m, j) {
  const p = m.periods[j], half = p.length >= 8 ? Math.round(p.length / 8) * 4 : Math.floor(p.length / 2);
  changePeriods(m, { op: 'cuts', at: [p.start + half] }, p.start);
}
/** Cuts the 30 years again: each new period takes the average of what it covers; a single one takes the last level, which continues forever. */
function regroup(m, lengths) {
  const periods = periodsFromLengths(lengths);
  for (const s of m.scenarios) for (const k of KEYS) {
    const old = s.path[k], far = old.at(-1), at = (q) => old[q] ?? far;
    s.path[k] = periods.flatMap((p) => Array(p.length).fill(periods.length === 1 ? far : mean(Array.from({ length: p.length }, (_, j) => at(p.start + j)))));
  }
  m.periods = periods; m.lengths = periods.map((p) => p.length); m.sel = 0;
  renderPeriods(); update();
}
const GRIDS = { plan: PLAN_LENGTHS, one: DEFAULT_LENGTHS, three: [20, 20, 80, 4], years: Array(31).fill(4), quarters: [...Array(120).fill(1), 4] };
/** The periods over the graphs: press one to select it, + cuts it in two, × joins it to the one before. */
function drawPeriodBar(c, m, bar, strips, still) {
  const F = frameOf(strips, c.quarters.length), key = JSON.stringify([m.lengths, m.sel, state.view, F.W]), many = m.periods.length > 8;
  if (bar.dataset.key === key) return;
  bar.dataset.key = key;
  const focus = document.activeElement?.closest?.('#period-bar') ? document.activeElement.dataset.bar : null;
  bar.replaceChildren(...m.periods.flatMap((p, j) => {
    if (p.start >= F.N) return [];
    const n = Math.min(p.length, F.N - p.start), left = F.x(F.P + p.start), wide = F.x(F.P + p.start + n) - left, on = j === m.sel, name = periodName(c, m, p), words = p.length === 1 ? name : `${name} (${periodLabel(c, p)})`;
    const short = periodShort(c, m, p), text = wide > name.length * 8 + 80 ? name : wide > short.length * 7 + 4 ? short : wide < 24 ? '' : j && j === m.periods.length - 1 ? '∞' : p.start % 4 ? '' : t('yearShort', { a: p.start / 4 + 1 });
    // With many periods only the selected one carries its buttons.
    if (still) return [el('span', { class: 'pb', title: words, style: `left:${left}px;width:${Math.max(1, wide - 1)}px` }, text)];
    const tools = !many || on;
    return [
      el('button', { class: 'pb', 'data-bar': `p${j}`, 'aria-pressed': String(on), 'aria-label': words, title: words, style: `left:${left}px;width:${Math.max(1, wide - 1)}px`, onclick: () => { m.sel = j; renderPeriods(); renderChart(); } }, text),
      tools && p.length > 1 && wide > short.length * 7 + 70 ? el('button', { class: 'pb-add', 'data-bar': `a${j}`, 'aria-label': `${t('cutPeriod')}: ${words}`, title: t('cutPeriod'), style: `left:${left + wide - 38}px`, onclick: () => cutInTwo(m, j) }, '+') : null,
      tools && j > 0 && wide > short.length * 7 + 30 ? el('button', { class: 'pb-del', 'data-bar': `d${j}`, 'aria-label': `${t('joinPeriod')}: ${words}`, title: t('joinPeriod'), style: `left:${left - 11}px`, onclick: () => changePeriods(m, { op: 'remove', i: j }, p.start) }, '×') : null];
  }).filter(Boolean));
  if (focus) bar.querySelector(`[data-bar="${focus}"]`)?.focus({ preventScroll: true });
}
/** The selected period in exact figures: its start and end, and its three levels. */
function renderPeriods() {
  const c = company(), m = model(), s = m.scenarios[m.active], box = $('#period-edit');
  if (!box) return;
  m.sel = clamp(m.sel ?? 0, 0, m.periods.length - 1);
  const i = m.sel, p = m.periods[i], before = m.periods[i - 1], after = m.periods[i + 1], end = p.start + p.length;
  const pick = (id, label, qs, on, words, move) => [el('label', { for: id }, label), el('select', { id, onchange: (e) => { move(Number(e.target.value)); $(`#${id}`)?.focus({ preventScroll: true }); } }, qs.map((q) => el('option', { value: q, selected: q === on }, words(q))))];
  const span = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, j) => a + j);
  const step = (d) => { m.sel = i + d; renderPeriods(); renderChart(); const pb = $('#period-bar .pb[aria-pressed="true"]'), slide = $('.play-scroll'); if (pb) slide.scrollLeft = pb.offsetLeft - slide.clientWidth / 2; $(d > 0 ? '#pe-next' : '#pe-prev')?.focus({ preventScroll: true }); };
  const grid = Object.keys(GRIDS).find((g) => JSON.stringify(GRIDS[g]) === JSON.stringify(m.lengths));
  const boxes = KEYS.map((k) => el('span', { class: 'pe-var' },
    el('label', { for: `pe-${k}` }, labelOf(s, k)),
    el('input', { type: 'number', inputmode: 'decimal', step: 0.1, class: 'cell num', id: `pe-${k}`, 'data-k': k, value: (s.path[k][p.start] * 100).toFixed(1),
      oninput: (e) => { const x = parseFloat(e.target.value); if (Number.isFinite(x)) { putLevel(m, s, m.periods[m.sel], k, x / 100); update(); } } }), el('span', { class: 'unit' }, '%')));
  box.replaceChildren(
    el('div', { class: 'pe-row' }, el('span', { class: 'pe-step' },
      el('button', { class: 'pe-nav', id: 'pe-prev', 'aria-label': t('prevPeriod'), title: t('prevPeriod'), disabled: i === 0, onclick: () => step(-1) }, '‹'),
      el('strong', {}, periodName(c, m, p)),
      el('button', { class: 'pe-nav', id: 'pe-next', 'aria-label': t('nextPeriod'), title: t('nextPeriod'), disabled: !after, onclick: () => step(1) }, '›')),
      el('span', { class: 'pe-dates' },
        before ? pick('pe-start', t('fromLabel'), span(before.start + 1, end - 1), p.start, (q) => forecastQ(c, q), (q) => changePeriods(m, { op: 'resize', i: i - 1, length: q - before.start }, q)) : el('span', {}, t('fromQ', { q: forecastQ(c, 0) })), ' ',
        after ? pick('pe-end', t('toLabel'), span(p.start, after.start + after.length - 2), end - 1, (q) => `${forecastQ(c, q)}${(q + 1) % 4 ? '' : t('endYears', { y: (q + 1) / 4 })}`, (q) => changePeriods(m, { op: 'resize', i, length: q - p.start + 1 }, p.start)) : el('span', {}, t('toLast'))),
      p.length > 1 ? el('button', { class: 'btn small ghost', id: 'pe-cut', onclick: () => cutInTwo(m, i) }, t('cutPeriod')) : null,
      p.length > 1 ? el('button', { class: 'btn small ghost', id: 'pe-quarters', onclick: () => changePeriods(m, { op: 'cuts', at: span(p.start, end) }, p.start) }, t('inQuarters')) : null,
      i > 0 ? el('button', { class: 'btn small ghost', id: 'pe-join', onclick: () => changePeriods(m, { op: 'remove', i: m.sel }, m.periods[m.sel - 1].start) }, t('joinPeriod')) : null,
      el('label', { class: 'pe-grid' }, t('cutAll'), ' ', el('select', { id: 'pe-grid', onchange: (e) => { if (GRIDS[e.target.value]) regroup(m, GRIDS[e.target.value]); } },
        grid ? null : el('option', { value: '', selected: true }, t('grids.own', { n: m.periods.length })), Object.keys(GRIDS).map((g) => el('option', { value: g, selected: g === grid }, t(`grids.${g}`)))))),
    el('div', { class: 'pe-row' }, boxes,
      el('button', { class: 'link-btn ret-switch', onclick: () => {
        const mode = s.retMode === 'spread' ? 'abs' : 'spread';
        for (const x of m.together ? m.scenarios : [s]) setRetMode(m, x, mode);
        renderPeriods(); renderDiscount(); update();
      } }, t(s.retMode === 'spread' ? 'retAsAbs' : 'retAsSpread')),
      el('span', { class: 'small muted', id: 'pe-eff' })),
    el('div', { class: 'small pe-facts num', id: 'pe-facts' }), ...expected(c, p));
  syncGrid();
  $('#start-note').replaceChildren(...startNote(c, m));
}
function syncGrid() {
  const m = model(), s = m.scenarios[m.active], p = m.periods[m.sel ?? 0];
  if (!p) return;
  for (const inp of document.querySelectorAll('#period-edit input[data-k]')) {
    const v = (s.path[inp.dataset.k][p.start] * 100).toFixed(1);
    if (inp !== document.activeElement && inp.value !== v) inp.value = v;
  }
  const gov = curveMean(s, p), lv = s.path.ret[p.start], n = $('#pe-eff');
  if (n) n.textContent = s.retMode === 'spread' ? t('effSpread', { gov: pct(gov), spread: pct(lv), total: pct(gov + lv) }) : t('effAbs', { gov: pct(gov), spread: pctSigned(lv - gov) });
  const facts = $('#pe-facts');
  if (facts) facts.textContent = p.length > 4 ? '' : factsOf(company(), m, s, p);
}
/** What a quarter or a year comes to, beside the same months a year earlier. */
function factsOf(c, m, s, p) {
  const all = [...reported(c), ...forecastQuarters(c, s, horizonOf(m.periods))], a = c.quarters.length + p.start;
  const total = (i) => { const xs = all.slice(i, i + p.length); return i < 0 ? null : { sales: sum(xs.map((x) => x.sales)), profit: sum(xs.map((x) => x.profit)) }; };
  const now = total(a), was = total(a - 4), older = total(a - 8);
  return t('peFacts', { sales: bigMoney(now.sales), profit: bigMoney(now.profit) }) + (was ? ` ${t(a - 4 + p.length <= c.quarters.length ? 'peBefore' : 'peBeforeYours', { sales: bigMoney(was.sales), growth: older ? signedPct(was.sales / older.sales - 1) : '–', margin: signedPct(was.profit / was.sales) })}` : '');
}
const ORDINALS = ['first', 'second', 'third', 'fourth'];
/** What the company itself expects for a near quarter or year, from its last results release. Its titles use fiscal quarters, so they are matched only when its year is the calendar year. */
function expected(c, p) {
  const g = state.guidance[c.id];
  if (p.start >= 12 || p.length > 4) return [];
  const [, q, year] = /^Q(\d) (\d{4})$/.exec(forecastQ(c, p.start)), calendar = /^Q4/.test(qName(c.years.at(-1).fiscalYearEnd));
  const about = (title) => title.includes(year) && (new RegExp(`\\b(${ORDINALS[q - 1]}[- ]quarter|q${q})\\b`, 'i').test(title) || /full[- ]year|fiscal year/i.test(title));
  const rows = calendar ? (g?.periods ?? []).filter((x) => about(x.title)).flatMap((x) => x.rows.filter((r) => r.text && /revenue|sales|margin|income|EPS|earnings/i.test(r.item)).map((r) => [x.title, r])) : [];
  const more = el('button', { class: 'link-btn', onclick: () => $('#guidance-card').scrollIntoView({ behavior: 'smooth', block: 'center' }) }, t('peGuidanceAll'));
  if (rows.length) return [el('div', { class: 'small pe-guide', id: 'pe-guide' }, el('strong', {}, t('peGuidance', { name: c.name })), el('ul', {}, rows.map(([title, r]) => el('li', {}, `${title}: ${r.item}: `, el('strong', {}, r.text)))), more)];
  return [el('div', { class: 'small pe-guide', id: 'pe-guide' }, g?.periods?.length || g?.quotes?.length ? more : t(g?.status === 'call' ? 'peGuidanceCall' : g ? 'peGuidanceNone' : 'peGuidanceMissing'))];
}

// ---------- Discount rate: absolute, or a spread over the government curve ----------
/** The path the engine values: in spread mode, the return of a quarter is the curve's rate plus the spread. */
const curveOf = (s) => (s.rf ? toHorizon(s.rf) : state.rf);
/** The government curve ends at 30 years: its last rate holds for the long term. */
const toHorizon = (xs) => (xs.length < MAX_QUARTERS ? [...xs, ...Array(MAX_QUARTERS - xs.length).fill(xs.at(-1))] : xs);
const eff = (s) => (s.retMode === 'spread' ? { ...s.path, ret: s.path.ret.map((x, q) => x + curveOf(s)[q]) } : s.path);
/** Whether the value moves with the government curve, in words: it follows it, keeps the curve of a day, or has absolute rates. */
function curveWords(scens) {
  const over = scens.filter((s) => s.retMode === 'spread');
  if (!over.length) return t('curveAbs');
  const held = over.find((s) => s.rf);
  return `${held ? t('curveFixed', { date: shortDate(held.rfDate) }) : t('curveFollows')}${over.length < scens.length ? ` ${t('curveSomeAbs')}` : ''}`;
}
const forEngine = (m) => m.scenarios.map((s) => ({ weight: s.weight, path: eff(s) }));
const mean = (xs) => sum(xs) / xs.length;
const curveMean = (s, p) => mean(curveOf(s).slice(p.start, p.start + p.length));
/** Switch a scenario between an absolute rate and a spread; each period keeps its average rate, to 0.1 point. */
function setRetMode(m, s, mode) {
  if ((s.retMode ?? 'abs') === mode) return;
  for (const p of m.periods) {
    const v = round(s.path.ret[p.start] + (mode === 'spread' ? -1 : 1) * curveMean(s, p), 0.001);
    for (let q = p.start; q < p.start + p.length; q++) s.path.ret[q] = v;
  }
  s.retMode = mode;
}
/** A saved curve: its mode and its levels by run of quarters, so it can be used for any company. */
function curveFrom(m, s, name) {
  return { name, mode: s.retMode ?? 'abs', runs: m.periods.map((p) => ({ length: p.length, level: s.path.ret[p.start] })) };
}
function applyCurve(m, s, cv) {
  const starts = periodsFromLengths(cv.runs.map((r) => r.length)).map((p) => p.start);
  applyEdit(m, { op: 'cuts', at: starts });
  const runs = periodsFromLengths(cv.runs.map((r) => r.length));
  for (const p of m.periods) {
    let i = runs.findIndex((r) => p.start >= r.start && p.start < r.start + r.length);
    if (i < 0) i = runs.length - 1;
    for (let q = p.start; q < p.start + p.length; q++) s.path.ret[q] = cv.runs[i].level;
  }
  s.retMode = cv.mode;
  delete s.rf; delete s.rfDate;
}
const runsText = (cv) => {
  let at = 0;
  return cv.runs.map((r) => {
    const from = at / 4; at += r.length;
    const lv = cv.mode === 'spread' ? t('spreadLevel', { v: pctSigned(r.level) }) : pct(r.level);
    return cv.runs.length === 1 ? lv : t('runText', { lv, a: String(Math.round(from * 100) / 100), b: String(Math.round((at / 4) * 100) / 100) });
  }).join(', ');
};
function renderDiscount() {
  const m = model(), s = m.scenarios[m.active];
  const mode = s.retMode ?? 'abs';
  const tab = (id) => el('button', { role: 'tab', 'data-mode': id, 'aria-selected': String(mode === id), onclick: () => { setRetMode(m, s, id); renderDiscount(); renderPeriods(); update(); } }, t(`retMode.${id}`));
  const name = el('input', { type: 'text', id: 'curve-name', placeholder: t('curveName'), 'aria-label': t('curveName') });
  const save = () => {
    const nm = name.value.trim();
    if (!nm) { name.focus(); return; }
    const cv = { ...curveFrom(m, s, nm), id: `c-${Date.now()}` };
    state.curves = [...state.curves.filter((x) => x.name !== nm), cv];
    store.set('curves', state.curves);
    renderDiscount(); toast(t('curveSaved', { name: nm }));
  };
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  const use = (cv, all) => () => {
    for (const x of all ? m.scenarios : [s]) applyCurve(m, x, cv);
    renderDiscount(); renderPeriods(); update(); toast(t('curveUsed', { name: cv.name }));
  };
  const item = (cv, own) => el('div', { class: 'curve-item', 'data-curve': cv.name },
    el('div', { style: 'flex:1;min-width:180px' }, el('strong', {}, cv.name), own ? null : el('span', { class: 'tag' }, t('exampleTag')), el('div', { class: 'small muted' }, runsText(cv))),
    el('button', { class: 'btn small curve-use', onclick: use(cv, false) }, t('useIn', { name: s.name })),
    el('button', { class: 'btn small ghost curve-use-all', onclick: use(cv, true) }, t('useInAll')),
    own ? el('button', { class: 'btn small ghost', onclick: () => { state.curves = state.curves.filter((x) => x !== cv); store.set('curves', state.curves); renderDiscount(); } }, t('removePeriod')) : null);
  $('#discount-card').replaceChildren(
    el('h2', {}, t('discountTitle', { name: s.name })),
    el('p', { class: 'small muted' }, t('discountNote', { date: shortDate(s.rf ? s.rfDate : state.treasury.date) })),
    s.rf && mode === 'spread' ? el('p', { class: 'small', id: 'curve-held' }, t('curveHeld', { date: shortDate(s.rfDate) }), ' ',
      el('button', { class: 'link-btn', onclick: () => { delete s.rf; delete s.rfDate; renderDiscount(); renderPeriods(); update(); } }, t('curveRelease'))) : '',
    el('div', { class: 'tabs', role: 'tablist' }, tab('spread'), tab('abs')),
    el('div', { id: 'curve-chart' }),
    el('div', { class: 'legend' },
      el('span', {}, el('i', { class: 'ln yield' }), t('lineYield')),
      el('span', {}, el('i', { class: 'ln fwd' }), t('lineForward')),
      el('span', {}, el('i', { class: 'ln ret' }), t('lineReturn'))),
    el('p', { class: 'small muted' }, t('curveExplain')),
    el('p', { class: 'small muted' }, t('source', { source: state.treasury.source, date: shortDate(state.treasury.date) })),
    el('h3', { style: 'margin-top:12px' }, t('savedCurves')),
    el('p', { class: 'small muted' }, t('savedCurvesNote')),
    el('div', { class: 'row', style: 'flex-wrap:nowrap;margin-bottom:8px' }, name, el('button', { class: 'btn small', id: 'curve-save', style: 'white-space:nowrap', onclick: save }, t('saveCurve'))),
    el('div', { class: 'curve-list' }, state.curves.map((cv) => item(cv, true)), EXAMPLE_CURVES.map((cv) => item(cv, false))));
  drawCurve();
}
const EXAMPLE_CURVES = [
  { name: t('exampleCurves.grocery'), mode: 'spread', runs: [{ length: MAX_QUARTERS, level: 0.03 }] },
  { name: t('exampleCurves.ai'), mode: 'spread', runs: [{ length: 20, level: 0.1 }, { length: 20, level: 0.07 }, { length: MAX_QUARTERS - 40, level: 0.045 }] },
];
/** Three lines over 30 years: the yield by maturity, the rate it implies for each quarter, the required return. */
function drawCurve() {
  const box = $('#curve-chart');
  if (!box) return;
  const m = model(), s = m.scenarios[m.active];
  const W = Math.max(300, Math.round(box.clientWidth || 340)), big = window.innerWidth >= 1100, Ht = big ? 340 : 190;
  const padL = big ? 64 : 40, padR = 10, padT = 10, padB = big ? 30 : 22;
  const ret = eff(s).ret, H = ret.length;
  const fwd = curveOf(s), par = state.treasury.par;
  const at = (q) => ret[Math.min(q, H - 1)];
  const vals = [...par.map((p) => p.rate), ...fwd, ...Array.from({ length: CURVE_QUARTERS }, (_, q) => at(q))].filter(Number.isFinite);
  const lo = Math.min(0, ...vals), hi = Math.max(...vals) * 1.1;
  const x = (yr) => padL + (yr / 30) * (W - padL - padR), y = (v) => padT + ((hi - v) / (hi - lo)) * (Ht - padT - padB);
  const sv = svg('svg', { class: `curve-svg${big ? ' big' : ''}`, viewBox: `0 0 ${W} ${Ht}`, width: W, height: Ht, role: 'img', 'aria-label': t('curveAria') });
  const tick = niceStep((hi - lo) / 5);
  for (let v = Math.ceil(lo / tick) * tick; v <= hi; v += tick) {
    sv.append(svg('line', { class: 'grid', x1: padL, x2: W - padR, y1: y(v), y2: y(v) }));
    const e = svg('text', { class: 'axis', x: padL - 6, y: y(v) + 4, 'text-anchor': 'end' }); e.textContent = pct(v); sv.append(e);
  }
  for (let yr = 0; yr <= 30; yr += 5) { const e = svg('text', { class: 'axis', x: x(yr), y: Ht - 6, 'text-anchor': yr === 30 ? 'end' : 'middle' }); e.textContent = yr === 0 ? t('axisToday') : t('yearN', { y: yr }); sv.append(e); }
  const steps = (f) => Array.from({ length: CURVE_QUARTERS }, (_, q) => `${q ? 'L' : 'M'}${x(q / 4).toFixed(1)},${y(f(q)).toFixed(1)} L${x((q + 1) / 4).toFixed(1)},${y(f(q)).toFixed(1)}`).join(' ');
  sv.append(svg('path', { class: 'ln-fwd', d: steps((q) => fwd[q]) }));
  sv.append(svg('path', { class: 'ln-ret', d: steps(at) }));
  sv.append(svg('path', { class: 'ln-yield', d: Array.from({ length: 121 }, (_, i) => `${i ? 'L' : 'M'}${x(i / 4).toFixed(1)},${y(parAt(par, Math.max(i / 4, par[0].years))).toFixed(1)}`).join(' ') }));
  for (const p of par) sv.append(svg('circle', { class: 'pt', cx: x(p.years), cy: y(p.rate), r: big ? 4.5 : 3.5 }));
  for (let q = 0; q < CURVE_QUARTERS; q++) {
    const hit = svg('rect', { class: 'hit', x: x(q / 4), y: padT, width: (W - padL - padR) / CURVE_QUARTERS, height: Ht - padT - padB });
    withTip(hit, () => t('curveTip', { q: forecastQ(company(), q), y: String((q + 1) / 4), yield: pct(parAt(par, (q + 1) / 4), 2), fwd: pct(fwd[q], 2), ret: pct(at(q), 2) }));
    sv.append(hit);
  }
  box.replaceChildren(sv);
}
// ---------- What the company expects ----------
function renderGuidance(c, box) {
  const g = state.guidance[c.id];
  const src = g ? el('a', { href: g.url, target: '_blank', rel: 'noopener' }, t('guidanceSource', { date: shortDate(g.filed) })) : null;
  if (g?.status === 'words') {
    // Sentences from the release, in the company's own words: the first shown, the rest one click away. Passages
    // under one heading ("Outlook for the fourth quarter ...: Revenue is expected ...") show the heading once.
    const split = (q) => { const k = q.indexOf(': '); return k > 0 && k <= 160 ? [q.slice(0, k), q.slice(k + 2)] : [null, q]; };
    const parts = g.quotes.map(split);
    const shared = (i) => parts[i][0] && parts.some((p, j) => j !== i && p[0] === parts[i][0]);
    const quote = (i, style) => {
      const [h, body] = parts[i];
      const repeat = i > 0 && h && h === parts[i - 1][0] && shared(i);
      return el('p', { class: 'quote', style }, shared(i) && !repeat ? el('strong', {}, `${h}: `) : (h && !shared(i) ? `${h}: ` : ''), body);
    };
    box.replaceChildren(el('h2', {}, t('guidanceTitle', { name: c.name })),
      el('p', { class: 'small' }, t('guidanceWords')),
      quote(0),
      g.quotes.length > 1 ? el('details', { id: 'guidance-more' }, el('summary', {}, t('guidanceMoreWords', { n: g.quotes.length })),
        g.quotes.slice(1).map((_, k) => quote(k + 1, 'margin:8px 0'))) : '',
      el('p', { class: 'small muted' }, t('guidanceNote'), ' ', src));
    return;
  }
  if (g?.status !== 'found') {
    box.replaceChildren(el('h2', {}, t('guidanceTitle', { name: c.name })),
      el('p', { class: 'small' }, g?.status === 'call' ? t('guidanceCall') : g ? t('guidanceNone') : t('guidanceMissing')),
      g?.status === 'call' ? el('p', { class: 'quote' }, g.quote) : '', el('p', { class: 'small muted' }, src));
    return;
  }
  const p0 = g.periods[0], first = p0.rows[0];
  // A table with its own columns (GAAP and non-GAAP) names the column of the figure shown; a row with one figure
  // for all its columns (one shared cell in the release) names none, and spans them.
  const one = (p, r) => p.cols && r.values.length === 1 && p.cols.length > 1;
  const firstText = p0.cols && !one(p0, first) ? `${first.values[0]} (${p0.cols[0]})` : p0.cols ? first.values[0] : first.text;
  const cells = (p, r) => one(p, r)
    ? [el('td', { colspan: String(p.cols.length) }, r.values[0])]
    : p.cols
      ? p.cols.map((_, k) => el('td', {}, r.values[k] ?? ''))
      : [el('td', {}, r.text, r.prior ? el('div', { class: 'small muted' }, t('guidancePrior', { prior: r.prior })) : null)];
  box.replaceChildren(
    el('h2', {}, t('guidanceTitle', { name: c.name })),
    el('p', { class: 'guidance-head' }, `${p0.title}: ${first.item}, `, el('strong', {}, firstText), first.prior ? el('span', { class: 'muted small' }, ` ${t('guidancePrior', { prior: first.prior })}`) : null),
    el('details', { id: 'guidance-more' }, el('summary', {}, t('guidanceMore')),
      g.periods.map((p) => el('div', { class: 'calc-wrap' }, el('h3', { style: 'margin:10px 0 4px' }, p.title),
        el('table', { class: 'calc guidance' },
          p.cols ? el('thead', {}, el('tr', {}, el('th', {}, ''), p.cols.map((x) => el('th', {}, x)))) : null,
          el('tbody', {}, p.rows.map((r) => el('tr', {}, el('td', {}, r.item), cells(p, r)))))))),
    el('p', { class: 'small muted' }, t('guidanceNote'), ' ', src));
}

// Reverse engineering controls.
function renderImpliedControls() {
  const m = model();
  const im = m.implied;
  const keyBtns = el('div', { class: 'tabs', role: 'tablist', 'aria-label': t('solveFor') },
    KEYS.map((k) => el('button', { role: 'tab', 'aria-selected': String(im.key === k), onclick: () => { im.key = k; renderImpliedControls(); update(); } }, t(`inputs.${k}.short`))));
  const from = el('select', { id: 'implied-from', onchange: (e) => { im.from = Number(e.target.value); update(); } },
    m.scenarios.map((s, i) => el('option', { value: i, selected: i === im.from }, s.name)));
  const anchor = el('input', { type: 'number', id: 'implied-anchor', min: 0, max: 8, step: 1, value: im.anchor, class: 'cell num', style: 'width:64px',
    oninput: (e) => { const v = parseInt(e.target.value, 10); if (v >= 0 && v <= 8) { im.anchor = v; update(); } } });
  $('#implied-card').replaceChildren(
    el('h2', {}, t('implied')),
    el('p', { class: 'small muted' }, t('impliedNote')),
    el('div', { class: 'small', style: 'font-weight:600;margin-bottom:4px' }, t('solveFor')), keyBtns,
    el('div', { class: 'row', style: 'margin:4px 0' },
      el('label', { for: 'implied-from', class: 'small', style: 'font-weight:600' }, t('othersFrom')), from),
    im.key !== 'ret' ? el('div', { class: 'row', style: 'margin:4px 0 8px' },
      el('label', { for: 'implied-anchor', class: 'small', style: 'font-weight:600;flex:1' }, t('anchorLabel')), anchor) : null,
    el('div', { id: 'implied-out' }));
}
function renderImplied(c, m) {
  const im = m.implied;
  const src = m.scenarios[Math.min(im.from, m.scenarios.length - 1)];
  const trend = recentTrend(c.quarters.map((x) => ({ revenue: x.revenue, netIncome: flowOf(c, x) ?? x.netIncome })));
  if (!c.marketPrice) { $('#implied-out').replaceChildren(priceCall() ?? '', el('p', { class: 'muted' }, t('needPrice'))); return; }
  const res = solveImplied(baseOf(c, m), eff(src), trend, im.key, c.marketPrice, im.anchor);
  const box = $('#implied-out');
  if (!res.ok) {
    box.replaceChildren(el('div', { class: 'error-box' }, el('strong', {}, t('impliedUnreachable')), el('p', {}, res.error.message)));
    return;
  }
  const fromQ = forecastQ(c, res.anchor);
  const vars = { price: money(c.marketPrice), key: t(`inputs.${im.key}.label`).toLowerCase(), level: pct(res.level, 1), from: fromQ, others: src.name };
  const avg = (k) => sum(trend.map((x) => x[k])) / 4;
  box.replaceChildren(
    el('div', { class: 'implied-level num', id: 'implied-level' }, pct(res.level, 1)),
    el('p', { id: 'implied-text' }, im.key === 'ret' ? t('impliedResultRet', vars) : t('impliedResult', vars)),
    res.anchor > 0 ? el('p', { class: 'small muted' }, t('impliedAnchor', { n: res.anchor, g: pct(avg('growth')), m: pct(avg('margin')) })) : null,
    el('button', { class: 'btn small ghost', id: 'implied-add', onclick: () => {
      // The first quarters repeat last year season by season: give each its own period so the fit is exact.
      if (im.key !== 'ret') applyEdit(m, { op: 'cuts', at: Array.from({ length: res.anchor }, (_, q) => q + 1) });
      // Growth or margin solved: the return stays as the source scenario sets it. Return solved: one absolute rate.
      m.scenarios.push(im.key === 'ret'
        ? { name: t('impliedName'), weight: 0, retMode: 'abs', path: fitPath(res.path, m.periods) }
        : { name: t('impliedName'), weight: 0, retMode: src.retMode, rf: src.rf, rfDate: src.rfDate, path: fitPath({ ...res.path, ret: src.path.ret }, m.periods) });
      m.active = m.scenarios.length - 1;
      renderScenarios(); renderPeriods(); renderDiscount(); renderImpliedControls(); update();
      toast(t('impliedAdded'));
    } }, t('addImplied')));
}

function periodOfQuarter(m, q) { return m.periods.find((p) => q >= p.start && q < p.start + p.length) ?? m.periods.at(-1); }

// What the market says and what your analysis says, per share and for the whole company, and the difference.
/** Lowest and highest value among the scenarios that count (weight above 0). */
function rangeOfValues(res, scenarios) {
  const vs = res.ok ? res.items.filter((it, i) => it?.ok && scenarios[i].weight > 0).map((it) => it.perShare) : [];
  return vs.length ? { lo: Math.min(...vs), hi: Math.max(...vs), single: money(Math.min(...vs)) === money(Math.max(...vs)) } : null;
}
const rangeText = (r, f = money) => (r.single ? f(r.lo) : t('to', { a: f(r.lo), b: f(r.hi) }));
const rangeOrNone = (res, scenarios) => { const r = rangeOfValues(res, scenarios); return r ? rangeText(r) : t('noValue'); };
const gapTextOf = (g) => (Math.abs(g) < 0.005 ? t('gapEqual') : g > 0 ? t('gapAbove', { pct: pct(g, 0) }) : t('gapBelow', { pct: pct(-g, 0) }));
/** What the market says of a stock: price, day's change, value of the whole company. */
function marketCol(c, shares) {
  return el('div', { class: 'res-col' },
    el('div', { class: 'label' }, t('resMarket'), c.marketPrice ? el('span', { class: 'tag' }, t(c.livePrice ? (state.feed ? 'feedTag' : 'liveTag') : 'typedTag')) : null),
    // No price is typed here: prices come with the person's own free data key (decision 041).
    c.marketPrice
      ? el('div', { class: 'res-big num', id: 'market-price' }, money(c.marketPrice))
      : !whyNoPrice()
        ? el('div', { class: 'res-sub', id: 'market-price' }, t('priceNone'))
        : [el('div', { class: 'res-sub', id: 'market-price' }, whyNoPrice() === 'none' ? t('priceNeedsKey') : whyNoPrice() === 'problem' ? keyStatus() : t('priceCall.paused')),
          el('button', { class: 'btn small on-dark', id: 'price-key-link', onclick: toPrices }, t(`priceCallDo.${whyNoPrice()}`))],
    changeTag(c) ? el('div', { class: 'res-sub', id: 'market-change' }, changeTag(c), ` ${t('today')}`) : null,
    c.marketPrice ? el('div', { class: 'res-sub num', id: 'market-cap' }, t('capLine', { v: bigMoney(c.marketPrice * shares) })) : null);
}
function resultsCard(c, yours, extra, range = null) {
  const shares = sharesOf(c, model());
  return [
    el('div', { class: 'res-cols' },
      marketCol(c, shares),
      el('div', { class: 'res-col yours' },
        el('div', { class: 'label' }, t(range && !range.single ? 'resYoursRange' : 'resYours')),
        el('div', { class: 'res-big num', id: 'your-range' }, range ? rangeText(range) : t('noValue')),
        el('div', { class: 'res-sub num', id: 'your-cap' }, range ? t('capLine', { v: rangeText(range, (v) => bigMoney(v * shares)) }) : ''),
        yours ? el('div', { class: 'res-sub num' }, `${t('weightedLabel')} `, el('strong', { id: 'per-share' }, money(yours))) : null)),
    ...extra.filter(Boolean),
    el('div', { class: 'res-shares' }, t('sharesLine', { n: t('billions', { v: (shares / 1e9).toFixed(2) }) })),
  ];
}
/** The growth in the scenarios and the growth the price implies, side by side in one sentence. */
function impliedWords(c, m) {
  const g = impliedGrowth(c, m.scenarios, m), own = viewOf(m.scenarios).growth;
  return g == null ? t('impliedGrowthNone', { own: signedPct(own) }) : t('impliedGrowthLine', { own: signedPct(own), implied: signedPct(g) });
}
function update() {
  const c = company(), m = model();
  const res = weightedOf(c, m);
  const card = $('#value-card');
  if (!card) return;
  const totalW = sum(m.scenarios.map((s) => s.weight));
  $('#weights-total').textContent = t('weightsNote', { total: `${totalW}%` });
  for (const b of document.querySelectorAll('[data-scen]')) {
    const s = m.scenarios[Number(b.dataset.scen)];
    if (s) b.querySelector('.scen-w').textContent = `${s.weight}%`;
  }
  syncGrid();
  noteMove(c, m, res);
  drawScore(c, m, res);
  renderChart();
  // The cards below the graphs wait until the mouse is released, so the graphs follow the hand.
  if (!chartHeld) { drawCurve(); renderImplied(c, m); renderCompare(c, m); }
  if (!res.ok) {
    const si = res.error.scenario;
    const s = si != null ? m.scenarios[si] : null;
    const p = res.error.quarter != null ? periodOfQuarter(m, res.error.quarter) : null;
    let fix = null;
    if (res.error.code === 'spread' && s && p) {
      const g = Math.min(0.03, Math.floor((Math.min(...eff(s).ret.slice(p.start, p.start + p.length)) - 0.01) * 1000) / 1000);
      fix = el('button', { class: 'btn small', onclick: () => { for (let q = p.start; q < p.start + p.length; q++) s.path.growth[q] = g; update(); } }, t('fixSpread', { period: periodLabel(c, p), g: pct(g) }));
    } else if (res.error.code === 'weights') {
      const target = m.scenarios[m.active];
      fix = el('button', { class: 'btn small', onclick: () => { target.weight = 50; renderScenarios(); update(); } }, t('fixWeights', { scenario: target.name }));
    }
    card.replaceChildren(...resultsCard(c, null, [
      el('div', { class: 'error-box', role: 'alert' },
        el('strong', {}, t('errorTitle')),
        s && p ? el('p', { style: 'font-weight:600' }, t('errorIn', { scenario: s.name, period: periodLabel(c, p) })) : null,
        el('p', {}, res.error.message), fix)]));
    $('#mini-value').replaceChildren(el('span', {}, t('yourValueShort')), el('strong', {}, t('noValue')));
    $('#tornado').replaceChildren();
    $('#calc-body').replaceChildren();
    return;
  }
  const range = rangeOfValues(res, m.scenarios);
  const priced = c.marketPrice > 0;
  const gLo = priced ? gap(range.lo, c.marketPrice) : 0, gHi = priced ? gap(range.hi, c.marketPrice) : 0;
  const gapText = !priced ? '' : range.single ? gapTextOf(gLo) : t('gapRange', { a: pctSigned(gLo, 0), b: pctSigned(gHi, 0) });
  const dLo = range.lo - c.marketPrice, dHi = range.hi - c.marketPrice, sh = sharesOf(c, m);
  const span = (f) => (range.single ? f(dLo) : t('to', { a: f(dLo), b: f(dHi) }));
  card.replaceChildren(...resultsCard(c, res.perShare, [
    !priced ? el('div', { class: 'res-delta', id: 'no-delta' }, t('needPriceShort')) : el('div', { class: 'res-delta' },
      el('span', { class: 'gap-pill num', id: 'gap' }, gapText),
      el('span', { class: 'num', id: 'delta' }, t('deltaLine', { share: span(signedMoney), cap: span((d) => signedBig(d * sh)) }))),
    priced ? el('div', { class: 'res-growth', id: 'implied-growth' }, impliedWords(c, m)) : null,
    el('div', { class: 'scen-values' }, m.scenarios.map((s, i) => {
      const it = res.items[i];
      return el('span', { class: 'num' }, t('scenarioLine', { name: s.name, value: it?.ok ? money(it.perShare) : t('noValue'), weight: `${s.weight}%` }));
    }))], range));
  $('#mini-value').replaceChildren(el('span', {}, t('yourValueShort')), el('strong', { class: 'num' }, money(res.perShare)),
    Math.abs(m.move ?? 0) >= 0.005 ? el('span', { class: 'mini-w num' }, `${t('lastMove')} ${signedMoney(m.move)}`) : '', el('span', { class: 'num' }, priced ? gapTextOf(gap(res.perShare, c.marketPrice)) : ''));
  if (!chartHeld) { renderTornado(c, m, res.perShare); renderCalc(c, m, res); }
}

function renderTornado(c, m, base) {
  const sens = sensitivity(baseOf(c, m), forEngine(m));
  const box = $('#tornado');
  if (!sens.ok) { box.replaceChildren(); return; }
  const maxDev = Math.max(1e-9, ...sens.items.flatMap((i) => [i.low, i.high].filter((v) => v != null).map((v) => Math.abs(v - base))));
  box.replaceChildren(...sens.items.map((it) => {
    const track = el('div', { class: 't-track' }, el('div', { class: 't-axis' }));
    const ends = [];
    for (const [side, d] of [['low', -it.step], ['high', it.step]]) {
      const v = it[side];
      const input = `${d > 0 ? '+' : '−'}${pct(Math.abs(d), 1)}`;
      if (v == null) { ends.push({ v: null, input }); continue; }
      const dv = v - base;
      const w = (Math.abs(dv) / maxDev) * 48;
      const bar = el('div', { class: `t-bar ${dv < 0 ? 'low left' : 'high right'}`, style: dv < 0 ? `right:50%;width:${w}%` : `left:50%;width:${w}%` });
      withTip(bar, `${t(`inputs.${it.key}.label`)} ${input}: ${money(v)} (${pctSigned(v / base - 1, 0)})`);
      track.append(bar);
      ends.push({ v, input });
    }
    const valid = ends.filter((e) => e.v != null).sort((x, y) => x.v - y.v);
    const lo = valid[0], hi = valid.at(-1);
    const broken = ends.find((e) => e.v == null);
    const label = (e) => t('valueAt', { value: money(e.v), input: e.input });
    return el('div', { class: 't-row' },
      el('div', { class: 't-label' }, el('span', {}, t(`inputs.${it.key}.label`)), el('span', { class: 't-step' }, t('step', { step: pct(SENSITIVITY_STEPS[it.key], 1) }))),
      track,
      el('div', { class: 't-ends num' },
        el('span', {}, lo && lo.v < base ? label(lo) : broken ? `${broken.input}: ${t('cannotCompute')}` : ''),
        el('span', {}, hi && hi.v > base ? label(hi) : broken && lo && lo.v < base ? `${broken.input}: ${t('cannotCompute')}` : '')));
  }));
}

// ---------- Before publishing: against the market, and the checks (decision 061, review.js) ----------
const REASONS = ['growth', 'margin', 'ret', 'weights', 'mind'], ALL_REASONS = [...REASONS, 'cash', 'other'];
/** The cash is argued only by who does not take what the filings say. */
const cashChanged = (c, m) => m.cash.basis === 'own' || (m.cash.basis === 'none' && cashOf(c).n > 0);
/** What the market price says: the averages of the start that gives the price. Null without a price, or when no start meets it. */
function marketView(c) {
  const { scenarios, start } = startOf(c);
  if (!start.by) return null;
  const sum = summaryOf(scenarios, curveOf), full = scenarios.map((s) => ({ ...s, path: { ...s.path, ret: s.path.ret.map((x, q) => x + state.rf[q]) } }));
  const [less, more] = !start.loss ? [-0.02, 0.02].map((d) => returnStep(startBase(c), full, start.price, d)) : [null, null];
  return { ...sum, price: start.price, loss: start.loss, cash: start.cash, moved: start.by === 'growth' && !start.loss ? start.raised : 0, trade: less != null && more != null ? { less: sum.spread + less, more: sum.spread + more } : null };
}
/** The return each real price pays, for the stocks followed here whose price is met by a return (decision 083). */
const returnsPaid = () => state.order.map((id) => state.companies[id]).filter((c) => c.livePrice && hasCash(c)).flatMap((c) => {
  const { scenarios, start } = startOf(c);
  return start.by === 'return' ? [{ id: c.id, name: c.name, sales: facts(c).ttm, spread: summaryOf(scenarios, curveOf).spread }] : [];
});
function disagreeView(market, mine) {
  const list = market ? differences(market, mine) : [];
  return [el('h2', {}, t('disagreeTitle')), el('p', { class: 'small muted' }, market ? t('disagreeNote', { price: money(market.price) }) : t('disagreeNoPrice')),
    !market ? null : !list.length ? el('p', {}, t('disagreeNone')) : el('div', { class: 'calc-wrap' }, el('table', { class: 'calc compare' },
      el('thead', {}, el('tr', {}, el('th', {}), el('th', { class: 'num' }, t('disagreeMarket')), el('th', { class: 'num' }, t('disagreeMine')), el('th', { class: 'num' }, t('disagreeGap')))),
      el('tbody', {}, list.map((d) => el('tr', { 'data-row': d.key }, el('td', {}, t(`disagreeKeys.${d.key}`)), numCell(d.market), numCell(d.mine), el('td', { class: 'num' }, el('strong', {}, t('pointsMove', { d: `${d.change > 0 ? '+' : '−'}${(Math.abs(d.change) * 100).toFixed(1)}` })))))))) ].filter(Boolean);
}
function checksOf(c, m, missing) {
  const res = weightedOf(c, m), f = facts(c), scens = m.scenarios.filter((s) => s.weight > 0), range = res.ok ? rangeOfValues(res, m.scenarios) : null;
  // The part of the value that comes after year 30, by the weights.
  const after = res.ok ? sum(res.items.filter((x) => x.ok && !x.floored).map((x) => x.share * (x.result.terminal.pv + sum(x.result.quarters.slice(120).map((y) => y.pv))) / x.result.shares)) / res.perShare : null;
  const margins = c.quarters.length >= 8 ? c.quarters.map((_, i, all) => (i < 3 ? null : sum(all.slice(i - 3, i + 1).map((x) => x.netIncome)) / sum(all.slice(i - 3, i + 1).map((x) => x.revenue)))).filter((x) => x != null) : [];
  return checks({ value: res.ok ? res.perShare : null, price: c.marketPrice, after30: after, mine: summaryOf(scens.length ? scens : m.scenarios, curveOf), own: { growth: f.pace.now, bestMargin: margins.length ? Math.max(...margins) : null }, industryGrowth: benchOf(c)?.growth ?? null, industryMargin: benchOf(c)?.margin ?? null, longRate: state.treasury.par.at(-1).rate, range: range ? [range.lo, range.hi] : null, missing, farMargins: scens.map((s) => s.path.margin.at(-1)) });
}
const checkWords = (x) => t(`check.${x.id}`, { v: x.v == null ? '' : signedPct(x.v), limit: x.limit == null ? '' : signedPct(x.limit), list: x.missing?.map((k) => t(`reasonNames.${k}`)).join(', ') ?? '' });
/** Every version of an analysis: its value, and the price of its day. */
function versionsCard(v) {
  const list = versionsOf(v, allValuations()), first = list[0].v;
  if (list.length < 2 && !v.was) return null;
  const rows = list.map((x) => ({ ...x, value: x.v.value ?? lineOf(x.v).value, view: viewOf(scenariosOf(x.v)) }));
  return el('div', { class: 'card', id: 'versions' }, el('h2', {}, t('versionsTitle')),
    el('div', { class: 'calc-wrap' }, el('table', { class: 'calc compare' },
      el('thead', {}, el('tr', {}, [t('versionCol'), t('colUpdated'), t('colValue'), t('versionPrice'), t('compareGrowth'), t('compareCash'), t('colReturn')].map((h, i) => el('th', { class: i > 1 ? 'num' : null }, h)))),
      el('tbody', {}, first.was && !first.root ? el('tr', {}, el('td', {}, t('versionBefore')), el('td', {}, '–'), el('td', { class: 'num' }, money(first.was)), el('td', { colspan: '4', class: 'small muted' }, t('versionNotKept'))) : null,
        rows.map((x) => el('tr', { class: x.v.id === v.id ? 'total' : null }, el('td', {}, x.v.id === v.id ? t('versionN', { n: x.n }) : el('button', { class: 'link-btn', onclick: () => openValuation(x.v) }, t('versionN', { n: x.n }))), el('td', {}, shortDate(x.v.date)), el('td', { class: 'num' }, x.value == null ? t('noValue') : money(x.value)), el('td', { class: 'num' }, x.v.price ? money(x.v.price) : '–'), numCell(x.view.growth), numCell(x.view.margin), numCell(x.view.spread)))))));
}
/** Everything the page knows of a company, as text to read or to copy. */
function openFacts(c) {
  const mv = marketView(c), paid = returnsPaid(), own = paid.find((x) => x.id === c.id), text = factSheet({ c, beside: own ? returnBeside(own, paid) : null, levels: levelsOf(c)?.map((l) => l.name).filter((x, i, a) => x && x !== a[i - 1]), bench: benchOf(c), peers: peersOf(c), guidance: state.guidance[c.id], curve: state.treasury, market: mv ? { ...mv, price: money(mv.price), live: !!c.livePrice } : c.marketPrice > 0 ? { unmet: true, price: money(c.marketPrice) } : null, facts: facts(c) });
  openSheet(el('div', { id: 'facts-sheet' }, el('h2', {}, t('factsTitle', { name: c.name })), el('p', { class: 'small muted' }, t('factsNote')),
    el('button', { class: 'btn small', onclick: () => navigator.clipboard.writeText(text).then(() => toast(t('factsCopied')), () => toast(t('factsNotCopied'))) }, t('factsCopy')), el('pre', { class: 'facts-text' }, text)));
}
function renderCalc(c, m, res) {
  const s = m.scenarios[m.active];
  const it = res.items[m.active];
  const body = $('#calc-body');
  const rows = [];
  if (it?.ok) {
    const R = it.result;
    for (const p of m.periods) {
      const qs = R.quarters.slice(p.start, p.start + p.length);
      rows.push(el('tr', {}, el('td', {}, periodLabel(c, p)),
        el('td', { class: 'num' }, mill(sum(qs.map((x) => x.revenue)))),
        el('td', { class: 'num' }, mill(sum(qs.map((x) => x.netIncome)))),
        el('td', { class: 'num' }, mill(sum(qs.map((x) => x.pv))))));
    }
    const T = R.terminal;
    rows.push(el('tr', {}, el('td', {}, t('calcAfter', { period: periodLabel(c, m.periods.at(-1)) }),
      el('div', { class: 'small muted' }, t('calcAfterNote', { profit: mill(T.nextYearProfit), r: pct(T.ret, 1), g: pct(T.growth, 1) }))),
      el('td', {}), el('td', { class: 'num' }, mill(T.value)), el('td', { class: 'num' }, mill(T.pv))));
    if (R.cash) rows.push(el('tr', { id: 'calc-cash' }, el('td', {}, t('cashAtHand')), el('td', {}), el('td', {}), el('td', { class: 'num' }, mill(R.cash))));
    for (const x of m.other) if (x.n) rows.push(el('tr', { class: 'calc-other' }, el('td', {}, otherName(x)), el('td', {}), el('td', {}), el('td', { class: 'num' }, mill(x.n))));
    rows.push(el('tr', { class: 'total' }, el('td', {}, t('calcTotal')), el('td', {}), el('td', {}), el('td', { class: 'num' }, mill(R.equity))));
    rows.push(el('tr', { class: 'total' }, el('td', {}, t('calcPerShare', { shares: mill(R.shares) })), el('td', {}), el('td', {}), el('td', { class: 'num' }, money(R.perShare))));
    if (it.floored) rows.push(el('tr', { class: 'total', id: 'calc-floor' }, el('td', {}, t('calcFloor'), el('div', { class: 'small muted' }, t('calcFloorNote'))), el('td', {}), el('td', {}), el('td', { class: 'num' }, money(0))));
  }
  const weights = el('table', { class: 'calc' },
    el('thead', {}, el('tr', {}, el('th', {}, t('calcScenario')), el('th', {}, t('calcValue')), el('th', {}, t('weight')), el('th', {}, t('calcShare')))),
    el('tbody', {},
      m.scenarios.map((x, i) => el('tr', {}, el('td', {}, x.name),
        el('td', { class: 'num' }, res.items[i]?.ok ? money(res.items[i].perShare) : t('noValue')),
        el('td', { class: 'num' }, `${x.weight}%`),
        el('td', { class: 'num' }, pct(res.items[i]?.share ?? 0, 1)))),
      el('tr', { class: 'total' }, el('td', {}, t('calcFinal')), el('td', { class: 'num', id: 'calc-final' }, money(res.perShare)), el('td', {}), el('td', {}))));
  body.replaceChildren(
    el('p', { class: 'small muted' }, t('calcIntro', { name: s.name, currency: c.currency })),
    el('div', { class: 'calc-wrap' }, el('table', { class: 'calc' },
      el('thead', {}, el('tr', {}, el('th', {}, t('period')), el('th', {}, t('calcSales')), el('th', {}, t('calcProfit')), el('th', {}, t('calcPv')))),
      el('tbody', {}, rows))),
    it?.ok && !it.floored ? el('p', { class: 'small muted', style: 'margin-top:8px' }, t('terminalShareNote', { pct: pct(it.result.terminalShare, 0) })) : '',
    el('h3', { style: 'margin-top:12px' }, t('calcWeights')),
    el('div', { class: 'calc-wrap' }, weights));
}

// ---------- Method screen ----------
const LESSON_COMPANY = 'coca-cola';
/** The method, a part of About (decision 101). `renderLesson` fills its example once it is on the page. */
function methodPart() {
  const steps = t('methodSteps');
  return el('div', { class: 'two-col', id: 'about-method' },
      el('div', {},
        el('div', { class: 'card' }, el('h2', {}, t('methodTitle')), el('p', {}, t('methodIntro')), el('ol', { class: 'steps' }, steps.map((s) => el('li', {}, s)))),
        el('div', { class: 'card' }, el('h2', {}, t('formulaTitle')), el('div', { class: 'formula' }, t('formulaText')), el('p', { class: 'small muted', style: 'margin-top:8px' }, t('formulaLegend')),
          el('h3', { style: 'margin-top:12px' }, t('whyRule')), el('p', { class: 'small' }, t('whyRuleText'))),
        el('div', { class: 'card' }, el('h2', {}, t('variablesTitle')),
          el('dl', { class: 'vars' }, KEYS.flatMap((k) => [el('dt', {}, t(`inputs.${k}.label`)), el('dd', {}, t(`inputs.${k}.help`))]))),
        el('div', { class: 'card' }, el('h2', {}, t('reverseTitle')), el('p', { class: 'small' }, t('reverseText')))),
      el('div', {},
        el('div', { class: 'card', id: 'lesson' }),
        el('div', { class: 'card', id: 'about-middle' }, el('h2', {}, t('about.communityTitle')), el('p', {}, t('communityHow')), el('p', {}, t('about.community'))),
        el('div', { class: 'card' }, el('h2', {}, t('referencesTitle')),
          t('references').map((r) => el('div', { class: 'ref' }, el('cite', {}, r.title), el('div', { class: 'small' }, r.author), el('div', { class: 'small muted' }, r.note)))),
        el('p', { class: 'small muted' }, t('notAdvice'))));
}
function renderLesson() {
  const box = $('#lesson');
  if (!box) return;
  const c = state.companies[LESSON_COMPANY];
  const steps = t('lessonSteps');
  const i = state.lesson.step;
  const st = steps[i];
  const avg = eff(startingScenarios(c)[1]);
  const base = startBase(c);
  const v0 = valueScenario(base, avg);
  const out = el('p', { class: 'small' });
  const big = el('div', { class: 'lesson-val num' });
  const valLabel = el('output', { class: 'slider-val num' });
  const draw = () => {
    const d = state.lesson.shift;
    const v1 = valueScenario(base, shiftPath(avg, st.key, d / 100));
    valLabel.textContent = t('lessonShift', { delta: `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}` });
    big.textContent = v1.ok ? money(v1.perShare) : t('noValue');
    out.textContent = v1.ok ? fill(st.text, { v0: money(v0.perShare), v1: money(v1.perShare), pct: pctSigned(v1.perShare / v0.perShare - 1, 0) }) : v1.error.message;
  };
  const range = el('input', { type: 'range', id: 'lesson-range', min: -4, max: 4, step: 0.25, value: state.lesson.shift, 'aria-label': t(`inputs.${st.key}.label`),
    oninput: (e) => { state.lesson.shift = Number(e.target.value); draw(); } });
  const nav = (d) => () => { state.lesson.step = clamp(i + d, 0, steps.length - 1); state.lesson.shift = 0; renderLesson(); };
  box.replaceChildren(
    el('h2', {}, t('lessonTitle')),
    el('p', { class: 'small muted' }, t('lessonIntro', { company: c.name })),
    el('div', { class: 'small muted' }, t('lessonOf', { i: i + 1, n: steps.length })),
    el('h3', { style: 'margin-top:6px' }, st.title),
    big,
    el('div', { class: 'slider-head' }, el('label', { for: 'lesson-range' }, t(`inputs.${st.key}.label`)), valLabel),
    range, out,
    el('div', { class: 'row' },
      el('button', { class: 'btn ghost small', onclick: nav(-1), disabled: i === 0 }, t('lessonPrev')),
      el('button', { class: 'btn small', onclick: nav(1), disabled: i === steps.length - 1 }, t('lessonNext'))));
  draw();
}

// ---------- Publish screen ----------
function renderPublish() {
  const c = company(), m = model();
  // A return set as a spread either follows the government curve from day to day or keeps the curve of one day.
  const over = m.scenarios.filter((s) => s.retMode === 'spread');
  const heldOn = over.find((s) => s.rf)?.rfDate ?? state.treasury.date;
  const asPublished = (follows) => m.scenarios.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, ...(s.retMode === 'spread' && !follows ? { rf: [...curveOf(s)], rfDate: s.rf ? s.rfDate : state.treasury.date } : {}), path: clonePath(s.path) }));
  const follows = () => !!$('#curve-follows')?.checked;
  const res = weightedOf(c, m);
  const valueLines = (scens) => {
    const r = valueWeighted(baseOf(c, m), scens.map((s) => ({ weight: s.weight, path: eff(s) })));
    return [
      el('div', { class: 'vrow' }, el('strong', {}, stockLink(c)), el('span', { class: 'v num' }, rangeOrNone(r, scens))),
      el('p', { class: 'small muted' }, r.ok ? `${t('weightedLabel')} ${money(r.perShare)} · ` : '', scens.map((s, i) => t('scenarioLine', { name: s.name, value: r.ok && r.items[i]?.ok ? money(r.items[i].perShare) : t('noValue'), weight: `${s.weight}%` })).join(' · '))];
  };
  const shown = el('div', { id: 'publish-value' }, valueLines(asPublished(false)));
  const redraw = () => shown.replaceChildren(...valueLines(asPublished(follows())));
  const choice = (id, name, checked, title, note, onchange) => el('label', { class: 'choice' }, el('input', { type: 'radio', name, id, checked, onchange }), el('span', {}, el('strong', {}, title), el('span', { class: 'small muted' }, ` ${note}`)));
  // The reasons being written are kept in this browser too, so leaving the page loses none.
  const asked = [...REASONS, ...(cashChanged(c, m) ? ['cash'] : []), ...(otherKept(m).length ? ['other'] : [])], fields = {}, begun = store.get('reasons', {})[c.id] ?? {};
  const keepReasons = () => store.set('reasons', { ...store.get('reasons', {}), [c.id]: Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.value])) });
  const field = (id, label, ph) => { fields[id] = el('textarea', { id: `why-${id}`, rows: 2, placeholder: ph, maxlength: id === 'summary' ? '500' : '1500', oninput: keepReasons }); fields[id].value = begun[id] ?? ''; return el('div', { class: 'field' }, el('label', { for: `why-${id}` }, label), fields[id]); };
  const form = el('div', { class: 'card' },
    el('h1', {}, t('publishTitle')),
    el('p', { class: 'muted' }, t('publishIntro')),
    shown,
    KEYS.map((k) => field(k, t('whyLabel', { label: t(`inputs.${k}.label`).toLowerCase() }), t('whyPlaceholder'))),
    field('weights', t('whyWeights'), t('whyPlaceholder')),
    asked.includes('cash') ? field('cash', t(m.cash.n ? 'whyCash' : 'whyNoCash'), t('whyPlaceholder')) : null,
    asked.includes('other') ? field('other', t('whyOther', { list: otherKept(m).map(otherName).join(', ') }), t('whyOtherPlaceholder')) : null,
    field('mind', t('whyMind'), t('whyMindPlaceholder')),
    field('summary', t('summaryLabel'), t('summaryPlaceholder')),
    el('div', { class: 'field', role: 'radiogroup', 'aria-label': t('curveChoice'), id: 'curve-choice' },
      el('div', { class: 'choice-head' }, t('curveChoice')),
      over.length ? [
        choice('curve-fixed', 'curve', true, t('curveFixedTitle'), t('curveFixedNote', { date: shortDate(heldOn) }), redraw),
        choice('curve-follows', 'curve', false, t('curveFollowsTitle'), t('curveFollowsNote'), redraw),
        over.length < m.scenarios.length ? el('p', { class: 'small muted' }, t('curveSomeAbs')) : null,
      ] : el('p', { class: 'small muted' }, t('curveAbs'))),
    el('div', { class: 'field', role: 'radiogroup', 'aria-label': t('shareChoice'), onchange: () => { $('#publish-btn').textContent = t($('#share-no').checked ? 'keepButton' : 'publishButton'); } },
      el('div', { class: 'choice-head' }, t('shareChoice')),
      el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'share', id: 'share-yes', checked: true }), el('span', {}, el('strong', {}, t('shareYes')), el('span', { class: 'small muted' }, ` ${t('shareYesNote')}${signedIn() ? '' : ` ${t('shareNeedsX')}`}${c.id.startsWith('cik-') ? ` ${t('shareFound')}` : ''}`))),
      el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'share', id: 'share-no' }), el('span', {}, el('strong', {}, t('shareNo')), el('span', { class: 'small muted' }, ` ${t('shareNoNote')}`)))),
    el('button', {
      class: 'btn block', id: 'publish-btn', disabled: !res.ok,
      onclick: async (e) => {
        const btn = e.currentTarget, wanted = !$('#share-no').checked;
        // Others need at least the idea in a few words; for oneself, nothing is asked.
        if (wanted && !fields.summary.value.trim()) { toast(t('summaryFirst')); fields.summary.focus(); return; }
        const why = Object.fromEntries(asked.map((k) => [k, fields[k].value.trim()]));
        const before = state.published.find((v) => v.company === c.id), was = before && (before.value ?? valuationOf(before).perShare);
        const kept = {
          // A new version of the same analysis: the earlier ones stay, each with the figures and the price of its day (decision 061).
          ...(before ? { root: rootOf(before) } : {}), ...(was > 0 ? { was } : {}),
          value: res.perShare, price: c.marketPrice ?? null, priceLive: !!c.livePrice, market: marketView(c),
          base: { recent: c.quarters.slice(-4).map((x) => x.revenue), end: c.quarters.at(-1).end },
          id: `mine-${Date.now()}`, analyst: 'me', company: c.id, date: new Date().toISOString().slice(0, 10),
          lengths: [...m.lengths], shares: { ...m.shares }, cash: { ...m.cash }, other: otherKept(m), scenarios: asPublished(follows()),
          why, summary: fields.summary.value.trim(), shared: false, from: m.from,
        };
        let done = null;
        if (wanted && signedIn()) { btn.disabled = true; done = await sendWork(kept); btn.disabled = false; if (!done) return; } // why it failed has been said; the form stays
        else { state.published.unshift(kept); keepPublished(); }
        addStock(c.id);
        toast(t(done ? 'publishDone' : 'savedPrivate'));
        dropDraft(c.id);
        store.set('reasons', { ...store.get('reasons', {}), [c.id]: undefined });
        go('analysis', { id: (done ?? kept).id });
        if (done) openPost(done, true);
        else if (wanted) { store.set('publishAfter', kept.id); askSignIn('signInToPublish'); }
      },
    }, t('publishButton')));
  const mine = el('div', {}, el('div', { class: 'card', id: 'disagree' }), el('div', { class: 'card', id: 'checks' }), el('div', { class: 'card' }, el('h2', {}, t('myValuations')),
    state.published.length ? state.published.filter((v) => state.companies[v.company]).map((v) => valuationCard(v, { compact: true })) : el('p', { class: 'muted small' }, t('noValuations'))));
  $('#screen-publish').replaceChildren(el('div', { class: 'two-col' }, form, mine));
  // Beside the form: where this differs from what the market price says, and the checks, again at each change.
  const look = () => {
    const list = checksOf(c, m, asked.filter((k) => !fields[k].value.trim()));
    $('#disagree').replaceChildren(...disagreeView(marketView(c), summaryOf(m.scenarios, curveOf)));
    $('#checks').replaceChildren(el('h2', {}, t('checksTitle')), ...(list.length ? list.map((x) => el('div', { class: `check${x.stop ? ' stop' : ''}`, 'data-check': x.id }, el('span', { 'aria-hidden': 'true' }, x.stop ? '✕' : '!'), el('div', {}, checkWords(x)))) : [el('p', {}, t('checksFine'))]), el('p', { class: 'small muted' }, t('checksNote')));
    $('#publish-btn').disabled = !res.ok || list.some((x) => x.stop);
  };
  for (const k of asked) fields[k].addEventListener('input', look);
  look();
}

// ---------- Feed and analysts ----------
/** Everyone with a page: the analysts, and the readers who write in the chats. */
const people = () => [...state.social.analysts, ...(state.social.readers ?? [])];
const analyst = (id) => (id === 'me' ? { id: 'me', name: state.x ? `@${state.x.handle}` : t('you'), initials: state.x ? state.x.handle.slice(0, 2).toUpperCase() : 'ME', colour: '#A8792B' } : people().find((x) => x.id === id));
const allValuations = () => [...state.published, ...state.social.valuations].filter((v) => state.companies[v.company]).sort((x, y) => y.date.localeCompare(x.date));
const scenariosOf = (v) => v.scenarios.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, rf: s.rf, rfDate: s.rf ? s.rfDate ?? v.date : undefined, path: s.path ?? specPath(s) }));
const valuationOf = (v) => valueWeighted(baseOf(state.companies[v.company], v), scenariosOf(v).map((s) => ({ weight: s.weight, path: eff(s) })));

// ---------- Profile pictures (decision 096) ----------
/** The analysts with a drawn picture: an emblem of what each looks for, never a face, since none of them is a real person. */
const DRAWN = new Set(['nova', 'atlas', 'vesper', 'meridian', 'tangent']);
/** Which picture the person uses: the one they chose while it exists, else that of their X profile, else none. */
function myPictureUse() {
  const { use, own } = state.picture;
  if (use === 'none' || (use === 'own' && own)) return use;
  return state.x?.picture ? 'x' : 'none';
}
const pictureFor = (p) => (p.id === 'me' ? { x: state.x?.picture, own: state.picture.own, none: null }[myPictureUse()] : DRAWN.has(p.id) ? `pictures/${p.id}.svg` : p.picture ?? null);
/** The picture over the initials, which show while it loads and when it cannot be read. */
function pictureImg(p) {
  const src = pictureFor(p);
  return src ? el('img', { src, alt: '', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null;
}
function avatar(p) { return el('div', { class: 'avatar', style: `background:${p.colour}`, 'aria-hidden': 'true' }, p.initials, pictureImg(p)); }
/** A picture file, cut to a square from its middle and made small here, in the browser: nothing is sent, and what the file says of place and camera is dropped. */
async function squarePicture(file, size = 256) {
  const img = await createImageBitmap(file), side = Math.min(img.width, img.height), cv = el('canvas', { width: size, height: size }), g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return cv.toDataURL('image/jpeg', 0.88);
}
function setPicture(change) { state.picture = { ...state.picture, ...change }; store.set('picture', state.picture); if (signedIn()) tell({ do: 'picture', on: myPictureUse() !== 'none' }); renderAccount(); if (onSettings()) { $('#picture-card')?.replaceWith(pictureCard()); $('.profile-top .avatar')?.replaceWith(avatar(analyst('me'))); } }
/** Settings: the picture of the X profile, one's own, or the initials. */
function pictureCard() {
  const use = myPictureUse(), own = state.picture.own;
  const file = el('input', { type: 'file', id: 'picture-file', accept: 'image/png,image/jpeg,image/webp', hidden: true, onchange: async () => {
    const f = file.files[0];
    if (!f) return;
    try { setPicture({ use: 'own', own: await squarePicture(f) }); toast(t('pictureSaved')); } catch { toast(t('pictureBad')); }
  } });
  const pick = (id, on, words, fn) => el('button', { class: 'opt', id: `picture-${id}`, 'aria-pressed': String(on), onclick: fn }, words);
  const fromX = () => { if (state.x?.picture) setPicture({ use: 'x' }); else if (state.x) toast(t('pictureXAgain')); else openSignIn(); };
  return el('div', { class: 'card', id: 'picture-card' }, el('h2', {}, t('pictureTitle')),
    el('div', { class: 'picture-row' }, avatar(analyst('me')), el('div', {},
      el('div', { class: 'options', role: 'group', 'aria-label': t('pictureTitle') },
        pick('x', use === 'x', t('pictureX'), fromX),
        pick('own', use === 'own', t('pictureOwn'), () => (own && use !== 'own' ? setPicture({ use: 'own' }) : file.click())),
        pick('none', use === 'none', t('pictureNone'), () => setPicture({ use: 'none' }))),
      el('p', { class: 'small muted' }, t(state.x?.picture ? 'pictureTextX' : state.x ? 'pictureXAgain' : 'pictureTextOut')),
      own ? el('div', { class: 'row small' }, el('button', { class: 'link-btn', id: 'picture-change', onclick: () => file.click() }, t('pictureChange')), el('button', { class: 'link-btn', id: 'picture-remove', onclick: () => { if (window.confirm(t('pictureRemoveAsk'))) setPicture({ use: undefined, own: undefined }); } }, t('pictureRemove'))) : null, file)));
}
// Following is done on X (decision 033). A real analyst's button opens their profile on X, where the person confirms;
// an AI analyst has none, so that follow is only kept in this browser.
const followLabel = (on, id) => (on ? t('following') : analyst(id)?.ai ? t('followHere') : xWords('followOnX'));
/** Asks X, through the local server, whom the person signed in follows among these X names (decision 060). */
async function askX(names) {
  if (!state.x?.pass) return { error: 'signin' };
  return fetch(`${API}/api/x/follows?names=${encodeURIComponent(names.join(','))}`, { headers: { 'x-pass': state.x.pass } }).then((r) => r.json(), () => ({ error: 'refused' }));
}
// Back from X after "Follow on X": X says whether the follow was really made. Without an answer, the click counts, as before.
document.addEventListener('visibilitychange', async () => {
  const p = state.checkOnReturn;
  if (document.hidden || !p) return;
  state.checkOnReturn = null;
  const said = (await askX([p.x])).accounts?.[p.x.toLowerCase()];
  if (said?.following == null) return;
  if (said.following) state.follows.add(p.id); else state.follows.delete(p.id);
  if (signedIn()) tell({ do: 'follow', id: p.id, on: said.following });
  store.set('follows', [...state.follows]);
  for (const b of document.querySelectorAll(`[data-follow="${p.id}"]`)) { b.setAttribute('aria-pressed', String(said.following)); b.replaceChildren(...[followLabel(said.following)].flat()); }
});
/** To try it: any X name, and what X answers. Goes once the analysts have X accounts. */
function tryFollowCard() {
  const box = el('input', { type: 'text', id: 'x-name', placeholder: t('tryXName'), 'aria-label': t('tryXName'), autocomplete: 'off', maxlength: '16' }), said = el('p', { role: 'status', id: 'x-said' });
  const ask = async () => {
    const name = box.value.trim().replace(/^@/, '');
    if (!name) return;
    said.textContent = t('tryXAsking');
    const r = await askX([name]), a = r.accounts?.[name.toLowerCase()];
    said.textContent = r.error ? t(`tryXError.${r.error}`) : !a ? t('tryXNobody', { name }) : a.following == null ? t('tryXNoAnswer') : `${t(a.following ? 'tryXYes' : 'tryXNo', { name })}${a.followers == null ? '' : ` ${t('tryXFollowers', { n: a.followers.toLocaleString('en-US') })}`}`;
  };
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') ask(); });
  return el('div', { class: 'card', id: 'try-x' }, el('h2', {}, t('tryXTitle')), el('p', { class: 'small muted' }, t('tryXText')), el('div', { class: 'row' }, el('div', { style: 'flex:1' }, box), el('button', { class: 'btn small', onclick: ask }, t('tryXAsk'))), said);
}
function followBtn(id, after) {
  if (id === 'me') return null;
  const on = state.follows.has(id);
  return el('button', {
    class: 'btn small ghost', 'aria-pressed': String(on), 'data-follow': id,
    onclick: (e) => {
      const p = analyst(id);
      if (state.follows.has(id)) state.follows.delete(id);
      else {
        state.follows.add(id);
        if (p.x) { state.checkOnReturn = p; window.open(`https://x.com/intent/follow?screen_name=${encodeURIComponent(p.x)}`, '_blank', 'noopener'); }
        else toast(t('followAi', { name: p.name }));
      }
      store.set('follows', [...state.follows]);
      const now = state.follows.has(id);
      if (signedIn()) tell({ do: 'follow', id, on: now });
      for (const b of document.querySelectorAll(`[data-follow="${id}"]`)) { b.setAttribute('aria-pressed', String(now)); b.replaceChildren(...[followLabel(now, id)].flat()); }
      e.currentTarget.blur();
      after?.(now);
    },
  }, followLabel(on, id));
}
/** Stars of an analysis: the average of its readers and your own. */
function stars(v) {
  const mine = state.ratings[v.id] ?? 0, r = votesOn(v);
  return el('div', { class: 'stars', 'data-rate': v.id },
    el('span', { class: 'num' }, el('strong', {}, r.count ? r.average.toFixed(1) : '–'), el('span', { class: 'small muted' }, ` ${t('ratingsCount', { n: r.count.toLocaleString('en-US') })}`)),
    el('span', { role: 'group', 'aria-label': t('yourRating') }, [1, 2, 3, 4, 5].map((i) => el('button', { class: `star${i <= mine ? ' on' : ''}`, 'aria-label': t('starN', { n: i }), 'aria-pressed': String(i === mine),
      onclick: () => { if (!signedIn()) { askSignIn('signInToMark'); return; } tell({ do: 'star', id: v.id, n: mine === i ? 0 : i }); if (mine === i) delete state.ratings[v.id]; else state.ratings[v.id] = i; store.set('analysisRatings', state.ratings); for (const n of document.querySelectorAll(`[data-rate="${v.id}"]`)) n.replaceWith(stars(v)); } }, '★'))),
    el('span', { class: 'small muted' }, mine ? t('yourRatingIs', { n: mine }) : t('rateThem')));
}
/** Stars and votes of an analysis, your own vote included. */
function votesOn(v) {
  const mine = state.ratings[v.id] ?? 0, r = v.ratings ?? { average: 0, count: 0 }, count = r.count + (mine ? 1 : 0);
  return { count, average: count ? (r.average * r.count + mine) / count : 0 };
}
/** An analyst's stars: the average of those of their analyses, each vote counting once (decision 048). */
function ratingsOf(p) {
  const rs = allValuations().filter((v) => v.analyst === p.id).map(votesOn), count = sum(rs.map((r) => r.count));
  return { count, average: count ? sum(rs.map((r) => r.average * r.count)) / count : 0 };
}
const nAnalysts = (n) => t(n === 1 ? 'analyst1' : 'analystsN', { n });
/**
 * The analysts' middle value of a stock (decisions 033 and 077): each analyst's latest valuation, each counting once
 * (decision 078); the main analyst is the best and most rated. Your own valuations stay out of it.
 */
function consensus(id) {
  const xs = latestOfEach(state.social.valuations, id).map((v) => { const r = valuationOf(v); return { v, r, range: rangeOfValues(r, v.scenarios) }; }).filter((x) => x.r.ok);
  const avg = analystsMiddle(xs.map((x) => ({ id: x.v.analyst, value: x.r.perShare, ratings: votesOn(x.v) })));
  if (!avg) return { n: xs.length, xs };
  return { n: xs.length, xs, value: avg.value, main: analyst(avg.main), date: xs.map((x) => x.v.date).sort().at(-1), lo: Math.min(...xs.map((x) => x.range.lo)), hi: Math.max(...xs.map((x) => x.range.hi)) };
}
function valuationCard(v, { compact = false, stockFirst = false } = {}) {
  const p = analyst(v.analyst);
  const c = state.companies[v.company];
  const r = valuationOf(v);
  const g = r.ok && c.marketPrice ? gap(r.perShare, c.marketPrice) : null;
  return el('div', { class: compact ? 'hyp' : 'card' },
    compact || stockFirst ? null : el('div', { class: 'person' }, avatar(p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, analystLink(p)), el('div', { class: 'small muted' }, t('updated', { date: shortDate(v.date) }))), followBtn(p.id)),
    el('div', { class: 'vrow' }, el('strong', {}, stockFirst ? el('button', { class: 'link-btn stock-name', onclick: () => openCompany(c.id) }, c.name) : stockLink(c), el('span', { class: 'muted small' }, ` ${c.ticker}`), v.shared === false ? el('span', { class: 'tag' }, t('privateTag')) : null),
      el('span', {}, el('span', { class: 'v num' }, rangeOrNone(r, v.scenarios)),
        g != null ? el('span', { class: 'small muted num' }, ` ${t('weightedVs', { v: money(r.perShare), gap: pctSigned(g, 0), price: priceWords(c) })}`) : null)),
    el('div', { class: 'small muted num' }, v.scenarios.map((s, i) => t('scenarioLine', { name: s.name, value: r.ok && r.items[i]?.ok ? money(r.items[i].perShare) : t('noValue'), weight: `${s.weight}%` })).join(' · ')),
    stockFirst ? el('div', { class: 'small muted' }, t('byLine', { name: p.name, date: shortDate(v.date) })) : null,
    v.scenarios.some((s) => s.retMode === 'spread') ? el('div', { class: 'small muted', 'data-curve-words': v.id }, curveWords(scenariosOf(v))) : null,
    v.summary ? el('p', { class: 'quote', style: 'margin-top:8px' }, v.summary) : null,
    el('div', { class: 'row', style: 'margin-top:8px' },
      el('button', { class: 'btn small', onclick: () => openValuation(v) }, t('open')),
      stockFirst ? stockBtn(c.id) : null,
      p.id === 'me' && v.shared !== false && r.ok ? shareOnX(v) : null,
      compact ? null : el('button', { class: 'btn small ghost', onclick: () => openValuation(v, true) }, `${t('discuss')} (${postsOn(v).length})`),));
}

const openValuation = (v, toChat = false) => { closeSheet(); go('analysis', { id: v.id }); if (toChat) setTimeout(() => $('#talk')?.scrollIntoView({ block: 'start' }), 30); };

// ---------- Tables one can sort ----------
const sorts = {};
/**
 * cols: { key, label, by: (row) => what it sorts by, cell: (row) => what it shows, text, wide }. `text` columns first
 * sort upwards; `wide` ones are left out on a phone. `first` rows stay on top, outside the order.
 */
function sortTable(id, cols, rows, { sort, open, first = [] }) {
  if (!cols.some((x) => x.key === sorts[id]?.key)) sorts[id] = { ...sort }; // a column may have gone since
  const now = sorts[id], col = cols.find((x) => x.key === now.key);
  const order = (a, b) => { const x = col.by(a), y = col.by(b); return x == null || y == null ? (x == null) - (y == null) : (typeof x === 'string' ? x.localeCompare(y) : x - y) * now.dir; };
  const again = (x) => { sorts[id] = { key: x.key, dir: now.key === x.key ? -now.dir : x.text ? 1 : -1 }; const next = sortTable(id, cols, rows, { sort, open, first }); node.replaceWith(next); next.querySelector(`[data-sort="${x.key}"]`).focus(); };
  const line = (r, own) => el('tr', { class: own ? 'go own' : 'go', tabindex: '0', onclick: () => open(r), onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(r); } }, cols.map((x) => el('td', { class: [x.wide && 'wide', x.left && 'left'].filter(Boolean).join(' ') || null }, x.cell(r))));
  const node = el('div', { class: 'calc-wrap' }, el('table', { class: 'rank num sortable', id },
    el('thead', {}, el('tr', {}, cols.map((x) => el('th', { class: [x.wide && 'wide', x.left && 'left'].filter(Boolean).join(' ') || null, 'aria-sort': x.key === now.key ? (now.dir > 0 ? 'ascending' : 'descending') : 'none' },
      el('button', { class: 'sort', 'data-sort': x.key, onclick: () => again(x) }, x.label, el('span', { 'aria-hidden': 'true' }, x.key === now.key ? (now.dir > 0 ? ' ↑' : ' ↓') : '')))))),
    el('tbody', {}, first.map((r) => line(r, true)), [...rows].sort(order).map((r) => line(r)))));
  return node;
}

// ---------- What the pages share ----------
const analystLink = (p) => (p.id === 'me' ? p.name : el('button', { class: 'link-btn plain', onclick: (e) => { e.stopPropagation(); go('analyst', { id: p.id }); } }, p.name));
const aiTag = (p) => (p.ai ? el('span', { class: 'tag' }, t('aiTag')) : null);
const starsText = (r) => { return r.count ? [`${r.average.toFixed(1)} ★`, el('div', { class: 'small muted' }, t('votes', { n: r.count.toLocaleString('en-US') }))] : '–'; };
const stockLink = (c) => el('button', { class: 'link-btn plain', onclick: () => openCompany(c.id) }, c.name);
const backTo = (c) => el('button', { class: 'link-btn back', onclick: () => openCompany(c.id) }, `‹ ${c.name}`);
const starsLine = (r) => el('p', { class: 'small stars-line num' }, r.count ? [el('span', { class: 'gold', 'aria-hidden': 'true' }, '★ '), el('strong', {}, r.average.toFixed(1)), el('span', { class: 'muted' }, ` ${t('ratingsCount', { n: r.count.toLocaleString('en-US') })}`)] : t('noVotes'));
/** Where a value stands against the market price: the mark in the middle is the price, the bar runs to the value, up to 50% away. */
function gapMeter(g, c, value) {
  if (g == null) return '–';
  const side = Math.min(0.5, Math.abs(g)) * 100, at = Math.abs(g) < 0.005 ? '' : g < 0 ? ' below' : ' above';
  return withTip(el('div', { class: `meter${at}` }, el('strong', {}, gapWords(g)),
    el('span', { class: 'm-track', 'aria-hidden': 'true' }, el('span', { class: 'm-fill', style: g < 0 ? `right:50%;width:${side}%` : `left:50%;width:${side}%` }), el('span', { class: 'm-mid' }))), t('meterTip', { price: money(c.marketPrice), value: money(value) }));
}
/** How much the day's move of the price changed that distance, in points. */
function gapMove(c, value) {
  const ch = changeOf(c);
  if (ch == null || !(value > 0) || !c.marketPrice) return null;
  return marketGap(c.marketPrice, value) - marketGap(c.marketPrice / (1 + ch), value);
}
const gapMoveWords = (d) => (d == null ? '' : Math.abs(d) < 0.0005 ? t('gapSteady') : t('gapMove', { d: `${d > 0 ? '+' : '−'}${(Math.abs(d) * 100).toFixed(1)}` }));
const analysisOf = (id) => allValuations().find((v) => v.id === id);
function startedFrom(from) {
  if (!from) return '';
  const words = t('startedFrom', { name: from.name, date: shortDate(from.date) }), v = analysisOf(from.id);
  return v ? el('button', { class: 'link-btn', onclick: () => openValuation(v) }, words) : words;
}
/** A published analysis as a model the graphs and the comparison can read. */
const modelOf = (v) => Object.assign(newModel(state.companies[v.company], { lengths: v.lengths ?? (v.plan || v.scenarios[0]?.path ? undefined : SPEC_LENGTHS), plan: v.plan, shares: v.shares, cash: v.cash, other: v.other, scenarios: scenariosOf(v).map((s) => ({ ...s, path: clonePath(s.path) })) }), { date: v.date, base: v.base });
/** One line of a table for an analysis: its value, the price against it, and what it assumes over the first 10 years. */
function lineOf(v) {
  const c = state.companies[v.company], r = valuationOf(v), value = r.ok ? r.perShare : null;
  return { v, c, p: analyst(v.analyst), value, range: r.ok ? rangeOfValues(r, v.scenarios) : null, gap: value != null && c.marketPrice ? marketGap(c.marketPrice, value) : null, view: viewOf(scenariosOf(v)) };
}
const viewCols = () => [
  { key: 'value', label: t('colValue'), by: (x) => x.value, cell: (x) => (x.value == null ? t('noValue') : [el('strong', {}, money(x.value)), x.range && !x.range.single ? el('div', { class: 'small muted' }, rangeText(x.range)) : null]) },
  { key: 'gap', label: t('rankGap'), by: (x) => x.gap, cell: (x) => (x.c.marketPrice ? gapMeter(x.gap, x.c, x.value) : noPrice()) },
  { key: 'growth', label: t('colGrowth'), wide: true, by: (x) => x.view.growth, cell: (x) => signedPct(x.view.growth) },
  { key: 'margin', label: t('compareCash'), wide: true, by: (x) => x.view.margin, cell: (x) => signedPct(x.view.margin) },
  { key: 'spread', label: t('colReturn'), wide: true, by: (x) => x.view.spread, cell: (x) => signedPct(x.view.spread) },
  { key: 'date', label: t('colUpdated'), wide: true, by: (x) => x.v.date, cell: (x) => shortDate(x.v.date) },
];
/** The graphs of an analysis, to read: the same as where one works, without the controls. */
function stillGraphs(c, m, { title, mine, implies = true, notes = [] }) {
  const chart = el('div', { class: 'chart' }), split = el('div', { class: 'value-split' }), bar = el('div', { class: 'period-bar' }), strips = el('div', { class: 'strips still' }), figures = el('div', { class: 'calc-wrap' });
  // The first lines are always there; the rest on demand.
  const FIRST = 5, more = m.periods.length > FIRST ? el('button', { class: 'btn small ghost more', 'aria-expanded': 'false', onclick: () => { all = !all; more.textContent = t(all ? 'showLess' : 'showMore'); more.setAttribute('aria-expanded', String(all)); draw(); } }, t('showMore')) : null;
  let all = false;
  const by = el('p', { class: 'small muted' });
  const draw = () => {
    const s = m.scenarios[m.active], total = eff(s);
    drawMoney(chart, c, m, s);
    drawStrips(strips, c, m, s, { bar, still: true, mine, implies });
    drawSplit(split, c, m, s);
    // In dollars too: a quarter's amount, a year's total, and over several years the average of a year; at today's worth when the graph is.
    const today = state.chartMode === 'today', worth = discounts(s, sinceQuarter(c, m)), flows = forecastQuarters(c, s, horizonOf(m.periods));
    const amount = (p, k) => { const xs = flows.slice(p.start, p.start + p.length).map((d) => d[k] * (today ? worth[d.q] : 1)); return sum(xs) / Math.max(1, xs.length / 4); };
    by.textContent = t(today ? 'figuresNoteToday' : 'figuresNote');
    figures.replaceChildren(el('table', { class: 'calc' },
      el('thead', {}, el('tr', {}, el('th', {}, t('period')), el('th', { class: 'num' }, t('chartSales')), el('th', { class: 'num' }, t('inputs.growth.label')), el('th', { class: 'num' }, t('finCash')), el('th', { class: 'num' }, t('inputs.margin.label')), el('th', { class: 'num' }, t('inputs.ret.label')))),
      el('tbody', {}, (all ? m.periods : m.periods.slice(0, FIRST)).map((p) => el('tr', {}, el('td', {}, periodName(c, m, p)), ['sales', 'growth', 'profit', 'margin', 'ret'].map((k) => (KEYS.includes(k) ? numCell(mean(total[k].slice(p.start, p.start + p.length))) : el('td', { class: 'num' }, bigMoney(amount(p, k))))))))));
  };
  const node = el('div', { class: 'card' },
    el('div', { class: 'card-head' }, el('h2', {}, title),
      m.scenarios.length > 1 ? el('label', { class: 'small' }, t('showScenario'), ' ', el('select', { onchange: (e) => { m.active = Number(e.target.value); draw(); } }, m.scenarios.map((s, i) => el('option', { value: i, selected: i === m.active }, `${s.name} (${s.weight}%)`)))) : null),
    notes.map((n) => el('p', { class: 'small muted' }, n)),
    el('div', { class: 'graph-head' }, el('strong', {}, t('chartTitle')), graphTabs(draw)),
    chart, graphLegend(), el('div', { class: 'play-scroll' }, bar, strips), split,
    el('section', { class: 'by-period' }, el('h3', {}, t('figuresByPeriod')), by, figures, more));
  redrawPage = draw;
  return { node, draw };
}

// ---------- The list of stocks, on Home ----------
/** Sales of the last 12 months: the order of the stocks while there is no price, so no market cap. */
const yearSales = (c) => sum(c.quarters.slice(-4).map((q) => q.revenue));
const capOf = (c) => (c.marketPrice > 0 ? c.marketPrice * c.latest.shares : null);
/** The last 12 reported quarters of sales, as a small line. */
function salesLine(c) {
  const xs = c.quarters.map((q) => q.revenue), lo = Math.min(...xs), hi = Math.max(...xs), W = 104, H = 30;
  const sv = svg('svg', { class: 'spark', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': t('sparkAria', { name: c.name, a: bigMoney(xs[0]), b: bigMoney(xs.at(-1)) }) });
  sv.append(svg('polyline', { points: xs.map((v, i) => `${(2 + (i * (W - 4)) / (xs.length - 1)).toFixed(1)},${(H - 3 - ((v - lo) / (hi - lo || 1)) * (H - 6)).toFixed(1)}`).join(' ') }));
  return sv;
}
/** Every stock the analysts cover, the largest company first; the same for every visitor (decision 055). */
function stocksCard() {
  const f = state.stocksFilter ??= { group: '' }, redraw = () => card.replaceWith(stocksCard());
  const all = state.order.map((id) => { const c = state.companies[id], k = consensus(id), top = [...k.xs].sort((a, b) => analystWeight(votesOn(b.v)) - analystWeight(votesOn(a.v))); return { id, c, k, top, last: reviewChange(k), cap: capOf(c), group: levelsOf(c)?.[1]?.name ?? null, gap: k.value != null && c.marketPrice ? marketGap(c.marketPrice, k.value) : null }; })
    .filter((x) => x.k.n).sort((a, b) => (b.cap ?? -1) - (a.cap ?? -1) || yearSales(b.c) - yearSales(a.c)).map((x, i) => ({ ...x, rank: i + 1 }));
  const some = all.some((x) => x.c.marketPrice);
  const rows = all.filter((x) => !f.group || x.group === f.group);
  const to = (v) => (e) => { e.stopPropagation(); openValuation(v); };
  const face = (y) => { const p = analyst(y.v.analyst); return el('button', { class: 'face', style: `background:${p.colour}`, title: `${p.name}: ${money(y.r.perShare)}`, 'aria-label': `${p.name}: ${money(y.r.perShare)}`, onclick: to(y.v) }, p.initials, pictureImg(p)); };
  const card = el('div', { class: 'card', id: 'all-stocks' },
    el('div', { class: 'card-head' }, el('h2', {}, t('stocksTitle')),
      el('div', { class: 'filters' }, el('select', { 'aria-label': t('compareIndustry'), onchange: (e) => { f.group = e.target.value; redraw(); } }, el('option', { value: '' }, t('allIndustries')), [...new Set(all.map((x) => x.group).filter(Boolean))].sort().map((g) => el('option', { value: g, selected: g === f.group }, g))))),
    el('p', { class: 'small muted' }, t(all.some((x) => x.cap != null) ? 'stocksNote' : 'stocksNoteNoPrice')), priceCall(),
    rows.length ? sortTable('stocks-table', [
      { key: 'rank', label: '#', text: true, wide: true, by: (x) => x.rank, cell: (x) => el('span', { class: 'muted' }, String(x.rank)) },
      { key: 'name', label: t('rankStock'), text: true, left: true, by: (x) => x.c.name, cell: (x) => [el('strong', {}, x.c.name), el('div', { class: 'small muted' }, x.c.ticker)] },
      { key: 'price', label: t('colPrice'), by: (x) => x.c.marketPrice, cell: (x) => (x.c.marketPrice ? [money(x.c.marketPrice), el('div', { class: 'small' }, changeTag(x.c))] : noPrice()) },
      { key: 'cap', label: t('colCap'), wide: true, by: (x) => x.cap, cell: (x) => (x.cap == null ? '–' : bigMoney(x.cap)) },
      { key: 'value', label: t('communityValue'), wide: some, by: (x) => x.k.value, cell: (x) => (x.k.value == null ? '–' : [el('strong', {}, money(x.k.value)), el('div', { class: 'small muted' }, nAnalysts(x.k.n))]) },
      { key: 'gap', label: t('rankGap'), by: (x) => x.gap, cell: (x) => (!x.c.marketPrice ? noPrice() : [gapMeter(x.gap, x.c, x.k.value), el('div', { class: 'small muted' }, gapMoveWords(gapMove(x.c, x.k.value)))]) },
      { key: 'top', label: t('colTop'), text: true, left: true, wide: !some, by: (x) => analystWeight(votesOn(x.top[0].v)), cell: (x) => el('div', { class: 'faces' }, x.top.slice(0, votesOn(x.top[0].v).count ? 3 : 5).map(face), !votesOn(x.top[0].v).count ? null : el('span', { class: 'wide' }, el('button', { class: 'link-btn plain', onclick: to(x.top[0].v) }, analyst(x.top[0].v.analyst).name), el('div', { class: 'small muted' }, `★ ${votesOn(x.top[0].v).average.toFixed(1)}`))) },
      { key: 'last', label: t('lastReview'), wide: true, left: true, by: (x) => x.last?.date, cell: (x) => (x.last ? [`${x.last.who.name}, ${dayMonth(x.last.date)}`, el('div', { class: 'small muted' }, x.last.change == null ? t('firstReview') : t('movedAverage', { d: pctSigned(x.last.change, 1) }))] : '–') },
    ].filter((k) => some || k.key !== 'cap'), rows, { sort: { key: some ? 'cap' : 'rank', dir: some ? -1 : 1 }, open: (x) => openCompany(x.id) }) : el('p', { class: 'muted' }, t('rankNone')));
  return card;
}

// ---------- A stock: facts, the same for everyone ----------
/** Where the reader stands on a stock: a draft to continue, an analysis published, or nothing yet. */
function myWorkBtn(c) {
  const draft = store.get('drafts', {})[c.id], done = state.published.find((v) => v.company === c.id);
  return el('button', { class: 'btn', id: 'my-work-btn', onclick: () => (!draft && done ? openValuation(done) : go('value', { id: c.id })) }, t(draft ? 'continueDraft' : done ? 'openMine' : 'createMine'));
}
function renderStock() {
  const c = company(), k = consensus(c.id), lines = reviewsOf(c.id).map(lineOf), others = lines.filter((x) => x.p.id !== 'me');
  const m = newModel(c), priced = c.marketPrice > 0, g = k.value != null && priced ? marketGap(c.marketPrice, k.value) : null;
  const drop = growthPoint(baseOf(c, m), forEngine(m)), hard = drop != null && drop > HARD_TO_VALUE;
  const graphs = stillGraphs(c, m, { title: t(priced ? 'atPriceTitle' : 'atReturnTitle'), mine: 'stripHere', implies: false, notes: [t('atPriceNote')] });
  const guidance = el('div', { class: 'card', id: 'guidance-card' }), compare = el('div', { class: 'card', id: 'compare-card' });
  $('#screen-stock').replaceChildren(
    el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, c.name, el('span', { class: 'muted' }, ` ${c.ticker}`)), stockBtn(c.id), myWorkBtn(c), el('button', { class: 'btn small ghost', id: 'facts-btn', onclick: () => openFacts(c) }, t('factsBtn'))),
    classLine(c) ?? '',
    el('div', { class: 'card value-card' }, el('div', { class: 'res-cols' }, marketCol(c, c.latest.shares),
      el('div', { class: 'res-col yours' },
        el('div', { class: 'label' }, t('communityValue')),
        k.value == null ? el('div', { class: 'res-sub' }, t('reviewsEmpty', { name: c.name })) : [
          el('div', { class: 'res-big num', id: 'community' }, money(k.value)),
          el('div', { class: 'res-sub num' }, t('consensusLine', { who: nAnalysts(k.n), lo: money(k.lo), hi: money(k.hi) })),
          g == null ? null : el('div', { class: 'res-sub num' }, el('strong', {}, gapTextOf(g)), ` (${gapMoveWords(gapMove(c, k.value))})`.replace(' ()', ''))]))),
    hard ? el('div', { class: 'card', id: 'hard-card' }, el('strong', {}, t('hardTitle')), ' ', t('hardNote', { name: c.name, drop: pct(drop, 0) }), facts(c).ttmMargin < 0 ? ` ${t('hardLoss')}` : '') : '',
    el('div', { class: 'card key-facts', id: 'key-facts' },
      figure(t('colGrowthPast'), signedPct(facts(c).ttmGrowth)), figure(t('colMarginPast'), signedPct(facts(c).ttmMargin)), facts(c).cashMargin == null ? null : figure(t('colCashPast'), signedPct(facts(c).cashMargin)), figure(t('colSalesLine'), salesLine(c))),
    el('div', { class: 'card', id: 'analysts-card' },
      el('div', { class: 'card-head' }, el('h2', {}, t('reviewsTitle', { name: c.name })), null),
      lines.length ? [priceCall(), sortTable('stock-analysts', [
        { key: 'name', label: t('colAnalyst'), text: true, by: (x) => x.p.name, cell: (x) => [el('strong', {}, x.p.name), el('div', { class: 'under-tag' }, aiTag(x.p))] },
        { key: 'popular', label: t('colPopular'), by: (x) => analystWeight(votesOn(x.v)), cell: (x) => starsText(votesOn(x.v)) },
        ...viewCols()], others, { sort: { key: 'popular', dir: -1 }, open: (x) => openValuation(x.v), first: lines.filter((x) => x.p.id === 'me') }),
      el('p', { class: 'small muted', style: 'margin-top:8px' }, t('analystsNote'))] : el('p', { class: 'muted' }, t('reviewsEmpty', { name: c.name }))),
    talkCard({ kind: 'stock', id: c.id }),
    graphs.node,
    financialsCard(c), guidance, compare);
  graphs.draw();
  renderGuidance(c, guidance);
  renderCompare(c, m, compare, t(priced ? 'atPriceShort' : 'atReturnShort'));
}

// ---------- An analysis, to read ----------
/** Copies an analysis into the reader's own draft. What they were working on stays one Undo away. */
function makeMine(v) {
  const c = state.companies[v.company], old = state.models[c.id], m = Object.assign(modelOf(v), { date: undefined, base: undefined }), r = weightedOf(c, m);
  const kept = old && planKey(old) !== old.start?.key ? [planKey(old)] : [];
  m.past = { key: planKey(m), value: r.ok ? r.perShare : null, stack: kept };
  // Worked on again, it is valued as of today, on the latest reported quarters: no date and no base are kept.
  m.from = v.analyst === 'me' ? v.from : { id: v.id, name: analyst(v.analyst).name, date: v.date };
  state.models[c.id] = m;
  keepDraft(c, m);
  go('value', { id: c.id });
  toast(t(kept.length ? 'madeMineUndo' : 'madeMine'));
}
// ---------- The chat: general on Home, one for each stock, one for each analysis (decision 058) ----------
const isReader = (p) => p.id !== 'me' && !state.social.analysts.includes(p);
const allPosts = () => [...state.social.posts, ...state.posts]; // the second ones were written before there was a shared place, in this browser only
// A discussion belongs to all versions of an analysis: its place is named after the first one, and leads to the latest shared.
const publicAnalysis = (id) => allValuations().find((v) => rootOf(v) === id && v.shared !== false) ?? null;
const tickers = () => Object.fromEntries(state.order.map((id) => [state.companies[id].ticker, id]));
/** Every conversation anyone can read; those on a private or unknown analysis are left out. */
const talks = () => threads(allPosts()).filter((g) => { const [kind, id] = (g.root.re ?? '').split(':'); return kind === 'analysis' ? publicAnalysis(id) : kind === 'stock' ? state.companies[id] : true; });
const postsOn = (v) => talks().filter((g) => g.root.re === `analysis:${rootOf(v)}`).flatMap((g) => [g.root, ...g.replies]);
/** A published analysis stands in the chats as a post of its own. */
function analysisPosts() {
  const now = new Date().toISOString();
  return sharedAnalyses().map((v) => { const at = v.at ?? `${v.date}T12:00:00.000Z`, root = { id: `a-${v.id}`, who: v.analyst, at: at > now ? now : at, re: `analysis:${rootOf(v)}`, v, likes: likesOf(`a-${v.id}`) }; return { root, replies: [], last: root.at }; });
}
/** The conversations of a room: { kind: 'all' | 'stock' | 'analysis', id }. */
function roomTalks(room, only = 'all') {
  const how = { companyOfAnalysis: (id) => publicAnalysis(id)?.company, byTicker: tickers() };
  if (room.kind === 'analysis') return talks().filter((g) => g.root.re === `analysis:${room.id}`);
  const list = [...talks(), ...analysisPosts()];
  if (room.kind === 'stock') return list.filter((g) => (g.root.v ? g.root.v.company === room.id : stocksOf(g, how).has(room.id)));
  if (only === 'followed') return list.filter((g) => [g.root, ...g.replies].some((p) => state.follows.has(p.who)));
  return list.filter((g) => only === 'all' || (g.root.v ? 'analysis' : g.root.re?.split(':')[0] ?? 'general') === only);
}
function sinceWords(at) {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60000));
  return min < 1 ? t('justNow') : min < 60 ? t('minutesAgo', { n: min }) : min < 1440 ? t('hoursAgo', { n: Math.floor(min / 60) }) : min < 10080 ? t('daysShort', { n: Math.floor(min / 1440) }) : dayMonth(at.slice(0, 10));
}
const marked = (text) => pieces(text, Object.keys(tickers())).map((x) => (x.ticker ? el('button', { class: 'link-btn cash', onclick: () => openCompany(tickers()[x.ticker]) }, `$${x.ticker}`) : x.text));
/** Where a post was written, said unless one is already there. */
function placeOf(post, room) {
  const [kind, id] = (post.re ?? '').split(':');
  if (!kind || post.v || (room && room.kind === kind && room.id === id)) return null;
  if (kind === 'stock') return [t('inStock'), ' ', stockLink(state.companies[id])];
  const v = publicAnalysis(id);
  return [t('onAnalysis'), ' ', el('button', { class: 'link-btn plain', onclick: () => openValuation(v) }, t('searchAnalysis', { stock: state.companies[v.company].name, name: analyst(v.analyst).name }))];
}
function likeBtn(post) {
  const on = state.likes.has(post.id), n = (post.likes ?? 0) + (on ? 1 : 0);
  return el('button', { class: 'act', 'data-like': post.id, 'aria-pressed': String(on), 'aria-label': t('likeN', { n }), onclick: () => {
    if (!signedIn()) { askSignIn('signInToMark'); return; }
    tell({ do: 'like', id: post.id, on: !on });
    if (state.likes.has(post.id)) state.likes.delete(post.id); else state.likes.add(post.id);
    store.set('likes', [...state.likes]);
    for (const b of document.querySelectorAll(`[data-like="${post.id}"]`)) b.replaceWith(likeBtn(post));
  } }, on ? '♥' : '♡', el('span', { class: 'num' }, ` ${n}`));
}
/** The box one writes in, for a person signed in. `where`: { re, to }; `after` once the server has kept it. */
function writeBox(label, where, after, { small = false } = {}) {
  const box = el('textarea', { rows: small ? '1' : '2', maxlength: '500', placeholder: label, 'aria-label': label });
  if (!signedIn()) return el('div', { class: 'write-ask' }, el('span', { class: 'muted' }, t('signInToWrite')), el('button', { class: 'btn small x-btn', onclick: openSignIn }, xWords('signInX')));
  // The text stays in the box until the server has it.
  const go = async () => { const text = box.value.trim(); if (!text || box.disabled) return; box.disabled = button.disabled = true; const ok = await sendPost(text, where); box.disabled = button.disabled = false; if (ok) { box.value = ''; after(); } else box.focus(); };
  const button = el('button', { class: 'btn small', onclick: go }, t(small ? 'reply' : 'post'));
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go(); });
  return el('div', { class: 'write' }, avatar(analyst('me')), box, button);
}
function postView(post, { room = null, extra = null, context = null } = {}) {
  if (post.gone) return el('div', { class: 'post gone', 'data-post': post.id }, el('p', { class: 'small muted' }, t('postGone')));
  const p = analyst(post.who), v = post.v, place = placeOf(post, room), x = v && lineOf(v), mv = v && moveOf(v, x.value);
  return el('div', { class: 'post', 'data-post': post.id }, avatar(p), el('div', { class: 'post-body' },
    el('div', { class: 'post-head' }, el('strong', {}, analystLink(p)), ' ', aiTag(p), isReader(p) || p.ai || p.id === 'me' ? null : el('span', { class: 'tag' }, t('colAnalyst')),
      el('span', { class: 'small muted' }, place, place ? ' · ' : '', sinceWords(post.at)), !v && !post.shared ? el('span', { class: 'tag' }, t('privateTag')) : null),
    context,
    v ? el('div', { class: 'post-work' },
      el('div', { class: 'num' }, t(`did.${mv.key}`), ' ', stockLink(x.c), mv.change == null ? (x.value == null ? '' : [' ', el('strong', {}, money(x.value))]) : [` ${t('fromTo', { a: money(v.was), b: money(x.value) })} `, el('strong', {}, pctSigned(mv.change, 0))]),
      v.summary ? el('p', { class: 'quote' }, v.summary) : null, x.gap == null ? null : el('div', { class: 'row' }, el('span', { class: 'small muted' }, t('rankGap')), gapMeter(x.gap, x.c, x.value)))
      : el('p', {}, marked(post.text)),
    el('div', { class: 'acts' }, likeBtn(post), v ? [el('button', { class: 'act', onclick: () => openValuation(v) }, t('readIt')), room?.kind === 'analysis' ? null : el('button', { class: 'act', onclick: () => openValuation(v, true) }, `${t('discuss')} (${postsOn(v).length})`)] : null, extra, v ? null : careActs('post', post.id, p, !post.shared))));
}
/** One conversation: the first post, the last answers, and the box to answer. */
function threadView(g, room, again) {
  const node = el('div', { class: 'thread', 'data-thread': g.root.id });
  let all = room.kind === 'analysis';
  const answerBtn = (p) => (p.gone || !p.shared ? null : el('button', { class: 'act', 'data-reply': p.id, onclick: () => draw(p) }, t('reply')));
  const draw = (answering) => {
    const shown = all ? g.replies : g.replies.slice(-2), left = g.replies.length - shown.length;
    const nameFor = (p) => { const up = g.replies.find((x) => x.id === p.to); return up && !up.gone ? el('div', { class: 'small muted' }, t('answerTo'), ' ', analystLink(analyst(up.who))) : null; };
    node.replaceChildren(...[postView(g.root, { room, extra: g.root.v ? null : answerBtn(g.root) }),
      g.replies.length || answering ? el('div', { class: 'answers' }, left ? el('button', { class: 'link-btn small', onclick: () => { all = true; draw(answering); } }, t('earlierAnswers', { n: left })) : null,
        shown.map((p) => postView(p, { room, context: nameFor(p), extra: answerBtn(p) })), answering ? writeBox(t('replyTo', { name: analyst(answering.who).name }), { re: g.root.re, to: answering.id }, again, { small: true }) : null) : null].filter(Boolean));
    if (answering) node.querySelector('textarea')?.focus();
  };
  draw(null);
  return node;
}
/** The chat of a room. On Home it gathers what is said everywhere. */
function talkCard(room) {
  const home = room.kind === 'all', where = `${room.kind}:${room.id ?? ''}`, old = $('#talk');
  if (state.keepTalk && old?.dataset.room === where) return old;
  const how = state.talk ??= { only: 'all', by: 'latest' }, list = el('div', { class: 'threads' });
  let most = home ? 6 : room.kind === 'stock' ? 3 : 10;
  const draw = () => {
    const rows = inOrder(roomTalks(room, home ? how.only : 'all'), home ? how.by : 'latest');
    list.replaceChildren(...rows.slice(0, most).map((g) => threadView(g, room, draw)),
      ...(rows.length > most ? [el('button', { class: 'btn small ghost more', onclick: () => { most += 10; draw(); } }, t('showMore'))] : rows.length ? [] : [el('p', { class: 'muted' }, t(home && how.only === 'followed' ? 'followedEmpty' : 'talkEmpty'))]));
  };
  const pick = (key) => el('button', { class: 'pick', 'data-only': key, 'aria-pressed': String(how.only === key), onclick: (e) => { how.only = key; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b.dataset.only === key)); draw(); } }, t(`talkOnly.${key}`));
  const tab = (key) => el('button', { role: 'tab', 'data-talk': key, 'aria-selected': String(how.by === key), onclick: (e) => { how.by = key; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-selected', String(b.dataset.talk === key)); draw(); } }, t(`talkBy.${key}`));
  const c = room.kind === 'stock' ? state.companies[room.id] : null;
  draw();
  return el('div', { class: 'card', id: 'talk', 'data-room': where },
    el('div', { class: 'card-head' }, el(home ? 'h1' : 'h2', {}, t(`talkTitle.${room.kind}`, { name: c?.name })), home ? el('div', { class: 'tabs mode-tabs', role: 'tablist' }, ['latest', 'lively'].map(tab)) : null),
    writeBox(t(`talkWrite.${room.kind}`, { name: c?.name }), { re: home ? null : `${room.kind}:${room.id}` }, () => { if (home && !['all', 'general'].includes(how.only)) $('#talk [data-only="all"]').click(); draw(); }),
    state.sharedDown ? el('p', { class: 'small muted talk-local' }, t('sharedDown')) : null,
    home ? el('div', { class: 'picks' }, ['all', 'followed', 'general', 'stock', 'analysis'].map(pick)) : null,
    list);
}
function renderAnalysis() {
  const v = analysisOf(state.pageId), c = state.companies[v.company], p = analyst(v.analyst), me = p.id === 'me', m = modelOf(v), x = lineOf(v);
  // Without following the analyst, a reader sees the value and the summary; the rest is for followers (decision 033). An AI analyst is open to everyone (048).
  const locked = !me && !p.ai && !state.follows.has(p.id), shares = sharesOf(c, v), r = valuationOf(v);
  const reasons = ALL_REASONS.filter((k) => v.why?.[k]);
  const graphs = locked ? null : stillGraphs(c, m, { title: t('analysisGraphs'), mine: 'stripHere' });
  const compare = el('div', { class: 'card' });
  const latest = allValuations().find((x) => rootOf(x) === rootOf(v));
  $('#screen-analysis').replaceChildren(
    backTo(c),
    latest.id === v.id ? '' : el('div', { class: 'card', id: 'old-version' }, t('oldVersion', { date: shortDate(v.date) }), ' ', el('button', { class: 'link-btn', onclick: () => openValuation(latest) }, t('toLatest'))),
    el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, t('analysisTitle', { name: c.name }), el('span', { class: 'muted' }, ` ${c.ticker}`)),
      locked ? '' : el('button', { class: 'btn', id: 'make-mine', onclick: () => makeMine(v) }, t(me ? 'updateMine' : 'makeMine')),
      me && v.shared !== false && r.ok ? shareOnX(v) : '',
      me && latest.id === v.id ? (v.shared === false ? el('button', { class: 'btn small ghost', id: 'publish-it', onclick: () => publishKept(v) }, t('publishIt')) : el('button', { class: 'btn small ghost', id: 'take-back', onclick: () => takeBack(v) }, t('takeBack'))) : ''),
    el('div', { class: 'card' },
      el('div', { class: 'person' }, avatar(p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, analystLink(p), ' ', aiTag(p), v.shared === false ? el('span', { class: 'tag' }, t('privateTag')) : null), el('div', { class: 'small muted' }, t('updated', { date: shortDate(v.date) }), ' ', startedFrom(v.from))),
        followBtn(p.id, () => renderAnalysis())),
      me ? null : stars(v),
      v.summary ? el('p', { class: 'quote', style: 'margin-top:10px' }, v.summary) : null,
      me || p.ai ? null : el('div', { class: 'acts' }, careActs('work', v.id, p))),
    el('div', { class: 'card value-card' }, el('div', { class: 'res-cols' }, marketCol(c, shares),
      el('div', { class: 'res-col yours' },
        el('div', { class: 'label' }, t('valueBy', { name: p.name })),
        el('div', { class: 'res-big num' }, x.value == null ? t('noValue') : money(x.value)),
        x.range && !x.range.single ? el('div', { class: 'res-sub num' }, t('rangeLine', { range: rangeText(x.range) })) : null,
        x.gap == null ? null : el('div', { class: 'res-sub num' }, el('strong', {}, gapTextOf(x.gap))))),
      !locked && c.marketPrice ? el('div', { class: 'res-growth' }, impliedWords(c, m)) : null),
    ...(locked ? [el('div', { class: 'locked', id: 'locked' }, el('p', {}, el('strong', {}, t('lockedTitle', { name: p.name }))), el('p', { class: 'small muted' }, t('lockedText')), followBtn(p.id, () => renderAnalysis()))] : [
      graphs.node,
      reasons.length ? el('div', { class: 'card' }, el('h2', {}, t('hypotheses')), reasons.map((k) => el('div', { class: 'hyp' }, el('div', { class: 'k' }, k === 'weights' ? t('whyWeights') : k === 'mind' ? t('whyMind') : k === 'cash' ? t('cashAtHand') : k === 'other' ? t('otherTitle') : t(`inputs.${k}.label`)), el('div', {}, v.why[k])))) : '',
      el('div', { class: 'card' }, el('h2', {}, t('scenariosTitle')),
        el('table', { class: 'calc' }, el('tbody', {}, m.scenarios.map((s, i) => el('tr', {}, el('td', {}, s.name), el('td', { class: 'num' }, `${s.weight}%`), el('td', { class: 'num' }, r.ok && r.items[i]?.ok ? money(r.items[i].perShare) : t('noValue')))))),
        el('p', { class: 'small muted', style: 'margin-top:8px' }, curveWords(m.scenarios), ' ', sharesWords(c, v), ' ', t(v.cash?.n > 0 ? 'cashCounted' : 'cashNotCounted', { v: money((v.cash?.n ?? 0) / shares) }), v.other?.length ? ` ${t('otherCounted', { list: v.other.map((x) => `${otherName(x)} ${signedMoney(x.n / shares)}`).join(', ') })}` : '')),
      v.market ? el('div', { class: 'card' }, disagreeView(v.market, summaryOf(m.scenarios, curveOf))) : '',
      versionsCard(v) ?? '', compare]), v.shared === false ? '' : talkCard({ kind: 'analysis', id: rootOf(v) }));
  graphs?.draw();
  if (!locked) renderCompare(c, m, compare, t('compareThis'));
}

// ---------- One person ----------
/** A person's page, as on a social network: who they are, their posts, their answers, their analyses (decision 058). */
function renderAnalyst() {
  const views0 = {}, p = analyst(state.pageId), me = p.id === 'me', reader = isReader(p), r = ratingsOf(p);
  const lines = sharedAnalyses().filter((v) => v.analyst === p.id).map(lineOf), gs = talks(), own = (x) => x.who === p.id;
  const posts = [...gs.filter((g) => own(g.root)).map((g) => g.root), ...analysisPosts().map((g) => g.root).filter(own)].sort((a, b) => b.at.localeCompare(a.at));
  const answers = gs.flatMap((g) => g.replies.filter(own).map((a) => ({ a, root: g.replies.find((x) => x.id === a.to) ?? g.root }))).sort((x, y) => y.a.at.localeCompare(x.a.at));
  // How an AI analyst thinks is open to everyone.
  if (p.how) views0.how = () => [el('p', {}, t('aiHow', { name: p.name, model: p.model }), ' ', el('button', { class: 'link-btn', onclick: () => toAbout('about-retire') }, t('whyAi'))), ...(p.howNote ? [el('p', { class: 'muted' }, p.howNote)] : []), el('dl', { class: 'how' }, p.how.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))];
  if (state.personAt !== p.id) { state.personAt = p.id; state.personTab = p.ai ? 'works' : 'posts'; }
  const views = {
    // On one's own page, the box to write in comes first: it is the way to the first post.
    posts: () => [...(me ? [writeBox(t(posts.length ? 'talkWrite.all' : 'firstPost'), { re: null }, () => renderAnalyst())] : []),
      ...(posts.length ? posts.map((x) => postView(x)) : me ? [] : [el('p', { class: 'muted' }, t('noPosts'))])],
    answers: () => (answers.length ? answers.map(({ a, root }) => postView(a, { context: el('div', { class: 'answered small' }, el('span', { class: 'muted' }, t('answerTo')), ' ', root.gone ? t('postGone') : [analystLink(analyst(root.who)), ': ', root.text]) })) : el('p', { class: 'muted' }, t('noAnswers'))),
    works: () => (lines.length ? [priceCall() ?? '', sortTable('analyst-stocks', [{ key: 'name', label: t('rankStock'), text: true, by: (x) => x.c.name, cell: (x) => [el('strong', {}, x.c.name), el('div', { class: 'small muted' }, x.c.ticker)] }, { key: 'popular', label: t('colPopular'), wide: true, by: (x) => analystWeight(votesOn(x.v)), cell: (x) => starsText(votesOn(x.v)) }, ...viewCols()], lines, { sort: { key: 'date', dir: -1 }, open: (x) => openValuation(x.v) })] : el('p', { class: 'muted' }, t('noValuations'))),
  };
  const follows = (me ? [...state.follows] : p.follows ?? []).map(analyst).filter(Boolean);
  views.follows = () => (follows.length ? follows.map((x) => el('div', { class: 'post' }, avatar(x), el('div', { class: 'post-body' }, el('div', { class: 'post-head' }, el('strong', {}, analystLink(x)), aiTag(x), isReader(x) || x.ai ? null : el('span', { class: 'tag' }, t('colAnalyst')), el('span', { class: 'small muted num' }, t('followers', { n: x.followers.toLocaleString('en-US') }))), el('p', { class: 'small' }, x.bio)), followBtn(x.id))) : el('p', { class: 'muted' }, t('noFollows')));
  // On one's own page, the stars given, which nobody else sees.
  const rated = state.social.valuations.filter((v) => state.ratings[v.id] && state.companies[v.company]);
  if (me) {
    views.stars = () => [el('p', { class: 'small muted' }, t('starsPrivate')), rated.length ? rated.map((v) => el('div', { class: 'hyp' }, el('button', { class: 'link-btn', onclick: () => openValuation(v) }, `${state.companies[v.company].name}, ${analyst(v.analyst).name}`), el('span', { class: 'gold' }, ` ${'★'.repeat(state.ratings[v.id])}`))) : el('p', { class: 'muted' }, t('starsNone'))];
  }
  if (me) Object.assign(views, { alerts: () => alertsCards(), settings: () => settingsCards() });
  if (!me) delete views.follows;
  if (p.ai) { Object.assign(views, views0); }
  const count = { posts: posts.length, answers: answers.length, works: lines.length, follows: follows.length, stars: rated.length }, body = el('div', { class: 'person-list', id: 'person-body' }), frame = el('div', {}, body);
  const draw = () => { const x = views[state.personTab](); body.replaceChildren(...[x].flat()); frame.className = MY_TABS.includes(state.personTab) ? 'settings' : 'card'; for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.person === state.personTab)); showTab(); };
  // On a phone the row of tabs is wider than the screen: the open one is brought into sight.
  const showTab = () => { const on = [...tabs.children].find((b) => b.dataset.person === state.personTab); if (on && tabs.isConnected) tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2; };
  const tabs = el('div', { class: 'under-tabs', role: 'tablist' }, Object.keys(views).map((k) => el('button', { role: 'tab', 'data-person': k, onclick: () => { state.personTab = k; draw(); if (me) history.replaceState(null, '', `${addressOf('analyst', 'me')}${MY_TABS.includes(k) ? `/${k}` : ''}`); } }, t(`personTabs.${k}`), el('span', { class: 'muted num' }, count[k] == null ? '' : ` ${count[k]}`))));
  const stat = (n, words) => (n == null ? null : el('span', {}, el('strong', { class: 'num' }, typeof n === 'number' ? n.toLocaleString('en-US') : n), ` ${words}`));
  $('#screen-analyst').replaceChildren(
    el('button', { class: 'link-btn back', onclick: () => go('home') }, `‹ ${t('nav.home')}`),
    el('div', { class: 'card profile' },
      el('div', { class: 'banner', style: `--own:${p.colour}`, 'aria-hidden': 'true' }),
      el('div', { class: 'profile-top' }, avatar(p), el('div', { class: 'row' }, me ? (state.x ? el('button', { class: 'btn small ghost', id: 'sign-out', onclick: () => setX(null) }, t('signOut')) : null) : [followBtn(p.id)])),
      el('h1', {}, p.name, ' ', aiTag(p), reader || me || p.ai ? null : el('span', { class: 'tag' }, t('colAnalyst'))),
      p.handle ? el('div', { class: 'muted small' }, el('a', { href: `https://x.com/${encodeURIComponent(p.handle)}`, target: '_blank', rel: 'noopener noreferrer' }, t('onX', { name: p.realName || `@${p.handle}` })), p.since ? ` · ${t('memberSince', { when: monthYear(p.since) })}` : '') : null,
      p.bio ? el('p', {}, p.bio) : null,
      el('div', { class: 'stats' }, stat(p.followers, t('statFollowers', { n: p.followers })), r.count ? stat(`★ ${r.average.toFixed(1)}`, t('ratingsCount', { n: r.count.toLocaleString('en-US') })) : null),
      p.track ? el('p', { class: 'small muted' }, p.track) : null,
      tabs),
    frame);
  draw();
}
const monthYear = (ym) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

// ---------- Drafts ----------
function dropDraft(id) {
  const drafts = store.get('drafts', {});
  delete drafts[id];
  store.set('drafts', drafts);
  clearTimeout(moveTimer);
  state.models[id] = newModel(state.companies[id]);
}
// ---------- Market prices with the person's own key (decision 027) ----------
// The key is kept in this browser and sent to the provider only. Without a key, no price is shown (decision 093).
const provider = PROVIDERS.finnhub;
/** Prices come: from the local server on its own, or with the person's key. */
const priced = () => state.feed || (!!state.dataKey && !state.feedKey);
/** The local server's prices, or null when it has none to give. The public server never does (decision 041). */
const serverQuotes = (symbols) => (API ? Promise.resolve(null) : fetch(`/api/prices?symbols=${encodeURIComponent(symbols.join(','))}`).then((r) => (r.ok ? r.json() : null), () => null));
/** Puts the prices on the companies; returns the stocks whose untouched starting point was made again on them. */
function applyQuotes() {
  const restarted = new Set();
  for (const c of Object.values(state.companies)) {
    const q = priced() ? state.quotes.bySymbol[c.ticker] : null;
    if (q) { if (!c.livePrice) c.priceBefore = c.marketPrice ?? null; c.marketPrice = q.price; c.livePrice = true; }
    else if (c.livePrice) { c.marketPrice = c.priceBefore; c.livePrice = false; }
    if (restart(c)) restarted.add(c.id);
  }
  return restarted;
}
// After prices arrive. On its own every minute (`quiet`), the page changes only its figures: the stock's page keeps
// its place and what is being typed, and My stocks is left alone while one is in it.
function showPrices({ quiet = false } = {}) {
  const restarted = applyQuotes();
  renderStrip();
  renderPriceState();
  // A chat in which something is being written stays as it is, with the cursor in it.
  const at = document.activeElement;
  state.keepTalk = [...document.querySelectorAll('#talk textarea')].some((x) => x.value || x === at);
  const writingPost = [...document.querySelectorAll('#person-body textarea')].some((x) => x.value || x === at);
  // The settings are left alone: a key may be being typed there, and its box follows by itself. So is a post being written.
  if ((['home', 'stock', 'analyst'].includes(state.screen) && !myTab() && !writingPost) || (state.screen === 'mine' && !$('#screen-mine').contains(document.activeElement)) || (!quiet && ['mine', 'analysis', 'about'].includes(state.screen))) renderPage();
  if (state.keepTalk && at?.closest?.('#talk')) at.focus({ preventScroll: true });
  state.keepTalk = false;
  if (state.screen === 'value') { if (quiet && $('#value-card') && !restarted.has(state.companyId)) update(); else renderValue(); }
}
async function refreshQuotes({ quiet = false } = {}) {
  const symbols = [...FUNDS.map((f) => f.symbol), ...state.order.map((id) => state.companies[id].ticker).filter(Boolean)].slice(0, 40);
  const own = await serverQuotes(symbols);
  state.feed = own?.ready === true;
  state.feedKey = own?.hasKey === true;
  store.set('feed', state.feed); store.set('feedKey', state.feedKey);
  if (!priced()) { state.quoteError = null; showPrices({ quiet }); return null; }
  const r = state.feed ? own : await fetchQuotes(symbols, state.dataKey);
  state.quoteError = r.error;
  if (Object.keys(r.quotes).length) {
    state.quotes = { at: new Date().toISOString(), bySymbol: { ...state.quotes.bySymbol, ...r.quotes } };
    store.set('quotes', state.quotes);
  }
  showPrices({ quiet });
  return r;
}
// Prices refresh by themselves: every minute while the page is in view, and when the person comes back to it.
const REFRESH_MS = 60000;
let refreshing = false;
async function autoRefresh() {
  if (refreshing || (API && !state.dataKey) || document.hidden) return;
  refreshing = true;
  try { await refreshQuotes({ quiet: true }); } finally { refreshing = false; }
}
function startAutoRefresh() {
  setInterval(autoRefresh, REFRESH_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - new Date(state.quotes.at ?? 0).getTime() > REFRESH_MS) autoRefresh(); });
}
function setDataKey(key) {
  state.dataKey = key.trim();
  store.set('dataKey', state.dataKey);
  if (!state.dataKey) { state.quotes = { at: null, bySymbol: {} }; store.set('quotes', state.quotes); state.quoteError = null; }
}
const quoteTime = () => (state.quotes.at ? new Date(state.quotes.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
function keyStatus() {
  if (!priced()) return t(state.feedKey ? 'feedPaused' : 'keyNone');
  if (state.quoteError) return t(`keyError.${state.quoteError}`, { provider: provider.name });
  const n = Object.keys(state.quotes.bySymbol).length;
  return n ? t('keyWorks', { n, provider: provider.name, time: quoteTime() }) : t('keyWaiting', { provider: provider.name });
}

// ---------- Home ----------
// The welcome page: the day on the market, where the price stands furthest from the community's value, the latest
// analyses shared, the analysts most followed.
const openCompany = (id) => {
  closeSheet(); go('stock', { id });
  // With a data key, a stock that has no price yet gets one at once, without waiting for the next refresh.
  const tk = state.companies[id]?.ticker;
  if (priced() && tk && !state.quotes.bySymbol[tk]) refreshQuotes({ quiet: true });
};
const lineTo = (id) => ({ class: 'go', tabindex: '0', 'data-open': id, onclick: () => openCompany(id), onkeydown: (e) => { if (e.key === 'Enter') openCompany(id); } });
const gapWords = (g) => (g == null ? '–' : Math.abs(g) < 0.005 ? t('rankEqual') : t(g < 0 ? 'rankBelow' : 'rankAbove', { pct: pct(Math.abs(g), 0) }));
/** A short box over the list: a title and a few lines, each leading somewhere. */
function shortBox(id, title, rows, note = null) {
  return el('div', { class: 'card short-box', id }, el('h2', {}, title), note ? el('p', { class: 'small muted' }, note) : null,
    rows.length ? rows.map((r) => el('button', { class: 'short-line', onclick: r.open }, el('span', {}, el('strong', {}, r.name), r.note ? el('span', { class: 'small muted' }, ` ${r.note}`) : null), el('span', { class: 'num' }, r.value))) : el('p', { class: 'muted small' }, t('rankNone')));
}
/** Said wherever real prices are needed and do not come: what they would show, and the way to set them. */
/** Why no price shows, and the way to have one (decision 110): no key yet, prices switched off, or a key that does not answer. Null when prices come, or are on their way. */
const whyNoPrice = () => (!priced() ? (state.feedKey ? 'paused' : 'none') : state.quoteError ? 'problem' : null);
/** In a table, in place of a price or of a distance to it: said to be missing, or a dash while prices are on their way (decision 111). */
const noPrice = () => (whyNoPrice() ? el('span', { class: 'no-price' }, t('priceMissing')) : '–');
/** The invitation to set the prices, where a table or a figure needs them. Nothing when there are prices. */
function priceCall() {
  const why = state.order.some((id) => state.companies[id].marketPrice) ? null : whyNoPrice();
  return why && el('div', { class: 'price-call', 'data-why': why }, el('div', {}, el('strong', {}, t(`priceCall.${why}`)), ' ', el('span', {}, why === 'problem' ? keyStatus() : t(`priceCallText.${why}`))),
    el('button', { class: 'btn small', onclick: toPrices }, t(`priceCallDo.${why}`)));
}
const needsPrices = (text) => el('div', { class: 'needs-prices' }, el('span', { class: 'muted' }, text), el('button', { class: 'btn small ghost', onclick: toPrices }, t('setUpPrices')));
function marketsCard() {
  if (!priced()) return el('div', { class: 'card market-bar', id: 'markets' }, el('h2', {}, t('marketsTitle')), needsPrices(t('marketNeeds')));
  const tiles = FUNDS.map((f) => {
    const q = state.quotes.bySymbol[f.symbol];
    const ch = dayChange(q);
    return el('div', { class: 'tile', 'data-fund': f.symbol },
      el('span', { class: 'k' }, f.follows),
      el('span', { class: `v num ${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}` }, ch == null ? t('noValue') : pctSigned(ch, 2)),
      el('span', { class: 'small muted num' }, q ? `${f.symbol} ${money(q.price)}` : f.symbol));
  });
  // One slim bar: the title and the three indices side by side. Where the figures come from is said in About.
  return el('div', { class: 'card market-bar', id: 'markets' },
    el('h2', {}, t('marketsTitle')),
    el('div', { class: 'tiles' }, tiles));
}
// What the latest review of a stock did to the analysts' middle value: that value now against the one without it.
function reviewChange(k) {
  if (k.value == null) return null;
  const last = [...k.xs].sort((a, b) => a.v.date.localeCompare(b.v.date)).at(-1);
  const before = analystsMiddle(k.xs.filter((x) => x !== last).map((x) => ({ id: x.v.analyst, value: x.r.perShare, ratings: votesOn(x.v) })));
  return { who: analyst(last.v.analyst), date: last.v.date, change: before ? k.value / before.value - 1 : null };
}
function addStock(id) { if (!state.myStocks.includes(id)) { state.myStocks.push(id); store.set('myStocks', state.myStocks); } refreshStocks(); }
function removeStock(id) { state.myStocks = state.myStocks.filter((x) => x !== id); store.set('myStocks', state.myStocks); refreshStocks(); }
function refreshStocks() {
  renderStrip(); renderNav();
  if (state.screen === 'mine') renderMine();
  if (state.screen === 'home') renderHome();
  for (const b of document.querySelectorAll('[data-stock]')) { const on = state.myStocks.includes(b.dataset.stock); b.setAttribute('aria-pressed', String(on)); b.textContent = t(on ? 'inMyStocks' : 'addToMyStocks'); }
}
function stockBtn(id) {
  const on = state.myStocks.includes(id);
  return el('button', { class: 'btn small ghost', 'data-stock': id, 'aria-pressed': String(on), onclick: (e) => { e.currentTarget.blur(); if (state.myStocks.includes(id)) removeStock(id); else addStock(id); } }, t(on ? 'inMyStocks' : 'addToMyStocks'));
}
// ---------- Home: what the analysts are doing now (decision 057) ----------
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (iso) => Math.round((Date.parse(today()) - Date.parse(iso)) / 86400000);
const agoWords = (iso) => { const n = daysAgo(iso); return n <= 0 ? t('agoToday') : n === 1 ? t('yesterday') : n < 7 ? t('daysAgo', { n }) : dayMonth(iso); };
/** The latest shared analysis of each analyst on each stock, newest first. */
function sharedAnalyses() {
  const seen = new Set();
  return allValuations().filter((v) => v.shared !== false && !seen.has(`${v.analyst} ${v.company}`) && seen.add(`${v.analyst} ${v.company}`));
}
/** What an analysis did to its analyst's value: raised, lowered, or a first one. */
function moveOf(v, value) {
  if (!v.was || value == null) return { key: 'new' };
  return { key: value > v.was ? 'raised' : 'lowered', change: value / v.was - 1 };
}
/** Of an analyst's values, how many the price came closer to today. */
function closerToday(id) {
  let n = 0, of = 0;
  for (const v of sharedAnalyses().filter((x) => x.analyst === id)) {
    const x = lineOf(v), ch = changeOf(x.c), now = x.c.marketPrice;
    if (x.value == null || ch == null || !now) continue;
    of++;
    if (Math.abs(now - x.value) < Math.abs(now / (1 + ch) - x.value)) n++;
  }
  return { n, of };
}
const closerWords = (k) => (k.of ? t('closerToday', { n: k.n, of: k.of }) : '');
/** Every analyst, one line each, with what moved; a press opens their page. */
function analystsTable() {
  const shared = sharedAnalyses();
  const rows = state.social.analysts.map((p) => { const vs = shared.filter((v) => v.analyst === p.id); return { p, stocks: vs.length, last: vs[0] ?? null, near: closerToday(p.id) }; });
  return sortTable('analysts-table', [
    { key: 'name', label: t('colAnalyst'), text: true, by: (x) => x.p.name, cell: (x) => el('div', { class: 'person' }, avatar(x.p), el('div', {}, el('strong', {}, x.p.name), ' ', aiTag(x.p), el('div', { class: 'small muted' }, x.p.bio))) },
    { key: 'popular', label: t('colPopular'), by: (x) => analystWeight(ratingsOf(x.p)), cell: (x) => starsText(ratingsOf(x.p)) },
    { key: 'near', label: t('colCloser'), wide: true, by: (x) => (x.near.of ? x.near.n / x.near.of : null), cell: (x) => (x.near.of ? t('nOf', x.near) : '–') },
    { key: 'stocks', label: t('colStocks'), wide: true, by: (x) => x.stocks, cell: (x) => String(x.stocks) },
    { key: 'date', label: t('colLatest'), wide: true, by: (x) => x.last?.date, cell: (x) => { if (!x.last) return '–'; const l = lineOf(x.last); return [`${t(`did.${moveOf(x.last, l.value).key}`)} ${l.c.name}`, el('div', { class: 'small muted' }, agoWords(x.last.date))]; } },
  ], rows, { sort: { key: 'stocks', dir: -1 }, open: (x) => go('analyst', { id: x.p.id }) });
}
function toAllAnalysts() { state.allAnalysts = true; go('home'); $('#all-analysts')?.scrollIntoView({ block: 'start' }); }
/** Beside the stocks: who the analysts are, what each asks, and the way to all of them. */
function analystsCard() {
  const all = state.social.analysts, shared = sharedAnalyses();
  return el('aside', { class: 'card', id: 'our-analysts' }, el('h2', {}, t('ourAnalysts')),
    [...all.filter((p) => !p.ai).slice(0, 4), ...all.filter((p) => p.ai)].map((p) => el('div', { class: 'rise', 'data-analyst': p.id }, avatar(p),
      el('div', { class: 'rise-who' }, el('div', {}, analystLink(p), ' ', aiTag(p)), el('div', { class: 'small' }, p.bio),
        el('div', { class: 'small muted' }, [t('stocksCovered', { n: shared.filter((v) => v.analyst === p.id).length }), closerWords(closerToday(p.id))].filter(Boolean).join(' · '))), followBtn(p.id))),
    el('button', { class: 'link-btn', id: 'see-analysts', onclick: () => { if (state.allAnalysts) { state.allAnalysts = false; $('#all-analysts')?.remove(); } else toAllAnalysts(); } }, t('compareAnalysts')),
    el('div', { class: 'invite' }, el('span', {}, t('inviteText'), ' ', el('button', { class: 'link-btn', id: 'why-ai', onclick: () => toAbout('about-retire') }, t('whyAi'))), el('button', { class: 'btn small', onclick: () => go('mine') }, t('inviteButton'))));
}
/** Votes received this week, yours included. */
const weekVotes = (v) => (v.weekVotes ?? 0) + (state.ratings[v.id] ? 1 : 0);
/** The analyses readers turn to this week (votes, and comments counted three times), the best rated, or the latest. An order nobody has voted for is not offered. */
function topAnalysesCard() {
  const rows = sharedAnalyses();
  const heat = (v) => weekVotes(v) + 3 * postsOn(v).filter((m) => daysAgo(m.at.slice(0, 10)) < 7).length;
  const orders = [rows.some((v) => heat(v)) && 'week', 'latest', rows.some((v) => votesOn(v).count) && 'top'].filter(Boolean), by = orders.includes(state.analysesBy) ? state.analysesBy : orders[0];
  if (by === 'week') rows.sort((a, b) => heat(b) - heat(a));
  if (by === 'top') rows.sort((a, b) => analystWeight(votesOn(b)) - analystWeight(votesOn(a)));
  const tab = (key) => el('button', { role: 'tab', 'data-by': key, 'aria-selected': String(by === key), onclick: () => { state.analysesBy = key; card.replaceWith(topAnalysesCard()); $(`[data-by="${key}"]`).focus(); } }, t(`analysesBy.${key}`));
  const card = el('div', { class: 'card', id: 'top-analyses' },
    el('div', { class: 'card-head' }, el('h2', {}, t(orders.length > 1 ? 'analysesTitle' : 'analysesLatest')), orders.length > 1 ? el('div', { class: 'tabs mode-tabs', role: 'tablist' }, orders.map(tab)) : null),
    el('div', { class: 'works' }, (by === 'latest' ? varied(rows, 6) : rows.slice(0, 6)).map((v) => {
      const x = lineOf(v), r = votesOn(v), mv = moveOf(v, x.value);
      return el('div', { class: 'work-card', 'data-analysis': v.id },
        el('div', { class: 'person' }, avatar(x.p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, analystLink(x.p), ' ', aiTag(x.p)), el('div', { class: 'small muted' }, r.count ? `★ ${r.average.toFixed(1)} · ${t('votesWeek', { n: weekVotes(v) })}` : t('noVotes')))),
        el('div', { class: 'vrow' }, el('strong', {}, stockLink(x.c), el('span', { class: 'muted small' }, ` ${x.c.ticker}`)), el('span', { class: 'v num' }, x.value == null ? t('noValue') : money(x.value))),
        el('div', { class: 'small muted num' }, mv.change == null ? t('firstOn', { when: agoWords(v.date) }) : t('changedFrom', { did: t(`did.${mv.key}`), was: money(v.was), when: agoWords(v.date) })),
        x.gap == null ? null : el('div', { class: 'work-gap' }, el('span', { class: 'small muted' }, t('rankGap')), gapMeter(x.gap, x.c, x.value)),
        v.summary ? el('p', { class: 'quote' }, v.summary) : null,
        el('div', { class: 'row' }, el('button', { class: 'btn small', onclick: () => openValuation(v) }, t('readIt')), el('button', { class: 'btn small ghost', onclick: () => openValuation(v, true) }, `${t('discuss')} (${postsOn(v).length})`)));
    })));
  return card;
}
/** Under "Our analysts": short lists of the stocks covered, on real figures (decision 095). A list with nothing to show is left out. */
function sideBoxes() {
  const SIDE_LINES = 10;
  const all = state.order.map((id) => ({ id, c: state.companies[id], k: consensus(id) })).filter((x) => x.k.value != null);
  const box = (id, title, by, show) => {
    const rows = all.map((x) => ({ ...x, by: by(x) })).filter((x) => Number.isFinite(x.by)).sort((a, b) => b.by - a.by).slice(0, SIDE_LINES);
    return rows.length ? shortBox(id, t(title), rows.map((x) => ({ name: x.c.name, note: x.c.ticker, value: show(x), open: () => openCompany(x.id) }))) : null;
  };
  const strong = (v) => el('strong', {}, v), values = (x) => x.k.xs.map((y) => y.r.perShare), expected = new Map(all.map((x) => [x.id, viewsMean(x.k.xs.map((y) => y.v)).growth]));
  return [
    box('side-moves', 'sideMoves', (x) => { const ch = x.c.marketPrice ? changeOf(x.c) : null; return ch == null ? NaN : Math.abs(ch); }, (x) => changeTag(x.c)),
    box('side-apart', 'sideApart', (x) => (x.k.n > 1 ? (Math.max(...values(x)) - Math.min(...values(x))) / x.k.value : NaN), (x) => strong(t('to', { a: money(Math.min(...values(x))), b: money(Math.max(...values(x))) }))),
    box('side-expected', 'sideExpected', (x) => expected.get(x.id), (x) => strong(signedPct(x.by))),
    box('side-growth', 'sideGrowth', (x) => facts(x.c).ttmGrowth, (x) => strong(signedPct(x.by))),
    box('side-cash', 'sideCash', (x) => facts(x.c).cashMargin ?? NaN, (x) => strong(signedPct(x.by))),
  ].filter(Boolean);
}
/** Shows as many of those lists, and of their lines, as the height of the stocks beside them asks. In one column: three lines each. */
let sideWatch = null;
function fillSide(stocks, side) {
  const boxes = [...side.querySelectorAll('.short-box')], linesOf = (b) => [...b.querySelectorAll('.short-line')];
  if (!boxes.length) return;
  const fit = () => {
    if (!side.isConnected || !side.offsetWidth) return;
    const beside = side.offsetLeft > stocks.offsetLeft;
    let show = boxes.map(() => 3);
    if (beside) {
      for (const b of boxes) { b.hidden = false; linesOf(b).forEach((l) => { l.hidden = false; }); }
      const line = Math.max(...boxes.map((b) => linesOf(b)[0].offsetHeight)), head = Math.max(...boxes.map((b) => b.scrollHeight - linesOf(b).reduce((a, l) => a + l.offsetHeight, 0))) + 14;
      show = fitBoxes(stocks.offsetHeight - side.querySelector('#our-analysts').offsetHeight - 12, boxes.map((b) => linesOf(b).length), head, line);
    }
    boxes.forEach((b, i) => { b.hidden = !show[i]; linesOf(b).forEach((l, n) => { l.hidden = n >= show[i]; }); });
  };
  sideWatch?.disconnect();
  sideWatch = new ResizeObserver(fit);
  sideWatch.observe(stocks);
  fit();
}
/** The first visit: until market prices are set up, the page starts by saying what one can do, and what is missing. */
function startCard() {
  const v = sharedAnalyses().find((x) => x.company === 'apple') ?? sharedAnalyses()[0], c = v && state.companies[v.company];
  if (!c) return needsPrices(t('marketNeeds'));
  const step = (id, n, main, words, fn) => el('div', { class: 'start-step', id }, el('h3', {}, el('span', { class: 'num', 'aria-hidden': 'true' }, `${n}`), t(words)), el('p', {}, t(`${words}Text`)), el('button', { class: `btn small${main ? '' : ' ghost'}`, onclick: fn }, t(`${words}Do`, { name: c.name })));
  return el('div', { class: 'card', id: 'start-here' }, el('h1', {}, t('startTitle')), el('p', {}, t('startText')),
    el('div', { class: 'start-steps' },
      step('start-read', 1, false, 'startRead', () => openValuation(v)),
      step('start-prices', 2, true, 'startPrices', toPrices),
      step('start-own', 3, false, 'startOwn', () => go('value', { id: c.id }))),
    el('p', { class: 'small muted' }, t('startWhy')));
}
function renderHome() {
  if (!state.social) return;
  const rows = state.order.map((id) => { const c = state.companies[id]; return { id, c, price: c.marketPrice, value: consensus(id).value }; }).filter((r) => r.value != null);
  const { under, over } = rankGaps(rows, 3), gapRow = (r) => ({ name: r.c.name, note: r.c.ticker, value: [el('strong', {}, gapWords(r.gap)), el('span', { class: 'small muted' }, ` ${t('ofMarket')}`)], open: () => openCompany(r.id) });
  const ranks = priced()
    ? el('div', { class: 'home-boxes' }, shortBox('rank-under', t('rankUnderTitle'), under.map(gapRow), t('rankNote')), shortBox('rank-over', t('rankOverTitle'), over.map(gapRow), t('rankNote')))
    : '';
  const stocks = el('div', { class: 'home-stocks' }, ranks, stocksCard()), side = el('div', { class: 'home-side' }, analystsCard(), sideBoxes());
  $('#screen-home').replaceChildren(
    priced() ? marketsCard() : startCard(),
    // The prices against the analysts first, then their analyses, then what people say (founder, decision 094).
    el('div', { class: 'home-top' }, stocks, side),
    state.allAnalysts ? el('div', { class: 'card', id: 'all-analysts' }, el('h2', {}, t('allAnalystsTitle', { n: state.social.analysts.length })), analystsTable()) : '',
    topAnalysesCard(),
    talkCard({ kind: 'all' }));
  fillSide(stocks, side);
}

// ---------- X: sign in, share, follow ----------
// Sign in opens X's own sign-in page (decision 031), through the local server: nobody types a name here. Sharing
// and following open X's own pages too, where the person confirms.
// X's own logo, as X publishes it (a filled shape, not a drawn cross).
const X_LOGO = '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>';
const xIcon = () => { const s = svg('svg', { viewBox: '0 0 24 24', class: 'x-logo', 'aria-hidden': 'true' }); s.innerHTML = X_LOGO; return s; };
// "Sign in with", then the logo in place of the letter X. Screen readers get the whole sentence.
const xWords = (key) => [el('span', { 'aria-hidden': 'true' }, t(key).replace(/\s*X$/, '')), xIcon(), el('span', { class: 'sr-only' }, t(key))];
/** The account, at the right of the header: the X name, or the way to sign in, and the button to one's own page, where everything of one's own is. */
function renderAccount() {
  $('#account').replaceChildren(
    state.x ? '' : el('button', { class: 'btn small x-btn', id: 'sign-in-btn', onclick: openSignIn }, el('span', { class: 'full' }, xWords('signInX')), el('span', { class: 'brief' }, t('signInShort'))),
    el('button', { class: state.x ? 'btn small ghost' : 'icon-btn', id: 'account-btn', title: t('profileTitle'), 'aria-label': state.x ? `${t('profileTitle')}, @${state.x.handle}` : t('profileTitle'), onclick: () => go('analyst', { id: 'me' }) }, pictureFor(analyst('me')) ? avatar(analyst('me')) : state.x ? null : icon('analyst'), state.x ? `@${state.x.handle}` : null));
  markAccount();
}
function markAccount() { const b = $('#account-btn'); if (state.screen === 'analyst' && state.pageId === 'me') b?.setAttribute('aria-current', 'page'); else b?.removeAttribute('aria-current'); }
function setX(handle, pass, picture, session, id) {
  if (!handle && signedIn()) tell({ do: 'signout' }, { quiet: true });
  if (!handle && state.x?.pass) fetch(`${API}/api/x/forget`, { headers: { 'x-pass': state.x.pass } }).catch(() => {});
  state.x = handle ? { handle, ...(pass ? { pass } : {}), ...(picture ? { picture } : {}), ...(session ? { session, id } : {}) } : null;
  store.set('x', state.x);
  if (!state.x) { state.care = null; applyShared(); }
  renderAccount(); closeSheet(); go(myTab() ?? state.screen, { id: state.pageId, scroll: false });
}
async function openSignIn() {
  if (signedIn()) { go('settings'); return; }
  // X shows its sign-in page only for an app registered with it. Until then, say so plainly.
  const ready = await fetch(`${API}/api/x/status`).then((r) => r.json()).then((j) => j.ready === true, () => false);
  if (ready) { location.href = `${API}/api/x/start`; return; }
  openSheet(el('div', { id: 'sign-in' }, el('h2', {}, t('signInX')), el('p', {}, t('signInNotReady')), el('p', { class: 'small muted' }, t('signInText'))));
}
// Back from X: the server hands the profile over once, by a ticket in the address, which is then cleaned.
async function returnFromX() {
  const q = new URLSearchParams(location.search), ticket = q.get('xdone'), error = q.get('xerror');
  if (!ticket && !error) return;
  history.replaceState(null, '', `${location.pathname}${location.hash}`);
  if (error) { toast(t(`signInError.${['declined', 'expired', 'notready'].includes(error) ? error : 'failed'}`)); return; }
  const p = await fetch(`${API}/api/x/result?ticket=${encodeURIComponent(ticket)}`).then((r) => (r.ok ? r.json() : null), () => null);
  if (p?.handle) { setX(p.handle, p.pass, p.picture, p.session, p.id); toast(t('signedInAs', { handle: p.handle })); return true; } else toast(t('signInError.failed'));
}
// Your own analysis as a post on X (decision 097): a post is proposed, you change it as you like, then X's own page opens with the text
// ready and you press Post there.
function shareText(v, r) {
  const c = state.companies[v.company], range = rangeOfValues(r, v.scenarios), g = c.marketPrice ? marketGap(c.marketPrice, r.perShare) : null;
  const head = t('postHead', { name: c.name, ticker: c.ticker, value: money(r.perShare), range: range && !range.single ? t('postRange', { range: rangeText(range) }) : '' })
    + (g == null ? '' : ` ${Math.abs(g) < 0.005 ? t('postAt') : t('postGap', { gap: gapTextOf(g) })}`);
  // A company opened by search is on this browser only: the link then leads to its stock page, which looks its ticker up.
  return fitPost(head, v.summary ?? '', t('postTail', { link: `https://deanalyst.org/${v.sent && !c.id.startsWith('cik-') ? `#analysis/${v.id}` : `#stock/${stockName(c)}`}` }));
}
/** The proposed post, to change before X opens. `fresh`: the analysis has just been published. */
function openPost(v, fresh = false) {
  const r = valuationOf(v);
  if (!r.ok) return;
  const box = el('textarea', { id: 'x-post', rows: 9, 'aria-label': t('postTitle') }), count = el('span', { class: 'small num', id: 'x-count', role: 'status' });
  const go = el('a', { class: 'btn x-btn', id: 'x-open', target: '_blank', rel: 'noopener noreferrer', onclick: (e) => { if (box.value.trim()) closeSheet(); else e.preventDefault(); } }, xWords('postOpen'));
  const look = () => {
    const n = postLength(box.value.trim()), over = n > X_LIMIT;
    count.textContent = over ? t('postOver', { n, max: X_LIMIT }) : t('postCount', { n, max: X_LIMIT });
    count.classList.toggle('over', over);
    go.href = `https://x.com/intent/tweet?text=${encodeURIComponent(box.value.trim())}`;
  };
  const fill = () => { box.value = shareText(v, r); look(); };
  box.addEventListener('input', look);
  fill();
  openSheet(el('div', { id: 'post-sheet' }, el('h2', {}, t(fresh ? 'postFresh' : 'postTitle')), el('p', { class: 'muted' }, t('postText')), box,
    el('div', { class: 'post-under' }, count, el('button', { class: 'link-btn small', id: 'x-again', onclick: fill }, t('postAgain'))),
    el('div', { class: 'row' }, go, el('button', { class: 'btn ghost', onclick: closeSheet }, t(fresh ? 'postLater' : 'cancelKey')))));
}
function shareOnX(v) {
  return el('button', { class: 'btn small ghost', 'data-share-x': v.id, onclick: () => openPost(v) }, xWords('shareOnX'));
}

// DeAnalyst's own account on X: at the foot of every page, and in About.
const ourXLink = () => el('a', { class: 'our-x', href: 'https://x.com/deanalystorg', target: '_blank', rel: 'noopener noreferrer' }, xWords('ourX'));

// ---------- The shared place (decision 103) ----------
// Published analyses, chats, likes, stars and follows are on the server, under each person's X name. Anyone reads; writing asks for the
// session given at the sign-in. Private analyses and drafts stay in this browser and are never sent.
let aiOnly = { analysts: [], valuations: [] };
const signedIn = () => !!state.x?.session;
const keepPublished = () => store.set('published2', state.published);
const COLOURS = ['#2B3F73', '#2F6DB5', '#6B4E9B', '#1F7A6B', '#9C3B2E', '#8A5A1C', '#4B6B2F', '#7A3560'];
const likesOf = (id) => Math.max(0, (state.shared?.likes[id] ?? 0) - (signedIn() && state.likes.has(id) ? 1 : 0)); // one's own is added where it is shown
/** Puts what the server gave beside the AI analysts. One's own work there is one's own here, on every device. */
function applyShared(d = state.shared) {
  if (!d || !state.social) return;
  state.shared = d;
  const me = signedIn() ? state.x.id : null, here = new Set(state.published.filter((v) => v.sent).map((v) => v.id));
  const persons = d.people.filter((p) => p.id !== me).map((p) => ({ id: p.id, name: `@${p.handle}`, realName: p.name, handle: p.handle, x: p.handle, initials: p.handle.slice(0, 2).toUpperCase(), colour: COLOURS[Number(p.id.slice(-3).replace(/\D/g, '')) % COLOURS.length], since: p.since, picture: p.picture, bio: '', followers: d.followers[p.id] ?? 0 }));
  const works = d.works.filter((v) => v.analyst !== me && !here.has(v.id)), writers = new Set(d.works.map((v) => v.analyst));
  const rated = (v) => { const [total, n] = d.stars[v.id] ?? [0, 0], own = signedIn() ? state.ratings[v.id] ?? 0 : 0, count = n - (own && n ? 1 : 0); return { ...v, ratings: { count, average: count ? (total - own) / count : 0 } }; };
  state.social.analysts = [...aiOnly.analysts.map((p) => ({ ...p, followers: d.followers[p.id] ?? 0 })), ...persons.filter((p) => writers.has(p.id))];
  state.social.readers = persons.filter((p) => !writers.has(p.id));
  state.social.valuations = [...aiOnly.valuations, ...works].map(rated);
  state.social.posts = d.posts.map((x) => ({ ...x, who: x.who === me && me ? 'me' : x.who, shared: true, likes: likesOf(x.id) }));
  if (me) {
    const mine = d.works.filter((v) => v.analyst === me).map((v) => rated({ ...v, analyst: 'me', shared: true, sent: true })), ids = new Set(mine.map((v) => v.id));
    // Taken back on another device, or hidden: here it is one's own only.
    const rest = state.published.filter((v) => !ids.has(v.id)).map((v) => (v.sent ? { ...v, sent: false, shared: false } : v));
    const when = (v) => v.at ?? `${v.date}T00:00:00.000Z`;
    state.published = [...mine, ...rest].sort((a, b) => when(b).localeCompare(when(a)));
    keepPublished();
  }
}
/** Reads what everyone shared; the page is drawn again only when something changed and nothing is being written. */
async function readShared({ draw = true } = {}) {
  const since = state.shared?.version, d = await fetch(`${API}/api/shared${since ? `?since=${encodeURIComponent(since)}` : ''}`).then((r) => (r.ok ? r.json() : null), () => null);
  state.sharedDown = !d;
  if (!d || d.same) return;
  applyShared(d);
  if (draw) drawShared();
}
function drawShared() {
  const at = document.activeElement, busy = [...document.querySelectorAll('main textarea, main input')].some((x) => x === at || (x.tagName === 'TEXTAREA' && x.value));
  if (!state.social || busy || myTab() || !$('#sheet').hidden || !['home', 'stock', 'analysis', 'analyst', 'mine'].includes(state.screen)) return;
  renderPage(); renderStrip();
}
/** What only the person sees of their own: likes, stars, follows. A session that has ended is said, and they are signed out here. */
async function readMine() {
  if (!state.x) return;
  // Signed in before there was a shared place: X has to be asked once more. Without the server, nothing is changed.
  if (!signedIn()) { if (state.shared) { state.x = null; store.set('x', null); renderAccount(); toast(t('signInOnceMore')); } return; }
  const r = await fetch(`${API}/api/shared/mine`, { headers: { 'x-session': state.x.session } }).catch(() => null);
  if (r?.status === 401) { state.x = null; store.set('x', null); renderAccount(); applyShared(); toast(t('sessionOver')); return; }
  const m = r?.ok ? await r.json() : null;
  if (!m) return;
  state.likes = new Set(m.likes); state.ratings = m.stars; state.follows = new Set(m.follows);
  store.set('likes', m.likes); store.set('analysisRatings', m.stars); store.set('follows', m.follows);
  state.care = m.moderator ? m : null;
  if (m.stopped) toast(t('tellError.stopped'));
  applyShared();
}
/** Just signed in: what was marked in this browser before goes along, then everything is read again. */
async function firstSteps() {
  if (!signedIn()) return;
  const known = new Set(state.social.valuations.map((v) => v.id)), stars = Object.fromEntries(Object.entries(state.ratings).filter(([id]) => known.has(id)));
  const likes = [...state.likes].filter((id) => /^(a-|p-)/.test(id)), follows = [...state.follows].filter((id) => analyst(id));
  if (likes.length || follows.length || Object.keys(stars).length) await tell({ do: 'marks', likes, stars, follows }, { quiet: true });
  if (myPictureUse() === 'none' && state.picture.use === 'none') await tell({ do: 'picture', on: false }, { quiet: true });
  await readShared({ draw: false });
  await readMine();
}
/** Sends one writing. Gives the server's answer, or null once the reason has been said. */
async function tell(what, { quiet = false } = {}) {
  if (!signedIn()) return null;
  let r = null, body = null;
  try { r = await fetch(`${API}/api/shared/do`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-session': state.x.session }, body: JSON.stringify(what) }); body = await r.json(); } catch { /* said below */ }
  if (r?.ok) { if (!['signout', 'leave'].includes(what.do)) readShared({ draw: false }); return body; }
  if (!quiet) toast(t(`tellError.${['signin', 'slow', 'full', 'gone', 'stopped', 'own'].includes(body?.error) ? body.error : body ? 'refused' : 'network'}`));
  return null;
}
async function sendPost(text, { re = null, to = null } = {}) {
  const r = await tell({ do: 'post', text, re, to });
  if (r && !state.social.posts.some((x) => x.id === r.post.id)) state.social.posts.push({ ...r.post, who: 'me', shared: true, likes: 0 });
  return !!r;
}
/** Publishes an analysis: the server dates it and names it. The private one it was is replaced. */
async function sendWork(v) {
  const r = await tell({ do: 'work', work: v });
  if (!r) return null;
  const done = { ...r.work, analyst: 'me', shared: true, sent: true }, old = rootOf(v), root = rootOf(done);
  state.published = [done, ...state.published.filter((x) => x.id !== v.id && x.id !== done.id).map((x) => (rootOf(x) === old && !x.sent ? { ...x, root } : x))];
  keepPublished();
  return done;
}
async function publishKept(v) {
  if (!v.summary) { openSummary(v); return; }
  if (!signedIn()) { store.set('publishAfter', v.id); askSignIn('signInToPublish'); return; }
  const done = await sendWork(v);
  if (!done) return;
  toast(t('publishDone')); go('analysis', { id: done.id }); openPost(done, true);
}
/** An analysis kept without a word about it gets one before it is published. */
function openSummary(v) {
  const box = el('textarea', { rows: 3, maxlength: '500', placeholder: t('summaryPlaceholder'), 'aria-label': t('summaryLabel') });
  openSheet(el('div', { id: 'add-summary' }, el('h2', {}, t('summaryLabel')), el('p', { class: 'small muted' }, t('summaryFirst')), box,
    el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => { v.summary = box.value.trim(); if (!v.summary) { box.focus(); return; } keepPublished(); closeSheet(); publishKept(v); } }, t('publishIt')))));
  box.focus();
}
/** The analysis one chose to publish before signing in, once back from X. */
async function publishWaiting() {
  const id = store.get('publishAfter', null), v = id && state.published.find((x) => x.id === id);
  if (!id || !signedIn()) return;
  store.set('publishAfter', null);
  if (v && !v.sent) await publishKept(v);
}
/** Takes an analysis off the site, all versions of it; it stays in this browser. */
async function takeBack(v) {
  if (!window.confirm(t('takeBackAsk'))) return;
  if (!signedIn()) { askSignIn('signInToMark'); return; }
  if (!await tell({ do: 'remove', kind: 'work', id: v.id })) return;
  state.published = state.published.map((x) => (rootOf(x) === rootOf(v) ? { ...x, sent: false, shared: false } : x));
  keepPublished(); toast(t('takenBack')); renderPage();
}
function askSignIn(why) {
  openSheet(el('div', { id: 'sign-in' }, el('h2', {}, t('signInX')), el('p', {}, t(why)), el('p', { class: 'small muted' }, t('signInKept')),
    el('button', { class: 'btn x-btn', onclick: openSignIn }, xWords('signInX'))));
}
/** Under a post or an analysis: take back one's own, report another's; a moderator may hide it. `local`: written before the shared place, here only. */
function careActs(kind, id, p, local = false) {
  if (p.id === 'me') return kind === 'post' ? el('button', { class: 'act', 'data-remove': id, onclick: async () => {
    if (!window.confirm(t('removeAsk'))) return;
    if (local) { state.posts = state.posts.filter((x) => x.id !== id); store.set('posts', state.posts); } else { if (!await tell({ do: 'remove', kind, id })) return; await readShared({ draw: false }); }
    renderPage();
  } }, t('remove')) : null;
  return [el('button', { class: 'act', 'data-report': id, onclick: () => (signedIn() ? openReport(kind, id) : askSignIn('signInToMark')) }, t('report')),
    state.care ? el('button', { class: 'act', 'data-hide': id, onclick: () => careDo({ do: 'hide', kind, id }) }, t('hide')) : null];
}
function openReport(kind, id) {
  openSheet(el('div', { id: 'report' }, el('h2', {}, t('reportTitle')), el('p', { class: 'small muted' }, t('reportText')),
    el('div', { class: 'row' }, ['spam', 'abuse', 'false', 'other'].map((why) => el('button', { class: 'btn small ghost', 'data-why': why, onclick: async () => { if (await tell({ do: 'report', kind, id, why })) { closeSheet(); toast(t('reported')); } } }, t(`reportWhy.${why}`))))));
}
async function careDo(what) { if (!await tell(what)) return; await readShared({ draw: false }); await readMine(); renderPage(); }
/** For those who look after the place: what was reported, what is hidden, who is stopped. */
function careCard() {
  const m = state.care;
  if (!m) return null;
  const line = (words, ...acts) => el('div', { class: 'hyp' }, words, el('div', { class: 'acts' }, acts)), act = (words, what) => el('button', { class: 'act', onclick: () => careDo(what) }, t(words));
  return el('div', { class: 'card', id: 'care' }, el('h2', {}, t('careTitle')), m.reports.length ? null : el('p', { class: 'muted' }, t('careNone')),
    m.reports.map((r) => line([el('div', { class: 'small muted' }, t('careLine', { by: r.by, who: r.who ?? '–', why: t(`reportWhy.${r.why}`) })), el('div', {}, r.text || '–')],
      r.who ? [act('hide', { do: 'hide', kind: r.kind, id: r.id }), act('careStop', { do: 'ban', id: r.whoId })] : null, act('careSettled', { do: 'settled', id: r.id }))),
    m.hidden.length ? [el('h3', {}, t('careHidden')), m.hidden.map((id) => line(el('span', { class: 'small' }, id), act('careShow', { do: 'hide', kind: id.startsWith('p-') ? 'post' : 'work', id, on: false })))] : null,
    m.banned.length ? [el('h3', {}, t('careStopped')), m.banned.map((p) => line(`@${p.handle}`, act('careAllow', { do: 'ban', id: p.id, on: false })))] : null);
}
/** Settings: delete everything one has on the server. */
function leaveCard() {
  return el('div', { class: 'card', id: 'leave-card' }, el('h2', {}, t('leaveTitle')), el('p', { class: 'small muted' }, t('leaveText')),
    el('button', { class: 'btn small ghost', id: 'leave', onclick: async () => {
      if (!window.confirm(t('leaveAsk')) || !await tell({ do: 'leave' })) return;
      state.published = state.published.map((v) => ({ ...v, sent: false, shared: false })); keepPublished();
      state.x = { ...state.x, session: undefined }; await readShared({ draw: false }); setX(null); go('home'); toast(t('leaveDone'));
    } }, t('leaveDo')));
}

// ---------- About ----------
// What the site is, who its analysts are and until when, then where every figure comes from: said once here, not under each box.
const toAbout = (id) => { go('about'); $(`#${id}`)?.scrollIntoView({ block: 'start' }); };
function renderAbout() {
  const live = priced() && Object.keys(state.quotes.bySymbol).length > 0, ai = state.social?.analysts.filter((p) => p.ai) ?? [];
  const works = state.social?.valuations.filter((v) => analyst(v.analyst).ai && state.companies[v.company]) ?? [], paras = (xs) => xs.filter(Boolean).map((p) => el('p', {}, p));
  const list = (xs, tag = 'ul') => el(tag, {}, xs.map((x) => el('li', {}, x)));
  const card = (id, title, ...inside) => el('section', { class: 'card about-card', id }, el('h2', {}, title), inside);
  const part = (title, ...xs) => el('div', { class: 'about-part' }, el('h3', {}, title), paras(xs));
  const pair = (...xs) => el('div', { class: 'about-pair' }, xs);
  const thinks = (p) => { go('analyst', { id: p.id }); $('[data-person="how"]')?.click(); };
  $('#screen-about').replaceChildren(
    pair(el('section', { class: 'card about-card', id: 'about' }, el('h1', {}, t('aboutTitle')), paras(t('about.what')),
      el('div', { class: 'about-jumps' }, ['analysts', 'join', 'method', 'figures', 'rules', 'you'].map((k) => el('button', { class: 'link-btn', 'data-jump': k, onclick: () => (k === 'method' ? go('method') : $(`#about-${k}`)?.scrollIntoView({ block: 'start' })) }, t(`about.jumps.${k}`))))),
      card('about-retire', t('about.retireTitle'), paras(t('about.retire')))),
    ai.length ? card('about-analysts', t('about.whoTitle'),
      paras([t('about.who', { n: ai.length, model: ai[0].model, works: new Set(works.map((v) => `${v.analyst} ${v.company}`)).size, stocks: new Set(works.map((v) => v.company)).size })]),
      el('div', { class: 'about-people' }, ai.map((p) => el('div', { class: 'about-person', 'data-analyst': p.id }, avatar(p), el('div', {}, el('strong', {}, analystLink(p)), el('p', {}, p.bio), el('button', { class: 'link-btn small', onclick: () => thinks(p) }, t('about.thinks', { name: p.name })))))),
      el('div', { class: 'about about-lists' }, el('div', {}, el('h3', {}, t('about.howTitle')), list(t('about.how'), 'ol')), el('div', {}, el('h3', {}, t('about.limitsTitle')), list(t('about.limits'))))) : '',
    pair(card('about-join', t('about.joinTitle'), paras([t('about.join')]), list(t('about.joinSteps'), 'ol'), paras([t('about.joinNow')]),
      el('div', { class: 'row' }, el('button', { class: 'btn small', onclick: () => go('mine') }, t('inviteButton')))),
      card('about-early', t('about.earlyTitle'), paras(t('about.early')), el('p', {}, ourXLink()))),
    methodPart(),
    card('about-figures', t('about.sourcesTitle'), el('div', { class: 'about' },
      part(t('about.figuresTitle'), t('about.figures')),
      part(t('about.pricesTitle'), t('about.prices', { provider: provider.name }), t('keyNote', { provider: provider.name })),
      part(t('about.marketTitle'), t('about.market'),
        live ? t('about.marketLive', { provider: provider.name, time: quoteTime() }) : [t('about.marketSample'), ' ', el('button', { class: 'link-btn', onclick: toPrices }, t('addKey'))]))),
    card('about-rules', t('about.rulesTitle'), paras([t('about.rules')]), list(t('about.ruleList')), paras([t('about.ruleCare')])),
    card('about-you', t('about.youTitle'), el('div', { class: 'about' },
      part(t('about.sharedTitle'), ...t('about.shared')),
      part(t('about.keptTitle'), t('about.kept')),
      part(t('about.xTitle'), t('about.x')))));
  renderLesson();
}

// ---------- My stocks ----------
// One line for each stock one follows or works on (decision 064): where it stands on the market, and one's own analysis of it,
// from draft to published. It replaces the panel on the right, the page My work and the lists of the profile.
function renderMine() {
  if (!state.social) return;
  const drafts = store.get('drafts', {});
  const ids = [...new Set([...state.myStocks, ...Object.keys(drafts), ...state.published.map((v) => v.company)])].filter((id) => state.companies[id]);
  const rows = ids.map((id) => {
    const c = state.companies[id], k = consensus(id), draft = drafts[id], done = state.published.find((v) => v.company === id);
    const r = draft ? weightedOf(c, state.models[id]) : done ? valuationOf(done) : null;
    return { id, c, k, draft, done, value: r?.ok ? r.perShare : null, last: reviewChange(k), gap: k.value != null && c.marketPrice ? marketGap(c.marketPrice, k.value) : null };
  });
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const star = (x) => { const on = state.myStocks.includes(x.id); return el('button', { class: 'star-btn', 'data-star': x.id, 'aria-pressed': String(on), title: t(on ? 'unfollowStock' : 'followStock', { name: x.c.name }), 'aria-label': t(on ? 'unfollowStock' : 'followStock', { name: x.c.name }), onclick: stop(() => (on ? removeStock(x.id) : addStock(x.id))) }, on ? '★' : '☆'); };
  const work = (x) => el('div', { class: 'my-work' },
    el('div', {}, x.draft || x.done ? el('strong', {}, x.value == null ? t('noValue') : money(x.value)) : null,
      el('div', { class: 'small muted' }, x.draft ? t('stateDraft', { date: dayMonth(x.draft.at.slice(0, 10)) }) : x.done ? t(x.done.shared === false ? 'statePrivate' : 'statePublished', { date: dayMonth(x.done.date) }) : t('stateNone'))),
    el('div', { class: 'my-acts' },
      el('button', { class: `btn small${x.draft ? '' : ' ghost'}`, 'data-work': x.id, onclick: stop(() => (!x.draft && x.done ? openValuation(x.done) : go('value', { id: x.id }))) }, t(x.draft ? 'workContinue' : x.done ? 'open' : 'workStart')),
      x.draft ? el('button', { class: 'link-btn small', onclick: stop(() => { if (window.confirm(t('dropDraftAsk', { name: x.c.name }))) { dropDraft(x.id); renderMine(); } }) }, t('workDrop')) : null));
  const others = state.order.filter((id) => !ids.includes(id));
  $('#screen-mine').replaceChildren(el('div', { class: 'card', id: 'my-stocks' }, el('h1', {}, t('myStocksTitle')), el('p', { class: 'muted' }, t('myStocksLead')),
    rows.length ? priceCall() : null,
    rows.length ? sortTable('my-stocks-table', [
      { key: 'name', label: t('rankStock'), text: true, by: (x) => x.c.name, cell: (x) => el('div', { class: 'star-name' }, star(x), el('div', {}, el('strong', {}, x.c.name), el('div', { class: 'small muted' }, x.c.ticker))) },
      { key: 'price', label: t('resMarket'), by: (x) => changeOf(x.c), cell: (x) => (x.c.marketPrice ? [money(x.c.marketPrice), el('div', { class: 'small' }, changeTag(x.c))] : noPrice()) },
      { key: 'avg', label: t('communityValue'), wide: true, by: (x) => x.k.value, cell: (x) => (x.k.value == null ? '–' : [money(x.k.value), el('div', { class: 'small muted' }, nAnalysts(x.k.n))]) },
      { key: 'gap', label: t('rankGap'), wide: true, by: (x) => x.gap, cell: (x) => (x.c.marketPrice ? gapMeter(x.gap, x.c, x.k.value) : noPrice()) },
      { key: 'last', label: t('lastReview'), wide: true, left: true, by: (x) => x.last?.date, cell: (x) => (x.last ? [`${x.last.who.name}, ${dayMonth(x.last.date)}`, el('div', { class: 'small muted' }, x.last.change == null ? t('firstReview') : t('movedAverage', { d: pctSigned(x.last.change, 1) }))] : '–') },
      { key: 'work', label: t('myAnalysisCol'), by: (x) => x.draft?.at ?? x.done?.date, cell: work },
    ], rows, { sort: { key: 'name', dir: 1 }, open: (x) => openCompany(x.id) }) : el('p', {}, t('myStocksEmpty')),
    others.length ? [el('h3', { class: 'sl-more' }, t('myStocksMore')), el('div', { class: 'row' }, others.map((id) => el('button', { class: 'btn small ghost', 'data-add': id, 'aria-label': t('addStockNamed', { name: state.companies[id].name }), onclick: () => addStock(id) }, `+ ${state.companies[id].name}`)))] : null,
    el('p', { class: 'small', style: 'margin:14px 0 0' }, el('button', { class: 'link-btn', onclick: () => $('#company-search')?.focus() }, t('findStock')))));
}

// ---------- Settings: what one sets once ----------
const PROBLEMS = ['key', 'limit', 'network'];
let changingKey = false;
/** The box of market prices: whether they come by themselves, the switch, and the key. */
function keyCard() {
  const how = priceState(), known = state.feed || state.feedKey;
  const input = el('input', { type: 'password', id: 'data-key', autocomplete: 'off', spellcheck: 'false', value: known ? '' : state.dataKey, placeholder: t('keyPlaceholder'), 'aria-label': t('keyPlaceholder') });
  const tell = async (body, done) => {
    const r = await fetch('/api/prices/key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((x) => x.json(), () => ({ error: 'network' }));
    if (r.error) { toast(t(`keyError.${PROBLEMS.includes(r.error) ? r.error : 'network'}`, { provider: provider.name })); return; }
    changingKey = false; toast(t(done));
    await refreshQuotes(); renderSettings();
  };
  const save = async () => {
    const k = input.value.trim();
    if (!k) { input.focus(); return; }
    // On the local copy the server keeps the key and reads the prices; elsewhere this browser does.
    if (!API) { await tell({ key: k }, 'feedStarted'); return; }
    setDataKey(k); await refreshQuotes(); renderSettings();
  };
  const forget = async () => { setDataKey(''); if (!API && known) await tell({ key: '' }, 'feedForgotten'); else { showPrices(); renderSettings(); } };
  const flip = () => tell({ on: !state.feed }, state.feed ? 'feedStopped' : 'feedStarted');
  // Two steps: get the key at the provider, then give it here (decision 092).
  const step = (n, ...body) => el('li', { id: `key-step-${n}` }, el('h3', {}, t(`keyStep${n}`, { provider: provider.name })), ...body);
  const form = el('ol', { class: 'key-steps' },
    step(1, el('p', { class: 'small muted' }, t('keyStep1Text', { provider: provider.name })),
      el('a', { class: 'btn small ghost', id: 'key-get', href: provider.signUp, target: '_blank', rel: 'noopener noreferrer' }, t('keyOpen', { provider: provider.name }))),
    step(2, el('p', { class: 'small muted' }, t(API ? 'keyStep2Text' : 'keyStep2Local', { provider: provider.name })),
      el('div', { class: 'row' }, input, el('button', { class: 'btn small', id: 'key-save', onclick: save }, t(changingKey ? 'keySaveNew' : API ? 'keySave' : 'feedStart')),
        changingKey ? el('button', { class: 'btn small ghost', onclick: () => { changingKey = false; renderSettings(); } }, t('cancelKey')) : null)));
  // Prices that come already are never offered again: the field shows only when there is something to set.
  const asks = changingKey || (how !== 'on' && !known);
  const settings = el('div', { class: 'row small' },
    !API && !known && state.dataKey ? el('button', { class: 'link-btn', id: 'feed-start', onclick: () => tell({ key: state.dataKey }, 'feedStarted') }, t('feedMove')) : null,
    known || state.dataKey ? el('button', { class: 'link-btn', id: 'key-change', onclick: () => { changingKey = true; renderSettings(); $('#data-key').focus(); } }, t('keyChange')) : null,
    known || state.dataKey ? el('button', { class: 'link-btn', id: 'key-remove', onclick: () => { if (window.confirm(t('keyRemoveAsk'))) forget(); } }, t('keyRemove')) : null);
  return el('div', { class: `card price-box ${how}`, id: 'key-card' },
    el('div', { class: 'price-head' },
      el('h2', {}, t('feedTitle')),
      el('span', { class: `price-pill ${how}` }, el('i', { 'aria-hidden': 'true' }), t(`priceState.${how}`)),
      known ? el('button', { class: 'flip', id: 'feed-switch', role: 'switch', 'aria-checked': String(state.feed), 'aria-label': t('feedSwitch'), onclick: flip }, el('i', {})) : null),
    el('p', { id: 'key-status', role: 'status' }, keyStatus()),
    asks ? null : el('p', { class: 'muted' }, t(known ? 'feedOn' : 'keyText', { provider: provider.name })),
    asks ? form : null,
    changingKey || !(known || state.dataKey) ? null : settings,
    el('p', { class: 'small muted' }, t('keyNote', { provider: provider.name })));
}
/** 'on': real prices come by themselves; 'problem': they should, and do not; 'off': none is shown. */
const priceState = () => (!priced() ? 'off' : state.quoteError ? 'problem' : 'on');
/** The sign in the header: whether prices come by themselves. It leads to the box where that is set. */
function renderPriceState() {
  const how = priceState(), says = how === 'off' && state.feedKey ? 'paused' : how;
  $('#price-state').className = `price-state ${how}`;
  $('#price-state').hidden = false;
  $('#price-state').title = keyStatus();
  $('#price-state').onclick = toPrices;
  $('#price-state').replaceChildren(el('i', { 'aria-hidden': 'true' }), el('span', { class: 'full' }, t(`priceSign.${says}`)), el('span', { class: 'brief' }, t(`priceSignShort.${says}`)));
  // The box itself follows, unless a key is being typed in it.
  const box = $('#key-card');
  if (onSettings() && box && !changingKey && !box.contains(document.activeElement) && ['', state.dataKey].includes($('#data-key')?.value ?? '')) box.replaceWith(keyCard());
}
function toPrices() {
  go('settings');
  $('#key-card')?.scrollIntoView({ block: 'center' });
  ($('#data-key') ?? $('#feed-switch'))?.focus({ preventScroll: true });
}
/** Draws the settings again, when they are on the screen. */
function renderSettings() { if (onSettings()) $('#person-body')?.replaceChildren(...settingsCards()); }
function settingsCards() {
  const account = el('div', { class: 'card', id: 'x-card' }, el('h2', {}, t('xAccount')),
    state.x
      ? [el('p', {}, el('strong', {}, `@${state.x.handle}`)), el('p', { class: 'muted' }, t('signedInText')),
        el('div', { class: 'row' }, el('a', { class: 'btn small ghost', href: `https://x.com/${encodeURIComponent(state.x.handle)}`, target: '_blank', rel: 'noopener noreferrer' }, xWords('profileOnX')))]
      : [el('p', { class: 'muted' }, t('profileSignedOut')), el('button', { class: 'btn small x-btn', onclick: openSignIn }, xWords('signInX'))]);
  // Two columns on a wide screen: who one is, then the prices.
  return [el('div', {}, account, pictureCard(), state.x ? tryFollowCard() : null, signedIn() ? leaveCard() : null), el('div', {}, keyCard())];
}
/** The Alerts tab of one's own page: what has come, and what one wants to be told. */
function alertsCards() {
  const prefs = el('div', { class: 'card', id: 'alert-prefs' }, el('h2', {}, t('alertsSettings')),
    Object.keys(state.prefs).map((k) => el('label', { class: 'toggle' }, el('span', {}, t(`alertOptions.${k}`)),
      el('span', { class: 'switch' }, el('input', { type: 'checkbox', checked: state.prefs[k], onchange: (e) => { state.prefs[k] = e.target.checked; store.set('prefs', state.prefs); } }), el('span', {})))),
    el('h3', { style: 'margin-top:12px' }, t('channel')),
    el('div', { class: 'channel' }, icon('alerts'), t('channelName')),
    el('p', { class: 'small muted', style: 'margin-top:8px' }, t('channelNote')));
  return [careCard(), el('div', { class: 'card', id: 'alerts-card' }, el('h2', {}, t('alertsTitle')), el('p', { class: 'muted' }, t('alertsNone'))), prefs].filter(Boolean);
}

// ---------- Support ----------
function openSupport(p) {
  const sel = { currency: 'usdw', monthly: 1, tip: 1 };
  const AMOUNTS = { usdw: { monthly: ['3 USDw', '5 USDw', '10 USDw'], tip: ['1 USDw', '2 USDw', '5 USDw'] }, minima: { monthly: ['30 MINIMA', '50 MINIMA', '100 MINIMA'], tip: ['10 MINIMA', '20 MINIMA', '50 MINIMA'] } };
  const body = el('div', {});
  const note = el('div', { class: 'preview-note', hidden: true }, t('previewDone'));
  const group = (kind) => el('div', { class: 'options', role: 'group' }, AMOUNTS[sel.currency][kind].map((label, i) =>
    el('button', { class: 'opt num', 'aria-pressed': String(sel[kind] === i), onclick: () => { sel[kind] = i; draw(); } }, kind === 'monthly' ? t('perMonth', { amount: label }) : label)));
  const draw = () => body.replaceChildren(
    el('div', { class: 'person' }, avatar(p), el('h2', { style: 'margin:0' }, t('supportTitle', { name: p.name }))),
    el('p', { class: 'muted', style: 'margin-top:10px' }, t('supportIntro')),
    el('h3', {}, t('payIn')),
    el('div', { class: 'tabs', role: 'tablist' },
      el('button', { role: 'tab', 'aria-selected': String(sel.currency === 'usdw'), onclick: () => { sel.currency = 'usdw'; draw(); } }, t('usdw')),
      el('button', { role: 'tab', 'aria-selected': String(sel.currency === 'minima'), onclick: () => { sel.currency = 'minima'; draw(); } }, t('minima'))),
    el('h3', {}, t('monthly')), group('monthly'),
    el('h3', { style: 'margin-top:10px' }, t('tip')), group('tip'),
    el('button', { class: 'btn block', style: 'margin-top:12px', onclick: () => { note.hidden = false; } }, t('previewButton')),
    note);
  draw();
  openSheet(body);
}

// ---------- Alerts ----------
// ---------- The AI analysts (decision 065) ----------
/** Puts them and their analyses beside the others. Their levels are kept per block of time; the government curve is that of the day of the work. */
function addAiAnalysts(ai) {
  if (!ai) return;
  state.social.analysts.push(...ai.analysts.map((p) => ({ ...p, model: ai.model })));
  const path = (v, xs) => v.lengths.flatMap((n, i) => Array(n).fill(xs[i] / 100));
  state.social.valuations.push(...ai.valuations.map(({ levels, ...v }) => ({ ...v, scenarios: levels.map((s) => ({ name: s.name, weight: s.weight, retMode: 'spread', rf: ai.curves[v.rfDate], rfDate: v.rfDate, path: { growth: path(v, s.growth), margin: path(v, s.margin), ret: path(v, s.spread) } })) })));
}
// ---------- Start ----------
async function init() {
  $('#app-name').textContent = t('appName');
  $('#tagline').textContent = t('tagline');
  // The logo, name and catch phrase lead to Home; on Home they reload it, from the top (decision 098): analyses being
  // worked on are kept in this browser, so none is lost. Opening it in a new tab works as for any link.
  $('#brand').addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (state.screen === 'home') { window.scrollTo({ top: 0 }); location.reload(); return; }
    if (!state.social) return;
    closeSheet(); go('home'); refreshQuotes();
  });
  $('#sample-note').replaceChildren(ourXLink(), ' · ', el('span', { id: 'version', class: 'num' }, VERSION));
  $('#sheet-backdrop').addEventListener('click', closeSheet);
  renderAccount();
  $('#header-search').replaceChildren(searchBox());
  // What sits under the header (the small value bar) needs the header's height, which changes with the width.
  new ResizeObserver(([e]) => document.documentElement.style.setProperty('--head-h', `${Math.round(e.target.getBoundingClientRect().height)}px`)).observe($('#top'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  // All files are asked for at once: one after another, the first page took over three seconds online.
  // A file that comes wrong, as in the minute after a publication, is asked for again, twice.
  const json = async (name) => {
    for (let again = 0; ; again++) {
      try { const r = await fetch(`data/${name}.json`, again ? { cache: 'reload' } : {}); if (!r.ok) throw new Error(`${name}: ${r.status}`); return await r.json(); }
      catch (e) { if (again === 2) throw e; await new Promise((r) => { setTimeout(r, 700 * (again + 1)); }); }
    }
  };
  const maybe = (name) => json(name).catch(() => null);
  const later = { guidance: json('guidance'), industries: maybe('industries'), sic: maybe('sic'), ai: maybe('ai-analysts'),
    companies: json('index').then((list) => Promise.all(list.map(async ({ id }) => [id, await json(id)]))) };
  for (const p of Object.values(later)) p.catch(() => {}); // a fault is said where the file is used
  state.treasury = await json('treasury');
  state.rf = toHorizon(quarterRates(state.treasury.par));
  state.guidance = await later.guidance;
  // The SEC's industry codes: their names, and the code of each company. The page works without the file.
  state.industries = await later.industries;
  state.sic = await later.sic ?? { names: {}, companies: {} };
  for (const [id, c] of await later.companies) {
    state.companies[id] = c;
    state.order.push(id);
    state.models[id] = openModel(c);
  }
  for (const x of Object.values(store.get('companies', {}))) { try { addCompany(x.company, x.guidance); } catch { /* kept by an older version */ } }
  // Nobody is invented (decision 100): the AI analysts, and the reader. `readers` and `posts` wait for a store shared between visitors.
  state.social = { analysts: [], readers: [], valuations: [], posts: [] };
  addAiAnalysts(await later.ai);
  aiOnly = { analysts: state.social.analysts, valuations: state.social.valuations };
  applyQuotes();
  const back = await returnFromX();
  // What people shared is waited for a little; an address that leads to it waits until it is there.
  const first = readShared({ draw: false }).then(() => (back ? firstSteps() : readMine()));
  await (/^#(analysis\/w-|people\/x-)/.test(location.hash) ? first : Promise.race([first, new Promise((r) => { setTimeout(r, 2500); })]));
  const route = () => {
    const [screen, name] = pageAt(location.hash), stock = STOCK_PAGES.includes(screen) && name ? stockAt(state.companies, name) : null;
    if (STOCK_PAGES.includes(screen) && name && !stock) openTyped(screen, name);
    else go(screen, { id: stock ?? name, scroll: false, replace: true });
  }; // an old address gives way to the new one, so Back does not return to it
  route();
  refreshQuotes();
  startAutoRefresh();
  first.then(() => { drawShared(); return publishWaiting(); });
  setInterval(() => { if (!document.hidden) readShared(); }, REFRESH_MS);
  window.addEventListener('hashchange', () => { closeSheet(); route(); });
}
init().catch((e) => { console.error(e); document.body.prepend(el('div', { class: 'price-call', id: 'not-started', role: 'alert', style: 'margin:16px' }, el('div', {}, t('couldNotStart')), el('button', { class: 'btn small', onclick: () => location.reload() }, t('tryAgain')))); });

// For checks from a test browser.
window.__deanalyst = { state, update, showPrices, renderPeriods, MIN_SPREAD };
