// DeAnalyst mock-up: the page. Maths in valuation.js, words in strings.js, figures in data/.
import {
  periodsFromLengths, editPeriods, pathFromPeriods, periodsFromPath, horizonOf, valueWeighted, sensitivity, solveImplied, impliedShift, recentTrend, gap, shiftPath,
  KEYS, MAX_QUARTERS, SENSITIVITY_STEPS, MIN_SPREAD,
} from './valuation.js';
import { parAt, CURVE_QUARTERS, quarterRates } from './rates.js';
import { opened, storiesOf } from './view.js';
import { salesBase, isRunning, ran, climb, paced, APART_LENGTHS, rebase, evenGrowth, evenScenarios, firstYearApart, startingPoint, ONE_CASE, besideCase, startMargin, isProperty, spareCash, owedOf, recentPace, returnStep, usualMargin, growthPoint, HARD_TO_VALUE, moneyEarns, cashBefore, cashWindow, NEW_MONEY_EARNS, COMMON_GROWTH, startGrowth, START_LENGTHS, PLAN_LENGTHS, USUAL_SPREAD, lossKind } from './start.js';
import { t } from './strings.js';
import { daysBetween, expectedRelease, fetchCalendar, orderResults, salesAhead, quarterBehind, ownQuarterName, stepQuarter } from './results.js';
import { SECTORS, SIZES, findStocks, sectorOf, sizeOf } from './groups.js';
import { analystsMiddle, analystWeight, countedOf, freshWorks, latestOfEach, notCounted, resultsAfter, varied, voices, workKey } from './community.js';
import { FIELDS, coversIt } from './fields.js';
import { VERSION } from './version.js';
import { nextStep, versionIn } from './update.js';
import { placed, stepped } from './order.js';
import { analysisRows, csvName, csvOf } from './csv.js';
import { MOST_SCENARIOS, QUARTERS, mainScenario, sideRows, sideTints } from './side.js';
import { idNow, movedKeys, movedList, movedPosts, movedShared, movedWorks } from './moved.js';
import { layOver, newerRates, withReviews } from './fresh.js';
import { curveOn, trackOf } from './track.js';
import { historyOf } from './history.js';
import { aheadOn, newsOn, partsFor, rateMove } from './today.js';
import { summaryOf, differences, checks, rootOf, versionsOf } from './review.js';
import { cashOver, returnBeside } from './factsheet.js';
import { threads, pieces, stocksOf, inOrder } from './talk.js';
import { fitPost, postLength, X_LIMIT } from './xpost.js';
import { onCompany } from './mymodel.js';
import { DETAILED, FINE, SIMPLE, edgesIn, isEdge, joined, levelled, snap } from './cells.js';
import { MANAGE_MOST, REVIEWS, SWARMS, SWARM_MOST, cleanAnalyst, cleanSwarm, dressedSwarm, movesFrom, ownsSwarm, setGuests, swarmAt, swarmOf, withPictures } from './swarms.js';
import { stockAt, stockName, tickerOf } from './address.js';
import { averagePath, fillLevels, growthPath } from './fill.js';
import { enteredCompany, enteredFacts, typedNumber, typicalOf, wrongFigures } from './entered.js';
import { classify, comparedWith, fourDigits, sameAt, goodMargin, DIVISIONS } from './classify.js';
import { historyLevel, industriesOf, levelKey, byYear, usualOf, partAbove } from './industry.js';
import { PROVIDERS, FUNDS, dayChange, marketGap, rankGaps, fetchQuotes, inTurns } from './prices.js';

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

// The name of a quarter, and of the forecast quarter q (0 is the first after the last reported one).
const qOfDate = (d) => `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`;
// A quarter is named by its end date less two weeks: Coca-Cola's quarter ending 2 October is the July to September one.
const qEnd = (iso) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 14); return d; };
const calendarName = (iso) => qOfDate(qEnd(iso));
/** What the company itself calls a quarter: "Q2 2027" (decision 137). Null when that is not known: figures typed by the reader, or a year ending around January, which companies name either way. */
function ownName(c, iso) {
  const x = c.entered || c.blank ? '' : ownQuarterName(iso, c.latest.fiscalYearEnd, state.covered?.[c.id]?.named);
  return x.includes(' ') ? x : null;
}
/** The name shown everywhere: the company's own, else the calendar's. */
const qName = (c, iso) => ownName(c, iso) ?? calendarName(iso);
const forecastQ = (c, q) => stepQuarter(qName(c, c.quarters.at(-1).end), q + 1);
const monthOf = (iso) => qEnd(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** For a company whose year does not end in December, which months its next quarter covers. */
const quarterKey = (c) => (c.entered || c.blank || calendarName(c.latest.fiscalYearEnd).startsWith('Q4') && qEnd(c.latest.fiscalYearEnd).getUTCMonth() === 11 ? null : t('quarterKey', { q: qName(c, c.quarters.at(-1).end), month: monthOf(c.quarters.at(-1).end) }));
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
const hasCash = (c) => !!cashWindow(c.quarters);
/** A reported quarter's free cash flow; its net profit for a company whose filings give no cash flow; null when only this quarter lacks it. */
const flowOf = (c, x) => (hasCash(c) ? x.fcf ?? null : x.netIncome);
/** Words about past figures: another version when they are the reader's own (decision 114). */
const say = (c, key, vars) => t(c.entered ? `${key}Own` : key, vars);
function facts(c) {
  if (c.entered) return enteredFacts(c);
  const q = c.quarters, usual = usualMargin(q);
  const ttm = sum(q.slice(-4).map((x) => x.revenue));
  const prev = sum(q.slice(-8, -4).map((x) => x.revenue));
  return {
    ttm, ttmGrowth: ttm / prev - 1, pace: recentPace(q, c.years),
    ttmMargin: sum(q.slice(-4).map((x) => x.netIncome)) / ttm,
    // Free cash flow (decision 061): null when the filings do not give it for the last four quarters.
    cashMargin: hasCash(c) ? sum(cashWindow(q).map((x) => x.fcf)) / sum(cashWindow(q).map((x) => x.revenue)) : null,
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
const tidyIndustry = (s) => { if (/video tape rental/i.test(s)) return 'Video rental and streaming'; const low = s.toLowerCase().replace(/^(services|retail|wholesale)-/, '').replace(/,? ?\bnec\b/g, ', not elsewhere classified').replace(/ & /g, ' and '); return low[0].toUpperCase() + low.slice(1); };
/** The way up from a page (decision 175): its sector, its industry, and where one is; on the pages of a sector or an industry, Sectors before them (206). steps: [[words, act]]; the last one is the page itself. */
const sectorsStep = () => [t('sectorsTitle'), () => go('sectors')];
const crumbs = (...steps) => el('nav', { class: 'crumbs small', 'aria-label': t('crumbsLabel') }, steps.filter(Boolean).map(([words, act], i) => [i ? el('span', { class: 'sep', 'aria-hidden': 'true' }, '›') : null, act ? el('button', { class: 'link-btn', onclick: act }, words) : el('span', { 'aria-current': 'page' }, words)]));
/** From a stock: its sector and its industry, when the SEC gives it a code. */
function stockCrumbs(c) {
  const code = fourDigits(codeOf(c)), sector = sectorOfStock(c);
  return crumbs(sector && [sectorName(sector), () => go('sector', { id: sector })], code && [codeName(code), () => openIndustry(code, sector)], [c.name]);
}
// What a review of news and filings found about each company, for readers (decision 272). Read once, when a page of a stock needs it.
let knownAll = null;
const readKnown = () => (knownAll ??= fetch('data/known.json').then((r) => (r.ok ? r.json() : {})).catch(() => { knownAll = null; return {}; }));
/** A warning where a company owes more, less its cash, than all its shares cost (decision 335): by the price the reader sees, else by our last count, which keeps the names only. */
let owesAll = null;
const readOwes = () => (owesAll ??= fetch('data/owes.json').then((r) => (r.ok ? r.json() : { companies: [] })).catch(() => { owesAll = null; return { companies: [] }; }));
function owesCard(c) {
  const owed = c.blank || c.entered ? 0 : owedOn(c), card = el('div', { class: 'card', id: 'owes-card', hidden: true }, el('strong', {}, t('owesTitle')), ' ', t('owesNote', { name: c.name, net: bigMoney(owed) }));
  if (owed > 0 && c.id !== 'carmax') readOwes().then((x) => { card.hidden = !(c.livePrice && c.marketPrice > 0 ? owed > c.marketPrice * c.latest.shares : x.companies.includes(c.id)); }); // CarMax owes what it lends on to its buyers
  return card;
}
/** What a reader must know of a company: first why its figures are not like the others' (decision 176), then what was found, each with its source, until it reports a newer quarter. */
function remarksCard(c) {
  const more = isRunning(c.quarters ?? []) ? [t('runningNote', { name: c.name, sales: bigMoney(c.quarters.at(-1).revenue), was: bigMoney(c.quarters.at(-5).revenue) })] : [], xs = [...(c.remarks ?? []), ...more];
  const list = el('ul', {}, xs.map((x) => el('li', {}, x))), card = el('div', { class: 'card', id: 'remarks', hidden: !xs.length }, el('h2', {}, t('remarksTitle', { name: c.name })), list);
  readKnown().then((all) => {
    const x = Object.hasOwn(all, c.id) ? all[c.id] : null;
    if (!x || !card.isConnected || x.with !== c.quarters?.at(-1)?.end) return;
    card.hidden = false;
    list.before(help(t('knownNote')));
    if (x.displaced) list.append(el('li', {}, t('knownDisplaced', { how: x.displaced })));
    list.append(...x.lines.map((l) => el('li', {}, l.text, ' ', el('span', { class: 'small muted' }, l.url ? el('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.from) : l.from ?? t('knownOwn')))));
  });
  return card;
}
/** The size of a stock, which leads to the list of those of its size. */
function classLine(c) {
  const size = sizeOfStock(c);
  return size ? el('div', { class: 'class-line small muted', id: 'class-line' }, el('button', { class: 'tag', onclick: () => listStocks({ size }) }, sizeName(size))) : null;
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
/** The same for a published analysis, with the return its value uses: its own and what is added for debt (decision 185). */
const askedOf = (v) => { const x = viewOf(evenScenarios(scenariosOf(v), v.base?.recent)); return { ...x, spread: x.spread + (valuationOf(v).extra ?? 0) }; };
/** Whose voice an analysis is: that of its swarm on that stock, which counts once (decision 255), or null for a person's own. */
const voiceOf = (v) => { const s = swarmOf(analyst(v.analyst)); return s ? `${s.id} ${v.company}` : null; };
/** The middle one of several analyses for each figure, as for their value (decision 190), or null when there is none. */
function viewsMiddle(vals) {
  if (!vals.length) return null;
  const vs = vals.map((v) => ({ ...askedOf(v), voice: voiceOf(v) })), of = (k) => median(voices(vs, (x) => x[k], (x) => x.voice));
  return { n: vals.length, margin: of('margin'), growth: of('growth'), spread: of('spread') };
}
/**
 * The sales growth the price implies (decision 044): the average growth of the first 10 years at which these scenarios'
 * weighted value is the market price, everything else as set. Null without a price, or when no growth alone reaches it.
 */
function impliedGrowth(c, scens, h) {
  if (!(c.marketPrice > 0)) return null;
  const list = sum(scens.map((s) => s.weight)) > 0 ? scens : scens.map((s) => ({ ...s, weight: 1 }));
  const r = impliedShift(baseOf(c, h), list.map((s) => ({ weight: s.weight, path: eff(s) })), 'growth', c.marketPrice);
  return r.ok ? viewOf(evenScenarios(list, baseOf(c, h).recent)).growth + r.delta : null;
}
/** The analyses that count on each stock of the same industry level as `c`. */
const industryAnalyses = (c, b) => state.order.filter((id) => (b.level === 'chosen' ? b.ours.includes(id) : sameAt(b.level, codeOf(c), codeOf(state.companies[id])))).flatMap((id) => consensus(id).xs.map((x) => x.v));
/** What the company is compared with: a group chosen for it where its official industry does not fit (decision 203), else that industry. */
const likeOf = (c) => comparedWith({ id: c.id, code: codeOf(c), levels: state.industries?.levels, names: state.sic?.names ?? {}, fits: state.fits });
const benchOf = (c) => likeOf(c).bench;
const levelNameOf = (b) => (b.level === 'group' || b.level === 'industry' ? (b.name ? tidyIndustry(b.name) : t('classCode', { code: b.code })) : b.name);
const numCell = (x) => el('td', { class: 'num' }, x == null ? '–' : x < 0 ? `−${pct(-x)}` : pct(x));
/** Margin, growth (with the growth the price implies) and spread side by side: the company (when asked), `own` ({ head, scens }), the analysts on the stock, the industry. */
function compareTable(c, b, own, withCompany) {
  const f = withCompany ? facts(c) : null;
  const reviews = consensus(c.id).xs.map((x) => x.v), on = viewsMiddle(reviews), inInd = industryAnalyses(c, b), ind = viewsMiddle(inInd);
  const view = viewOf(evenScenarios(own.scens, baseOf(c, own.holder).recent));
  view.spread += valueWeighted(baseOf(c, own.holder), own.scens.map((s) => ({ weight: s.weight, path: eff(s) }))).extra ?? 0;
  const priced = c.marketPrice > 0, asked = priced ? reviews.map((v) => impliedGrowth(c, scenariosOf(v), v)).filter((x) => x != null) : [];
  // The industry's figure is of net profit: the filings of 1,500 companies were read for that only.
  const cells = (id, label, company, ownValue, analysts, industry) => el('tr', { 'data-row': id }, el('td', {}, label), f ? numCell(company) : null, numCell(ownValue), numCell(analysts), numCell(industry));
  const row = (id, label, company, k, industry) => cells(id, label, company, view[k], on?.[k], industry);
  return [
    el('div', { class: 'calc-wrap' }, el('table', { class: 'calc compare' },
      el('thead', {}, el('tr', {}, el('th', {}), f ? el('th', { class: 'num' }, t('compareCompany', { name: c.name })) : null, el('th', { class: 'num' }, own.head), el('th', { class: 'num' }, t('compareAnalysts', { n: on?.n ?? 0 })), el('th', { class: 'num' }, t(b.level === 'chosen' ? 'compareGroup' : 'compareIndustry')))),
      el('tbody', {},
        row('margin', t('compareCash'), f?.cashMargin, 'margin', null),
        cells('profit', t('compareMargin'), facts(c).ttmMargin, null, null, b.margin),
        row('growth', t('compareGrowth'), f?.ttmGrowth, 'growth', b.growth),
        priced ? cells('implied', t('compareImplied'), null, impliedGrowth(c, own.scens, own.holder), asked.length ? median(asked) : null, null) : null,
        row('spread', t('compareSpread'), null, 'spread', ind?.spread)))),
  ];
}
/** What the columns of that table are, for its "?". */
function compareHelp(c, b) {
  const inInd = industryAnalyses(c, b), stocks = new Set(inInd.map((v) => v.company)).size;
  return [t('compareColumns'), ' ', inInd.length ? t('compareSpreadNote', { n: inInd.length, m: stocks }) : t('compareSpreadNone'),
    b.growthLong != null ? ` ${t('compareLong', { span: state.industries.span, g: pctSigned(b.growthLong) })}` : ''];
}
// ---------- The history of the industries (decision 153) ----------
// Read when a page first needs it: what each industry's companies did since 2010, those bought or failed since included.
let histories = null, drawRarity = null;
const readHistories = () => (histories ??= fetch('data/history.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch(() => { histories = null; return null; }));
const HISTORY_KEYS = ['g', 'm', 'f'];
const codeName = (code) => { if (code === 'all') return t('historyAll'); if (SECTORS.includes(code)) return t('sectorAsLevel', { name: sectorName(code) }); const l = classify(String(code).padEnd(4, '0'), state.sic?.names ?? {}); const x = /^[A-J]$/.test(code) ? DIVISIONS.find((d) => d.code === code) : l?.[String(code).length - 1]; return !x?.name ? t('classCode', { code }) : String(code).length > 2 ? tidyIndustry(x.name) : x.name; };
/** One figure over the years: the middle company as a line, the middle half as a band, and the company itself when there is one. */
function historyChart(k, h, data, own, name) {
  const box = el('div', { class: 'history-chart' }), cut = el('p', { class: 'small muted h-cut' }), pts = byYear(h, k, data.from), mine = (own?.[k] ?? []).map((v, i) => (v == null ? null : { year: data.from + i, v: v / 1000 })).filter(Boolean);
  const draw = () => {
    const W = Math.max(240, Math.round(box.clientWidth || 320)), H = 170, L = 42, R = 8, T = 8, B = 20, n = data.to - data.from;
    const inside = pts.flatMap((p) => [p.low, p.high]), span = Math.max(...inside) - Math.min(...inside);
    // A wild year of the company alone does not flatten the industry: it is cut at the edge, and its figure stays in the tip and the table.
    const lo = Math.min(0, ...inside, ...mine.map((p) => Math.max(p.v, Math.min(...inside) - span))), hi = Math.max(0, ...inside, ...mine.map((p) => Math.min(p.v, Math.max(...inside) + span)));
    const x = (y) => L + ((y - data.from) / n) * (W - L - R), y = (v) => T + ((hi - clamp(v, lo, hi)) / (hi - lo || 1)) * (H - T - B), step = niceStep((hi - lo) / 4 || 0.01);
    const sv = svg('svg', { class: 'hist-svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': t('historyAria', { label: t(`historyKey.${k}`), a: data.from, b: data.to }) });
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) { sv.append(svg('line', { class: Math.abs(v) < 1e-9 ? 'base' : 'grid', x1: L, x2: W - R, y1: y(v), y2: y(v) })); svgText(sv, 'axis', L - 5, y(v) + 4, signedPct(v), 'end'); }
    for (let yr = data.from; yr <= data.to; yr += 5) svgText(sv, 'axis', x(yr), H - 5, String(yr), yr === data.from ? 'start' : yr === data.to ? 'end' : 'middle');
    // A year without enough companies breaks the line.
    const runs = (xs) => xs.reduce((a, p) => { if (a.at(-1)?.at(-1)?.year === p.year - 1) a.at(-1).push(p); else a.push([p]); return a; }, []), line = (ps, f) => ps.map((p, i) => `${i ? 'L' : 'M'}${x(p.year).toFixed(1)},${y(f(p)).toFixed(1)}`).join('');
    for (const r of runs(pts)) sv.append(svg('path', { class: 'h-band', d: `${line(r, (p) => p.high)}${line([...r].reverse(), (p) => p.low).replace('M', 'L')}Z` }), svg('path', { class: 'h-mid', d: line(r, (p) => p.mid) }));
    for (const r of runs(mine)) sv.append(svg('path', { class: 'h-own', d: line(r, (p) => p.v) }));
    for (const p of [...mine.filter((q) => !mine.some((o) => Math.abs(o.year - q.year) === 1))]) sv.append(svg('circle', { class: 'h-dot', cx: x(p.year), cy: y(p.v), r: 3 }));
    for (let yr = data.from; yr <= data.to; yr++) {
      const p = pts.find((q) => q.year === yr), o = mine.find((q) => q.year === yr);
      if (!p && !o) continue;
      sv.append(withTip(svg('rect', { class: 'hit', x: x(yr) - (W - L - R) / n / 2, y: T, width: (W - L - R) / n, height: H - T - B }), [yr, p ? t('historyTip', { mid: signedPct(p.mid), low: signedPct(p.low), high: signedPct(p.high) }) : null, o ? `${name}: ${signedPct(o.v)}` : null].filter(Boolean).join(' · ')));
    }
    box.replaceChildren(sv);
    const off = mine.filter((p) => p.v > hi + 1e-9 || p.v < lo - 1e-9);
    cut.replaceChildren(off.length ? t('historyCut', { name, years: off.map((p) => `${p.year}: ${signedPct(p.v)}`).join(', ') }) : ''); // a point at the edge does not pass for its real figure
  };
  new ResizeObserver((es) => { const w = Math.round(es[0].contentRect.width); if (w && w !== box.drawn) { box.drawn = w; draw(); } }).observe(box);
  return el('div', {}, el('h3', {}, t(`historyKey.${k}`)), box, cut);
}
/** What scenarios say of the first five years, by their weights: growth a year and the free cash flow margin. */
function firstFive(scens) {
  const total = sum(scens.map((s) => s.weight)), w = (s) => (total > 0 ? s.weight / total : 1 / scens.length), over = (k) => sum(scens.map((s) => w(s) * mean(s.path[k].slice(0, 20))));
  return { g: over('growth'), f: over('margin') };
}
const partWords = (p) => (p == null ? '–' : t(p <= 0.05 ? 'historyFew' : p >= 0.95 ? 'historyMost' : 'historyPart', { p: pct(Math.round(p * 20) / 20, 0) }));
/** How five years went for the companies of a level; with a forecast beside it when there is one. view: { head, five } or null. */
function fiveTable(h, view) {
  const f = h.five, row = (k) => f[k] && el('tr', { 'data-five': k }, el('td', {}, t(`historyFive.${k}`)), [0, 4, 8].map((i) => el('td', { class: 'num' }, signedPct(f[k][i] / 1000))),
    view ? [el('td', { class: 'num strong' }, view.five[k] == null ? '–' : signedPct(view.five[k])), el('td', { class: 'num' }, view.five[k] == null ? '–' : partWords(partAbove(f[k], view.five[k])))] : null);
  return el('div', { class: 'calc-wrap' }, el('table', { class: 'calc five-table' }, el('thead', {}, el('tr', {}, el('th', {}), ['historyLow', 'historyMid', 'historyHigh'].map((k) => el('th', { class: 'num' }, t(k))), view ? [el('th', { class: 'num' }, view.head), el('th', { class: 'num' }, t('historyBetter'))] : null)), el('tbody', {}, HISTORY_KEYS.map(row).filter(Boolean))));
}
/** Every figure of the graphs, as a table: for reading, copying, and for those who do not see the graphs. */
function yearsTable(h, data, own) {
  const cell = (k, i) => { const x = h[k]?.[i]; return el('td', { class: 'num' }, x ? signedPct(x[1] / 1000) : '–', x ? el('div', { class: 'small muted' }, t('to', { a: signedPct(x[0] / 1000), b: signedPct(x[2] / 1000) })) : null); }, one = (k, i) => el('td', { class: 'num' }, own?.[k]?.[i] == null ? '–' : signedPct(own[k][i] / 1000));
  const years = Array.from({ length: data.to - data.from + 1 }, (_, i) => i).reverse(), keys = HISTORY_KEYS.filter((k) => h[k]);
  return el('details', { class: 'years-table' }, el('summary', {}, t('historyTable')), el('div', { class: 'calc-wrap' }, el('table', { class: 'calc' },
    el('thead', {}, el('tr', {}, el('th', {}, t('historyYear')), el('th', { class: 'num' }, t('historyCount')), keys.map((k) => [el('th', { class: 'num' }, t(`historyKey.${k}`)), own ? el('th', { class: 'num' }, t('historyOwn')) : null]))),
    el('tbody', {}, years.map((i) => el('tr', {}, el('td', {}, String(data.from + i)), el('td', { class: 'num' }, String(h.n[i])), keys.map((k) => [cell(k, i), own ? one(k, i) : null])))))));
}
function historyBody(h, data, { own = null, name = '', view = null } = {}) {
  const keys = HISTORY_KEYS.filter((k) => h[k]?.some(Boolean));
  return [
    el('div', { class: 'legend' }, el('span', {}, el('i', { class: 'ln h-mid-key' }), t('historyMidKey')), el('span', {}, el('i', { class: 'sw h-band-key' }), t('historyBandKey')), own ? el('span', {}, el('i', { class: 'ln h-own-key' }), name) : null),
    el('div', { class: 'history-charts' }, keys.map((k) => historyChart(k, h, data, own, name))),
    h.five ? [subHead(el('h3', {}, t('historyFiveTitle')), t('historyFiveNote', { n: h.five.n.toLocaleString('en-US'), c: h.five.companies }), view ? t('historyRare') : null), el('div', { class: 'five-box' }, fiveTable(h, view?.()))] : null,
    yearsTable(h, data, own)];
}
/** The card on the pages of a stock. view(): the forecast shown there, { head, five }, or null. */
function historyCard(c, view) {
  const card = el('div', { class: 'card', id: 'history-card', hidden: true });
  drawRarity = null;
  readHistories().then((data) => {
    const past = likeOf(c).past, l = data && historyLevel(past, data, state.sic?.names ?? {}, sectorOfStock(c)), code = fourDigits(codeOf(c));
    if (!l || !card.isConnected) return;
    const own = data.own?.[Number(c.cik)] ?? null;
    card.hidden = false;
    card.replaceChildren(el('div', { class: 'card-head' }, el('h2', {}, t('historyTitle', { from: data.from })), el('button', { class: 'link-btn small', onclick: () => openIndustry(code ?? 'all', sectorOfStock(c)) }, t('historyMore'))),
      help(t(l.code === 'all' ? 'historyLevelAll' : 'historyLevel', { level: codeName(l.code), n: l.h.n.at(-1) }), past !== codeOf(c) ? t('historyFit') : null, t('historyNote')), ...historyBody(l.h, data, { own, name: c.name, view }).flat().filter(Boolean));
    drawRarity = () => { if (card.isConnected && l.h.five) card.querySelector('.five-box')?.replaceChildren(fiveTable(l.h, view())); };
  });
  return card;
}
// ---------- Sectors, one sector, one industry (decision 175) ----------
// Three levels, from wide to narrow, then the stock. An industry may be reached from two sectors, when we put one of its stocks in another by hand: the way back is the one taken.
let viaSector = null, drawSectors = null;
const openIndustry = (code, sector = null) => { viaSector = sector; go('industry', { id: code }); };
const sectorsFilter = { q: '', view: null };
const coveredRows = () => state.order.map(stockRow).filter((x) => x.covered);
const industriesHere = (data) => industriesOf(data, coveredRows());
/** What a history says in one line: how many companies, a usual year, and the five years that followed. */
const historyLine = (h) => ({ n: h?.n.at(-1) ?? null, g: h ? usualOf(h, 'g') : null, m: h ? usualOf(h, 'm') : null, f: h ? usualOf(h, 'f') : null, mid: h?.five ? h.five.g[4] / 1000 : null, high: h?.five ? h.five.g[8] / 1000 : null });
const figureCol = (k, wide = false) => ({ key: k, label: t(`industriesCol.${k}`), wide, by: (r) => r[k], cell: (r) => (r[k] == null ? '–' : signedPct(r[k])) });
const historyCols = () => [figureCol('g'), figureCol('m'), figureCol('f', true), figureCol('mid', true), figureCol('high', true)];
const countCol = (k) => ({ key: k, label: t(`industriesCol.${k}`), wide: k === 'n', by: (r) => r[k], cell: (r) => (r[k] == null ? '–' : r[k].toLocaleString('en-US')) });
const industryLine = (x) => ({ id: x.code, name: codeName(x.code), sector: x.sectors[0], here: x.stocks.length, ...historyLine(x.h) });
function industriesTable(id, rows, open, where = false) {
  return sortTable(id, [{ key: 'name', label: t('industriesCol.name'), text: true, left: true, by: (r) => r.name, cell: (r) => [el('strong', {}, r.name), where && r.sector ? el('div', { class: 'small muted' }, sectorName(r.sector)) : null] }, countCol('here'), countCol('n'), ...historyCols()], rows, { sort: { key: 'here', dir: -1 }, open });
}
/** Level 1: every sector in one table, today or since 2010, and a search that leads straight to an industry. */
function renderSectors() {
  const f = sectorsFilter, list = el('div', { id: 'sectors-list' });
  f.view ??= priced() ? 'now' : 'past';
  const tab = (k) => el('button', { role: 'tab', 'data-view': k, 'aria-selected': String(f.view === k), onclick: (e) => { f.view = k; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-selected', String(b === e.currentTarget)); drawSectors(); } }, t(`sectorsView.${k}`));
  $('#screen-sectors').replaceChildren(el('div', { class: 'card', id: 'sectors-page' }, el('h1', {}, t('sectorsTitle')), help(() => t(f.view === 'now' ? (priced() ? 'sectorsNote' : 'sectorsNoteNoPrice') : 'industriesNote'), t('industriesText'), t('historyNote')),
    el('div', { class: 'filters stocks-filters' }, el('input', { type: 'search', id: 'industries-search', value: f.q, placeholder: t('industriesSearch'), 'aria-label': t('industriesSearch'), autocomplete: 'off', oninput: (e) => { f.q = e.target.value; drawSectors(); } }),
      el('div', { class: 'tabs mode-tabs', role: 'tablist', 'aria-label': t('sectorsTitle') }, tab('now'), tab('past'))), list));
  const mine = drawSectors = async () => {
    const q = f.q.trim().toLowerCase(), data = f.view === 'past' || q ? await readHistories() : null;
    if (drawSectors !== mine || !list.isConnected || q !== f.q.trim().toLowerCase()) return;
    if (!data && (f.view === 'past' || q)) { list.replaceChildren(el('p', { class: 'muted' }, t('stocksFailed'))); return; }
    if (q) {
      const rows = [...industriesHere(data).values()].map(industryLine).filter((r) => r.name.toLowerCase().includes(q) || sectorName(r.sector)?.toLowerCase().includes(q));
      list.replaceChildren(rows.length ? industriesTable('search-industries', rows, (r) => openIndustry(r.id, r.sector), true) : el('p', { class: 'muted' }, t('industriesNone')));
      return;
    }
    const every = coveredRows(), name = { key: 'name', label: t('colSector'), text: true, left: true, by: (r) => r.name, cell: (r) => el('strong', {}, followsSector(r.k) ? el('span', { class: 'gold' }, '✓ ') : null, r.name) };
    const rows = SECTORS.map((k) => ({ ...sectorView(k, every), name: sectorName(k), ...historyLine(data?.levels[`sector:${k}`]) })), all = { ...sectorView(null, every), k: 'all', name: t('historyAll'), ...historyLine(data?.levels.all) };
    const now = [name, { key: 'change', label: t('sectorDay'), by: (r) => r.change, cell: (r) => changeWords(r.change) }, { key: 'gap', label: t('sectorGapTitle'), by: (r) => r.gap, cell: (r) => (r.gap == null ? '–' : gapWords(r.gap)) },
      { key: 'covered', label: t('sectorCovered'), by: (r) => r.rows.length, cell: (r) => String(r.rows.length) }, { key: 'next', label: t('nextResultsShort'), wide: true, left: true, by: (r) => r.next?.r.date, cell: (r) => (r.next ? `${r.next.x.name}, ${resultsDay(r.next.r)}` : '–') }];
    const past = [name, countCol('n'), ...historyCols()];
    list.replaceChildren(sortTable(`sectors-${f.view}`, f.view === 'now' ? now : past, rows, { sort: { key: f.view === 'now' ? 'covered' : 'n', dir: -1 }, open: (r) => (r.k === 'all' ? go('industry', { id: 'all' }) : go('sector', { id: r.k })), first: [all] }));
  };
  drawSectors();
}
/** What the analysts of a stock expect over the first 10 years, the middle one of them: one analysis is worked out once, as the list is drawn again with each price. */
const expectedOf = new WeakMap();
function expectedHere(x) {
  const vs = (x.k?.xs ?? []).map(({ v }) => { if (!expectedOf.has(v)) expectedOf.set(v, askedOf(v)); return expectedOf.get(v); });
  return vs.length ? { growth: median(vs.map((v) => v.growth)), margin: median(vs.map((v) => v.margin)), spread: median(vs.map((v) => v.spread)) } : null;
}
const expectedCols = () => [['growth', 'colGrowth'], ['margin', 'compareCash'], ['spread', 'colReturn']].map(([k, label]) => ({ key: k, label: t(label), wide: true, fold: true, by: (x) => expectedHere(x)?.[k], cell: (x) => { const e = expectedHere(x); return e ? signedPct(e[k]) : ''; } }));
/** The stocks of a sector or of an industry, the largest first; `more`: the way to all those listed. */
function stocksHere(id, rows, every, more) {
  const some = rows.some((r) => r.c.marketPrice);
  return el('div', { class: 'card', id }, el('h2', {}, t('stocksTitle'), ' ', el('span', { class: 'small muted num title-count' }, `(${rows.length.toLocaleString('en-GB')})`)), help(fromWords('stocks'), fromWords('stocksPrice')), priceCall(),
    rows.length ? sortTable('sector-table', [
      { key: 'name', label: t('rankStock'), text: true, left: true, by: (r) => r.name, cell: (r) => [el('strong', {}, r.name), el('div', { class: 'small muted' }, r.ticker), r.size ? el('div', { class: 'small muted narrow' }, sizeName(r.size)) : null] },
      sizeCol(),
      { key: 'price', label: t('colPrice'), by: (r) => changeOf(r.c), cell: (r) => (r.c.marketPrice ? [money(r.c.marketPrice), el('div', { class: 'small' }, changeTag(r.c))] : noPrice()) },
      { key: 'value', label: t('analystsValue'), wide: some, fold: true, by: (r) => r.k.value, cell: (r) => (r.k.value == null ? '–' : [el('strong', {}, money(r.k.value)), whoUnder(r.k)]) },
      { key: 'gap', label: t('rankGap'), by: (r) => r.gap, cell: (r) => (!r.c.marketPrice ? noPrice() : gapMeter(r.gap, r.c, r.k.value)) },
      ...expectedCols(),
      { key: 'last', label: t('lastReview'), wide: true, left: true, by: (r) => r.last?.date, cell: (r) => (r.last ? `${r.last.who.name}, ${dayMonth(r.last.date)}` : '–') },
    ], rows, { sort: { key: 'size', dir: -1 }, open: (r) => openCompany(r.id), numbered: true }) : el('p', { class: 'muted' }, t('stocksNoneCovered')),
    el('div', { class: 'see-all' }, el('button', { class: 'btn small ghost', onclick: every }, more)));
}
/** Level 3: one industry. Its history, or that of the wider group it belongs to when its own is too thin, then its stocks. 'all' is every company. */
const industryRows = (code) => coveredRows().filter((x) => x.code === code);
const industryStocks = (code) => stocksHere('industry-stocks', industryRows(code), () => listStocks({ code, covered: false }), t('seeAllIndustry'));
function renderIndustry() {
  const root = $('#screen-industry'), code = state.pageId, all = code === 'all', rows = all ? [] : industryRows(code), homes = all ? [] : [sectorOf(code), ...rows.map((x) => x.sector)].filter(Boolean), sector = homes.includes(viaSector) ? viaSector : homes[0] ?? null;
  const card = el('div', { class: 'card', id: 'industry-page' }, el('p', { class: 'muted' }, t('stocksLoading')));
  root.replaceChildren(crumbs(sectorsStep(), sector && [sectorName(sector), () => go('sector', { id: sector })], [codeName(code)]), el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, codeName(code))), card, all ? '' : industryStocks(code));
  readHistories().then((data) => {
    if (!card.isConnected) return;
    const own = data?.levels[levelKey(code)], l = own ? { h: own } : data && historyLevel(code, data, state.sic?.names ?? {}, sector);
    if (!l) { card.replaceChildren(el('p', { class: 'muted' }, t('stocksFailed'))); return; }
    card.replaceChildren(...[el('h2', {}, t('historyTitlePage', { from: data.from, to: data.to })), help(t('historyCompanies', { n: l.h.n.at(-1).toLocaleString('en-US'), to: data.to }), t('historyNote')),
      own ? null : el('p', { class: 'small', id: 'wider-note' }, t('industryWider', { n: l.h.n.at(-1) })), ...historyBody(l.h, data).flat()].filter(Boolean));
  });
}

function renderCompare(c, m, card = $('#compare-card'), head = null) {
  if (!card) return;
  const ind = state.industries, { bench: b, peers } = likeOf(c), chosen = b?.level === 'chosen';
  card.hidden = !b;
  if (!b) return;
  const s = m.scenarios[m.active];
  const levelName = levelNameOf(b);
  const num = numCell;
  card.replaceChildren(
    el('h2', {}, t(chosen ? 'compareTitleGroup' : 'compareTitle', { name: c.name })),
    help(chosen ? t('compareNoteGroup', { level: levelName, n: b.n, year: ind.year, official: codeName(fourDigits(codeOf(c))) }) : t('compareNote', { level: levelName, n: b.n, year: ind.year }), () => compareHelp(c, b), c.marketPrice > 0 ? t('compareImpliedNote', { price: money(c.marketPrice) }) : null),
    ...compareTable(c, b, { head: head ?? t('compareScenario', { name: s.name }), scens: head ? m.scenarios : [s], holder: m }, true).filter(Boolean),
    ...(peers.length > 1 ? [
      subHead(el('h3', {}, t(chosen ? 'peersTitleGroup' : 'peersTitle', { group: levelName })), t('peersNote', { year: ind.year })),
      el('div', { class: 'calc-wrap' }, el('table', { class: 'calc compare', id: 'peers' },
        el('thead', {}, el('tr', {}, el('th', {}), el('th', { class: 'num' }, t('peersSales')), el('th', { class: 'num' }, t('compareMargin')), el('th', { class: 'num' }, t('compareGrowth')))),
        el('tbody', {}, peers.map((p) => el('tr', { class: p.ticker === c.ticker ? 'go total' : 'go', tabindex: '0', 'data-cik': p.cik, onclick: () => openListed(p), onkeydown: (e) => { if (e.key === 'Enter') openListed(p); } }, el('td', {}, el('span', { class: 'peer' }, p.name), el('span', { class: 'muted' }, ` ${p.ticker}`)), el('td', { class: 'num' }, t('billions', { v: (p.sales / 1e9).toFixed(1) })), num(p.margin), num(p.growth)))))),
    ] : []));
}
/** What the engine starts from. `h` is the draft or the published analysis whose number of shares is used. */
// The value is that of today, or of the day the analysis was published (h.date).
const sinceQuarter = (c, h) => clamp((Date.parse(h?.date ?? new Date().toISOString().slice(0, 10)) - Date.parse(h?.base?.end ?? c.quarters.at(-1).end)) / (365.25 * 86400000), 0, 1);
const baseOf = (c, h) => ({ recent: h?.base?.recent ?? salesBase(c.quarters), shares: sharesOf(c, h), elapsed: sinceQuarter(c, h), cash: h?.cash?.n ?? 0, owed: owedOn(c), other: sum((h?.other ?? []).map((x) => x.n)) });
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
const peersOf = (c) => likeOf(c).peers;
const goodOf = (c) => goodMargin(peersOf(c), c.cik);
/** The starting point of a stock (start.js): what is reported, its industry, and the market price when there is one. */
function startOf(c) {
  const f = facts(c), price = c.marketPrice > 0 ? c.marketPrice : null;
  const p = startingPoint({ base: startBase(c), growth: f.pace.growth, margin: startMargin(c.quarters, f.medianMargin, f.cashUsual), cashMargin: f.cashMargin, cashUsual: f.cashUsual, earns: f.earns, goodMargin: goodOf(c), price, curve: state.rf, cases: ONE_CASE });
  return {
    scenarios: p.scenarios.map((s) => ({ name: t(`defaultNames.${s.id}`), weight: s.weight, retMode: 'spread', path: s.path })),
    start: { by: p.by, spread: p.spread, near: p.near, mature: p.margin, good: p.good, levels: p.loss ? p.growth : startGrowth(f.pace.growth), raised: p.growth[0] - startGrowth(f.pace.growth)[0], price, live: !!c.livePrice, loss: p.loss, cash: p.loss ? cashBefore(baseOf(c).recent, p.scenarios[0].path) : null },
  };
}
const startingScenarios = (c) => startOf(c).scenarios;
// 'year': the growths of a company whose sales ran away count on the same quarter a year before (decision 244); a draft without it was made on its latest quarter.
const planKey = (m) => JSON.stringify([m.lengths, m.scenarios, m.shares, m.cash, m.other, ...(m.apart ? ['year'] : []), ...(m.follows ? ['follows'] : [])]);
/** A path of growths at an ordinary pace, for this company: where its sales ran away from the year before, its first year climbs from the latest quarter. */
const onPace = (c, growth) => (isRunning(c.quarters) ? [...climb(salesBase(c.quarters), growth.slice(0, 4)), ...growth.slice(4)] : growth);
const lastFour = (c) => salesBase(c.quarters).map((x, i, all) => all[3]);
/** An analysis kept on the latest quarter of such a company (before decision 244), its growths counted on the year before: the same sales, the same value. */
const yearlyOf = new WeakMap();
function yearly(v) {
  const c = state.companies[v.company], was = v.base?.recent;
  if (!was || !c || c.blank || !isRunning(c.quarters) || v.base.end !== c.quarters.at(-1).end || was.some((x) => x !== was[3])) return v;
  if (!yearlyOf.has(v)) { const recent = salesBase(c.quarters); yearlyOf.set(v, { ...v, base: { ...v.base, recent }, lengths: firstYearApart(v.lengths ?? (v.plan ? lengthsOfPlan(v.plan) : v.scenarios[0]?.path ? DEFAULT_LENGTHS : SPEC_LENGTHS)), scenarios: scenariosOf(v).map((s) => ({ ...s, path: { ...s.path, growth: rebase(s.path.growth, was, recent) } })) }); }
  return yearlyOf.get(v);
}
function newModel(c, from) {
  const fresh = from ? null : startOf(c);
  const lengths = [...(from?.lengths ?? (from?.plan ? lengthsOfPlan(from.plan) : from ? DEFAULT_LENGTHS : isRunning(c.quarters) ? APART_LENGTHS : PLAN_LENGTHS))];
  const apart = isRunning(c.quarters), periods = periodsFromLengths(apart ? firstYearApart(lengths) : lengths);
  const scenarios = (from ?? fresh).scenarios.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, rf: s.rf, rfDate: s.rfDate, path: fitPath(s.path, periods) }));
  const m = { lengths: periods.map((p) => p.length), periods, scenarios, shares: from?.shares ?? { basis: 'circulating' }, cash: from ? from.cash ?? { basis: 'none', n: 0 } : { basis: cashOf(c).n ? 'filings' : 'none', n: cashOf(c).n }, other: (from?.other ?? []).map((x) => ({ ...x })), together: false, active: Math.min(1, scenarios.length - 1), implied: { key: 'growth', from: Math.min(1, scenarios.length - 1), anchor: 5 } };
  if (apart) m.apart = true;
  if (from?.follows) m.follows = true;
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
  if (c.entered) {
    const up = st.loss ? 0 : st.raised, e = c.entered, [a, b] = st.levels.map((x) => signedPct(x + up));
    return [t('startEntered', { g1: a, g2: b, g3, now: signedPct(st.near), m: signedPct(st.mature) }), ' ',
      e.growth == null ? `${t('startTypicalGrowth', { g: signedPct(e.g) })} ` : '', e.margin == null ? `${t('startTypicalMargin', { m: signedPct(e.m) })} ` : '',
      st.loss ? `${t('startEnteredLoss', { m: signedPct(st.mature) })} ` : `${t('startFadeNote', { own: signedPct(e.g), common: signedPct(COMMON_GROWTH) })} `,
      st.by ? t('startEnteredPrice', { price: money(st.price), s: points(st.spread) }) : t(st.price ? 'startByNone' : 'startNoPrice', { s: points(USUAL_SPREAD) })];
  }
  if (st.loss) return [
    t('startLoss', { name: c.name, today: t({ loss: 'startLossToday', cash: 'startCashToday', lately: 'startLatelyToday' }[lossKind(c.quarters)]), now: signedPct(st.near), m: signedPct(st.mature), from: st.by === 'margin' ? t('startLossLower', { good: signedPct(st.good) }) : t(goodOf(c) == null ? 'startLossStandIn' : 'startLossGood') }), ' ',
    t(st.by === 'margin' ? 'startLossMargin' : st.by ? 'startLossGrowth' : st.price ? 'startLossUnmet' : 'startLossNoPrice', { price: money(st.price), g1, g2, g3, own: signedPct(f.ttmGrowth), last: signedPct(f.lastGrowth), s: points(st.spread) }), ' ', isRunning(c.quarters) ? `${t('startRunning', { q: forecastQ(c, 0), list: climb(salesBase(c.quarters), st.levels[0]).map((g) => signedPct(g, 0)).join(', ') })} ` : '',
    st.cash ? t('startCash', { need: bigMoney(st.cash.need), year: String(st.cash.year), cash: c.latest.cash == null ? '–' : bigMoney(c.latest.cash), date: shortDate(c.latest.balanceAsOf ?? c.latest.fiscalYearEnd) }) : '',
  ];
  return [
    t('startGrowthNote', { g1, g2, g3 }), ' ',
    t(`startPace.${f.pace.from}`, { ttm: signedPct(f.pace.ttm), two: signedPct(f.pace.two), last: signedPct(f.pace.last) }), ' ',
    f.pace.eased ? `${t('startPaceYears', { years: signedPct(f.pace.years), own: signedPct(f.pace.growth) })} ` : '',
    t('startFadeNote', { own: signedPct(f.pace.growth), common: signedPct(COMMON_GROWTH) }), ' ',
    t(f.cashMargin == null ? 'startMarginOnly' : isProperty(c.quarters) ? 'startPropertyNote' : 'startMarginNote', { last: signedPct(f.cashMargin ?? 0), now: signedPct(st.near), m: signedPct(st.mature), usual: signedPct(f.medianMargin), years: signedPct(f.cashUsual ?? f.cashMargin ?? 0) }), ' ',
    f.cashMargin == null || isProperty(c.quarters) ? '' : `${t(f.earns == null ? 'startEarnsUnknown' : 'startEarnsNote', { r: pct(f.earns ?? NEW_MONEY_EARNS, 0), what: t(c.quarters.some((x) => x.kept != null) ? 'moneyOwn' : 'moneyAll') })} `,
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
  sectors: store.get('sectors', []),
  calendar: store.get('calendar', { at: null, by: {} }),
  prefs: { analystUpdates: true, followedOnly: false, results: true, guidance: true, replies: false, ...store.get('prefs', {}) },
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
  tips: store.get('tips', false) === true,
  view: VIEWS.includes(store.get('timeView', 'near')) ? store.get('timeView', 'near') : 'near',
  quotes: store.get('quotes', { at: null, bySymbol: {} }),
  quoteError: null,
  rf: [],
  treasury: null,
  rateDays: [], // the government's curve of each day kept, oldest first: { date, par }
  guidance: {},
  lesson: { step: 0, shift: 0 },
};
const company = () => state.companies[state.companyId];
/** The analysis under way on a stock. It is made when it is first needed: with hundreds of companies, not at the opening of the page (decision 151). */
const modelOn = (id) => (state.models[id] ??= openModel(state.companies[id]));
const model = () => modelOn(state.companyId);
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
/** The box of figures beside the mouse, over the graphs: only for those who turned it on (decision 275). */
function showTip(e, text) {
  if (!state.tips) return;
  const n = $('#tip');
  // A text, or { head, rows: [[label, figure]] }, one under the other; a row without a figure is a title of its own.
  if (typeof text === 'string') n.textContent = text;
  else n.replaceChildren(el('div', { class: 'tip-head' }, text.head), ...text.rows.filter(Boolean).map(([k, v]) => el('div', { class: v == null ? 'tip-row tip-part' : 'tip-row' }, el('span', {}, k), v == null ? null : el('span', { class: 'num' }, v))));
  n.hidden = false;
  const r = n.getBoundingClientRect();
  n.style.left = `${clamp(e.clientX - r.width / 2, 6, window.innerWidth - r.width - 6)}px`;
  n.style.top = `${e.clientY - r.height - 12 < 6 ? Math.min(e.clientY + 18, window.innerHeight - r.height - 6) : e.clientY - r.height - 12}px`; // under the pointer where there is no room above
}
const hideTip = () => { $('#tip').hidden = true; };
function withTip(node, text) {
  node.addEventListener('pointermove', (e) => showTip(e, typeof text === 'function' ? text() : text));
  node.addEventListener('pointerleave', hideTip);
  return node;
}
/** A round "?" at the top right of a section: what needs reading once is kept behind it (decision 174). Each part is a text, { h, p } for a text with its own title, or a function, asked at the moment it opens. */
let helpOpen = null;
function help(...parts) {
  const b = el('button', { class: 'help', type: 'button', 'aria-label': t('explain'), title: t('explain'), 'aria-expanded': 'false', onclick: (e) => { e.preventDefault(); e.stopPropagation(); if (helpOpen === b) closeHelp(); else openHelp(b, parts); } }, '?');
  return b;
}
function openHelp(b, parts) {
  closeHelp();
  const said = parts.map((x) => (typeof x === 'function' ? x() : x)).filter(Boolean);
  const box = el('div', { id: 'help-box', class: b.closest('#sheet') ? 'over' : null, role: 'note', tabindex: '-1' }, said.map((x) => (x.p ? [el('h3', {}, x.h), el('p', {}, x.p)] : el('p', {}, x))));
  document.body.append(box);
  const at = b.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, wide = document.documentElement.clientWidth, below = window.innerHeight - at.bottom - 14;
  box.style.left = `${clamp(at.right - w, 8, Math.max(8, wide - w - 8)) + window.scrollX}px`;
  box.style.top = `${(h > below && at.top - 14 > h ? at.top - h - 6 : at.bottom + 6) + window.scrollY}px`;
  b.setAttribute('aria-expanded', 'true');
  helpOpen = b;
  box.focus({ preventScroll: true });
}
function closeHelp(back = false) {
  $('#help-box')?.remove();
  if (!helpOpen) return;
  helpOpen.setAttribute('aria-expanded', 'false');
  if (back && helpOpen.isConnected) helpOpen.focus({ preventScroll: true });
  helpOpen = null;
}
document.addEventListener('pointerdown', (e) => { if (helpOpen && !e.target.closest?.('#help-box') && !helpOpen.contains(e.target)) closeHelp(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && helpOpen) { e.stopPropagation(); closeHelp(true); } }, true);
/** The title of a part inside a card, with its "?" at the right. */
/** A main section of a page: a box with a title bar. The cards put inside it are its sub-sections (decision 284). */
const group = (id, title, { act = null, notes = null } = {}, ...inside) => el('section', { class: 'card group', id }, el('div', { class: 'card-head' }, el('h2', {}, title), act), notes ? help(...notes) : null, inside);
const subHead = (title, ...parts) => el('div', { class: 'sub-head' }, title, help(...parts));
function openSheet(content) {
  const s = $('#sheet');
  s.replaceChildren(el('button', { class: 'btn ghost small sheet-close', onclick: closeSheet }, t('close')), content);
  s.hidden = false;
  $('#sheet-backdrop').hidden = false;
  s.scrollTop = 0;
}
function closeSheet() { closeHelp(); $('#sheet').hidden = true; $('#sheet-backdrop').hidden = true; }
/** A question in the site's own style, in place of the browser's box (decision 139). Gives null when the answer is no, else { on }, the state of the option if there is one. */
function ask({ title, text, yes, option = null }) {
  return new Promise((done) => {
    const box = option ? el('input', { type: 'checkbox', id: 'ask-option', checked: option.on }) : null;
    const d = el('dialog', { class: 'ask', 'aria-labelledby': 'ask-title' }, el('h2', { id: 'ask-title' }, title), el('p', {}, text), box ? el('label', { class: 'ask-option' }, box, option.label) : null,
      el('div', { class: 'row' }, el('button', { class: 'btn ghost', id: 'ask-no', onclick: () => d.close('') }, t('cancelKey')), el('button', { class: 'btn', id: 'ask-yes', onclick: () => d.close('yes') }, yes)));
    d.addEventListener('click', (e) => { if (e.target === d) d.close(''); });
    d.addEventListener('close', () => { const said = d.returnValue === 'yes'; d.remove(); done(said ? { on: box?.checked ?? true } : null); });
    document.body.append(d);
    d.showModal();
  });
}
const ICONS = {
  pin: '<path d="M9 3h6l-1 7 4 4H6l4-4z"/><path d="M12 14v7"/>',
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
// The logo and name lead to Home; at the right, About, then one menu with all that is one's own: profile, stocks, settings (decision 119). A stock holds facts, an analysis one person's view of one stock, 'value' is
// where one makes one's own. Each page has its address, so it can be linked to and the browser's Back works.
const SCREENS = ['home', 'stocks', 'mine', 'sectors', 'sector', 'industry', 'about', 'stock', 'analysis', 'analyst', 'swarm', 'value', 'publish', 'method', 'alerts', 'settings'];
// Parts of other pages that have an address of their own (decisions 099 and 101): three tabs of one's own page, and the method, in About.
const MY_TABS = ['mine', 'alerts', 'settings'];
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
  if (name === 'shared' && id && tab) return ['shared', { id: decodeURIComponent(id), key: decodeURIComponent(tab) }];
  return [Object.keys(ADDRESS).find((k) => ADDRESS[k] === name) ?? OLD_ADDRESS[name] ?? (name || 'home'), id ? decodeURIComponent(id) : null];
}
/** Marks, in the header, where the page on the screen belongs: About, or what is one's own. */
function markAccount() {
  const own = ['value', 'publish'].includes(state.screen) || (state.screen === 'analyst' && state.pageId === 'me');
  for (const [id, here] of [['#about-btn', state.screen === 'about'], ['#account-btn', own]]) { if (here) $(id)?.setAttribute('aria-current', 'page'); else $(id)?.removeAttribute('aria-current'); }
}
function go(screen, { id = null, scroll = true, replace = false } = {}) {
  closeHelp();
  leaveMine();
  // The page Industries went into Sectors: its addresses lead there, or to the industry they name (decision 175).
  if (screen === 'shared') { openShared(id.id, id.key); return; }
  if (screen === 'industries') screen = 'industry';
  if (screen === 'industry' && id !== 'all' && !/^\d{4}$/.test(id ?? '')) screen = 'sectors';
  if (screen === 'sector' && !SECTORS.includes(id)) screen = 'sectors';
  if (!SCREENS.includes(screen)) screen = 'home';
  const mine = MY_TABS.includes(screen) ? screen : null, method = screen === 'method';
  if (mine) { screen = 'analyst'; id = 'me'; state.personAt = 'me'; state.personTab = mine; }
  else if (MY_TABS.includes(state.personTab)) state.personTab = 'works';
  if (method) screen = 'about';
  if (screen === 'analysis' && !allValuations().some((v) => v.id === id)) {
    // An earlier version of an AI analyst's work: read first, then the page opens.
    if (/^ai-/.test(id ?? '') && !earlier.done) { readEarlier().then(() => go('analysis', { id, scroll, replace })); return; }
    screen = 'home';
  }
  if (screen === 'analyst' && !analyst(id)) screen = 'home';
  if (screen === 'swarm') { id = id === 'new' ? id : swarmAt(id)?.id ?? null; if (!id) screen = 'home'; }
  let ask = false;
  if (STOCK_PAGES.includes(screen)) {
    if (state.companies[id]) state.companyId = id;
    id = state.companyId;
    // A company without figures: they are asked for over its page, then the analysis opens.
    if (screen !== 'stock' && state.companies[id].blank) { screen = 'stock'; ask = true; }
  }
  else if (!['analysis', 'analyst', 'swarm', 'sector', 'industry'].includes(screen)) id = null;
  // Coming to an analyst's page, its analyses are what one sees first; going back keeps the tab that was open.
  if (scroll && screen === 'analyst' && id !== 'me' && (state.screen !== screen || state.pageId !== id)) state.personAt = null;
  state.screen = screen; state.pageId = id;
  redrawPage = null;
  // The page left behind is emptied, so nothing of it is drawn again and no name is used twice.
  for (const x of document.querySelectorAll('.screen')) { x.hidden = x.dataset.screen !== screen; if (x.hidden) x.replaceChildren(); }
  if (screen === 'stock') sawWorks(id);
  sawStock(STOCK_PAGES.includes(screen) ? id : screen === 'analysis' ? allValuations().find((v) => v.id === id)?.company : null);
  renderPage();
  markAccount();
  renderStrip();
  priceAtOnce();
  const linked = screen === 'analysis' ? limited.theirs.find((v) => v.id === id && v.key) : null; // its link stays its address, so that the page can be opened again
  const to = linked ? `#shared/${encodeURIComponent(rootOf(linked))}/${encodeURIComponent(linked.key)}` : `${addressOf(screen, STOCK_PAGES.includes(screen) && state.companies[id] ? stockName(state.companies[id]) : id)}${mine ? `/${mine}` : method ? '/method' : ''}`;
  if (location.hash !== to) history[location.hash && !replace ? 'pushState' : 'replaceState'](null, '', to);
  if (method) $('#about-method').scrollIntoView({ block: 'start' });
  else if (scroll) window.scrollTo({ top: 0 });
  if (ask) enterFigures(state.companies[id]);
}
const PAGES = { home: () => renderHome(), stocks: () => renderStocks(), sector: () => renderSector(), sectors: () => renderSectors(), industry: () => renderIndustry(), stock: () => renderStock(), analysis: () => renderAnalysis(), analyst: () => renderAnalyst(), swarm: () => renderSwarm(), value: () => renderValue(), publish: () => renderPublish(), about: () => renderAbout() };
const renderPage = () => PAGES[state.screen]();
// What a page with graphs draws again when the window changes size.
let redrawPage = null;

// ---------- Value screen ----------
// One column: what the market says and what your analysis says, the quarters reported and forecast to 30 years,
// the scenarios, the periods with their assumptions, then the reverse engineering and the details.
/** How much time the graphs show, and whether figures show under the mouse. */
const graphTabs = (redraw) => {
  const tabs = (name, all, now, set, label, help) => el('div', { class: 'tabs mode-tabs', role: 'tablist', 'aria-label': name }, all.map((x) => el('button', { role: 'tab', 'data-view': String(x), title: help?.(x), 'aria-selected': String(now() === x), onclick: (e) => {
    set(x);
    for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-selected', String(b.dataset.view === String(x)));
    redraw();
  } }, label(x))));
  return [
    tabs(t('viewYears'), VIEWS, () => state.view, (y) => { state.view = y; store.set('timeView', y); }, (y) => (y === 'near' ? t('viewNear') : t('yearsN', { y })), (y) => (y === 'near' ? t('viewNearHelp') : null)),
    el('label', { class: 'small tips-switch', title: t('tipsHelp') }, el('input', { type: 'checkbox', checked: state.tips, onchange: (e) => { state.tips = e.target.checked; store.set('tips', state.tips); if (!state.tips) hideTip(); } }), ' ', t('tipsOn'))];
};
/** The number of a timeline: 1 growth, 2 margin, 3 return. It stands at the timeline and at what is made from it (decision 280). */
const lineMark = (k) => el('b', { class: 'line-mark', 'aria-hidden': 'true' }, String(KEYS.indexOf(k) + 1));
let resultWords = ''; // what the "?" of the result says, of the analysis on the screen
/** What the three timelines give: the free cash flow, its worth today, and so where the value of a share comes from. Nothing to set here (founder, decisions 284, 293). */
const resultPanel = (chart) => el('section', { class: 'flow-result', 'aria-label': t('chartTitle') }, el('h3', {}, t('resultTitle')), help(() => resultWords), chart);
/** The three timelines, with every option of the graphs (decisions 283, 284). */
const timelinesPanel = (redraw, ...inside) => el('section', { class: 'flow-result flow-source', 'aria-label': t('linesTitle') },
  el('div', { class: 'graph-head' }, el('h3', {}, t('linesTitle')), el('div', { class: 'graph-options' }, graphTabs(redraw))), inside);
/** What the graph of sales growth shows, for the "?" of the graphs; a company whose sales run ahead counts its first year from the latest quarter (start.js, decision 212). */
const growthNote = (c) => ({ h: t('inputs.growth.label'), p: t(isRunning(c.quarters) ? 'growthRunning' : 'growthYear') });
function renderValue() {
  const c = company();
  const fills = fillsOver(c);

  const play = group('chart-card', t('playTitle'), { notes: [t('scenariosNote'), t('scenariosAdd'), t('weightsHelp'), { h: t('together'), p: t('togetherHelp') }] },
    // The scenario is chosen first: the graphs of the card show it (decision 281).
    el('section', { id: 'scenarios-card' }),
    startsCard(c),
    el('div', { class: 'small basis-row' }, ['share', 'cash', 'other', 'debt'].map((x) => el('div', { class: 'share-basis', id: `${x}-basis` }))),
    // Figures of others to start the timelines from: with the scenario, so that the timelines stay clean (founder, decision 287).
    el('div', { class: 'fills', id: 'fills' }, help(fills.words), el('strong', { class: 'fills-title' }, t('fillTitle')), KEYS.map((k) => fills.rows[k])),
    timelinesPanel(renderChart, el('div', { class: 'row period-tools', id: 'period-tools' }),
      // The chosen period in figures stands by the bar where it is chosen; what is known about it, first in Facts and comparisons (founder, decision 286).
      el('section', { class: 'period-edit', id: 'period-edit', 'aria-label': t('peTitle') }), el('section', { class: 'period-edit shift-all', id: 'shift-all' }), el('div', { class: 'play-scroll' },
      el('div', { class: 'period-bar', id: 'period-bar', role: 'group', 'aria-label': t('periodBar') }),
      el('div', { class: 'strips', id: 'strips' })),
      // Right under the third timeline, as it is where that one starts from (founder, decision 296).
      el('section', { class: 'baseline', id: 'discount-card', 'aria-label': t('baseTitle') })));

  $('#screen-value').replaceChildren(
    el('div', { class: 'mini-value', id: 'mini-value', 'aria-hidden': 'true', hidden: true }),
    backTo(c),
    el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, t('myAnalysisOf', { name: c.name }), el('span', { class: 'muted' }, ` ${c.ticker}`)),
      saveBar(c)),
    model().from ? el('p', { class: 'small muted started-from' }, startedFrom(model().from)) : '',
    owesCard(c),
    // One element: the price, the value, the cash that makes it, and the years it comes from (founder, decision 295).
    el('div', { class: 'card value-card', id: 'value-card' }, el('h2', {}, t('valueTitle')),
      help({ h: t('topHelpBar'), p: t('topHelp') }, () => ({ h: t('valueCash'), p: resultWords }), () => t('sharesLine', { n: t('billions', { v: (sharesOf(c, model()) / 1e9).toFixed(2) }) })),
      el('div', { id: 'value-top', 'aria-live': 'polite' }),
      el('section', { class: 'value-cash', 'aria-label': t('chartTitle') }, el('h3', {}, t('valueCash')), el('div', { class: 'chart', id: 'chart' }))),
    // What comes out stands first: the value, then sales and cash. What one plays with follows (founder, decision 284).
    play,
    group('checks-group', t('checkGroup'), {},
      el('div', { class: 'card', id: 'period-info' }),
      remarksCard(c),
      el('div', { class: 'card', id: 'implied-card' }),
      returnCard(c),
      el('div', { class: 'card', id: 'guidance-card' }),
      financialsCard(c),
      el('div', { class: 'card', id: 'compare-card', hidden: true }),
      historyCard(c, () => ({ head: t('historyYours'), five: firstFive(evenScenarios(model().scenarios, salesBase(c.quarters))) }))),
    group('behind-group', t('behindGroup'), {},
    el('div', { class: 'card' },
      el('h2', {}, t('whatMoves')),
      help(t('whatMovesNote')),
      el('div', { class: 'tornado', id: 'tornado', role: 'img', 'aria-label': t('tornadoAria') }),
      el('div', { class: 'legend' },
        el('span', {}, el('i', { style: 'background:var(--down)' }), t('lower')),
        el('span', {}, el('i', { style: 'background:var(--up)' }), t('higher')))),
    el('details', { class: 'card', id: 'calc' }, el('summary', {}, t('seeCalculation')), el('div', { id: 'calc-body' })),
    logCard(c.id)));
  renderScenarios();
  renderGuidance(c, $('#guidance-card'));
  renderPeriods();
  renderDiscount();
  renderImpliedControls();
  playable($('#strips'));
  joinable($('#period-bar'));
  renderShares(c, model());
  renderCash(c, model());
  renderOther(model());
  update();
  watchValueCard();
}
// ---------- Search any company ----------
// The local server reads the SEC's list and the company's filings (tools/lookup.mjs). What it found is kept in this
// browser, so a company already opened does not need it again.
/** The id a company has now: one added by hand gets another when the site covers it (decision 157). */
let nowId = (id) => id;
function moveAdded() {
  nowId = idNow(Object.values(state.companies));
  const old = Object.keys(store.get('companies', {})).filter((id) => nowId(id) !== id);
  if (![...old, ...state.myStocks, ...state.published.map((v) => v.company)].some((id) => nowId(id) !== id)) return;
  store.set('companies', Object.fromEntries(Object.entries(store.get('companies', {})).filter(([id]) => nowId(id) === id)));
  for (const k of ['drafts', 'reasons', 'workLog', 'seenWorks', 'prices']) store.set(k, movedKeys(store.get(k, {}), nowId));
  state.prices = store.get('prices', {});
  state.myStocks = movedList(state.myStocks, nowId); store.set('myStocks', state.myStocks);
  store.set('seenStocks', movedList(store.get('seenStocks', []), nowId));
  state.published = movedWorks(state.published, nowId); keepPublished();
  state.posts = movedPosts(state.posts, nowId); store.set('posts', state.posts);
}
function addCompany(c, guidance) {
  c.marketPrice ??= state.prices[c.id] ?? null;
  state.companies[c.id] = c;
  if (guidance) state.guidance[c.id] = guidance;
  if (!state.order.includes(c.id)) state.order.push(c.id);
}
// The strip under the header, on every page: the stocks most recently reviewed, then any other stock opened. One's own
// list is in the personal menu only (decision 211). Each one shows its ticker and the day's change, and opens the stock's page.
const STRIP_MOST = 25;
function renderStrip() {
  if (!state.social) return;
  const chip = (id) => {
    const c = state.companies[id];
    return el('button', { class: 'chip', 'data-chip': id, title: c.name, 'aria-label': [c.name, c.ticker, changeTag(c)?.textContent, mineSet.has(id) && freshOn(id).length ? freshWords(freshOn(id)) : null].filter(Boolean).join(', '), 'aria-pressed': String(['stock', 'value'].includes(state.screen) && id === state.companyId), onclick: () => openCompany(id) },
      el('span', { class: 'tk' }, c.ticker), changeTag(c), mineSet.has(id) && freshOn(id).length ? el('i', { class: 'fresh-dot', title: freshWords(freshOn(id)) }) : null);
  };
  const mineSet = new Set(mineIds());
  // Hundreds of stocks have a review: the newest of them only, and the others the reader opened (decision 151).
  const kept = store.get('companies', {}), now = ['stock', 'value'].includes(state.screen) ? state.companyId : null;
  const reviewed = state.order.map((id) => ({ id, k: consensus(id) })).filter((x) => x.k.value != null).sort((x, y) => y.k.date.localeCompare(x.k.date)).map((x) => x.id).slice(0, STRIP_MOST);
  const others = state.order.filter((id) => !reviewed.includes(id) && (id === now || kept[id])).sort((a, b) => (b === now) - (a === now)).slice(0, STRIP_MOST);
  const label = (text, onclick) => el('button', { class: 'strip-label', onclick }, text);
  $('#strip').replaceChildren(...[
    reviewed.length ? [label(t('stripReviewed'), () => go('home')), reviewed.map(chip)] : null,
    others.length ? [label(t('stripOpened'), null), others.map(chip)] : null].flat(Infinity).filter(Boolean));
  const on = $('#strip [aria-pressed="true"]');
  renderMine();
  if (on) requestAnimationFrame(() => { $('#strip').scrollLeft = Math.max(0, on.offsetLeft - $('#strip').offsetLeft - 120); });
}
/** The company of an SEC number: the one on the page, or read from its filings through the server. Gives { id } or { why }. When the filings hold too little, its page opens all the same, without figures (decision 115). */
async function companyOf({ cik, ticker, name }) {
  const known = Object.values(state.companies).find((c) => Number(c.cik) === Number(cik));
  if (known && !known.id.startsWith('cik-')) return { id: known.id };
  let res, body;
  try { res = await fetch(`${API}/api/company?cik=${Number(cik)}`); body = await res.json(); } catch { /* said below */ }
  if (!res?.ok || !body?.company) return known ? { id: known.id } : res?.ok && body?.why ? { id: blankCompany({ cik, ticker, name }) } : { why: t('searchFailed') };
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
  const mark = () => { [...listBox.querySelectorAll('[role="option"]')].forEach((n, i) => n.setAttribute('aria-selected', String(i === at))); if (at < 0) input.removeAttribute('aria-activedescendant'); else input.setAttribute('aria-activedescendant', `hit-${at}`); };
  const option = (x, i) => el('button', { type: 'button', role: 'option', id: `hit-${i}`, tabindex: '-1', onmousedown: (e) => e.preventDefault(), onclick: () => pick(x) }, x.name, el('span', { class: 'tk' }, x.note ?? x.ticker));
  const workHit = (x) => ({ name: t('searchAnalysis', { stock: x.c.name, name: x.p.name }), note: x.value == null ? '' : money(x.value), go: () => openValuation(x.v) });
  /** Before anything is typed: one's own analyses, the analysts one follows, and their latest analyses (decision 115). Nothing is chosen until an arrow is pressed. */
  function suggest() {
    const works = sharedAnalyses(), seen = new Set(), latest = allValuations().filter((v) => v.analyst === 'me' && !seen.has(v.company) && seen.add(v.company));
    const groups = [['mine', latest.slice(0, 4).map((v) => workHit(lineOf(v)))],
      ['analysts', [...state.follows].map(analyst).filter(Boolean).slice(0, 5).map((p) => ({ name: p.name, note: t(isReader(p) ? 'reader' : 'colAnalyst'), go: () => go('analyst', { id: p.id }) }))],
      ['works', inTurn(works.filter((v) => v.analyst !== 'me' && followed(v)), (v) => v.analyst).slice(0, 6).map((v) => workHit(lineOf(v)))]].filter(([, xs]) => xs.length);
    hits = groups.flatMap(([, xs]) => xs); at = -1;
    if (!hits.length) { hide(); return; }
    let i = 0;
    show(...groups.flatMap(([k, xs]) => [el('div', { class: 'search-head small muted', role: 'presentation' }, t(`searchGroup.${k}`)), ...xs.map((x) => option(x, i++))]));
    mark();
  }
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
    if (!q) { suggest(); return; }
    // What this page holds is shown at once; the server's list of companies follows.
    // Analysts and analyses are found from the start of a word, with or without accents. A short text is first a ticker.
    const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), low = plain(q), starts = (x) => ` ${plain(x)}`.includes(` ${low}`);
    const persons = people().filter((p) => starts(p.name)).sort((a, b) => state.follows.has(b.id) - state.follows.has(a.id)).slice(0, 4).map((p) => ({ name: p.name, note: t(state.follows.has(p.id) ? 'youFollow' : isReader(p) ? 'reader' : 'colAnalyst'), go: () => go('analyst', { id: p.id }) }));
    const works = sharedAnalyses().map(lineOf).filter((x) => starts(x.c.name) || plain(x.c.ticker) === low || starts(x.p.name)).sort((a, b) => followed(b.v) - followed(a.v)).slice(0, 5).map(workHit);
    const here = state.order.map((id) => state.companies[id]).filter((c) => plain(c.name).includes(low) || plain(c.ticker).startsWith(low)).map((c) => ({ name: c.name, ticker: c.ticker, cik: c.cik }));
    const list = (companies) => {
      const kept = hits[at], swarms = SWARMS.map(swarmNow).filter((s) => starts(s.name) || starts(t('swarmName', { name: s.name }))).map((s) => ({ name: s.name, note: t('swarmTag'), go: () => go('swarm', { id: s.id }) })), first = companies.slice(0, 6);
      hits = q.length > 2 ? [...swarms, ...persons, ...first, ...works] : [...first, ...works, ...persons, ...swarms];
      at = Math.max(0, hits.findIndex((x) => kept && x.name === kept.name && x.ticker === kept.ticker));
      if (!hits.length) return false;
      show(...hits.map(option));
      mark();
      return true;
    };
    if (!list(here)) hide();
    let res, body;
    try { res = await fetch(`${API}/api/search?q=${encodeURIComponent(q)}`); body = await res.json(); } catch { /* shown below */ }
    if (mine !== asked) return;
    // Where no server answers (the public site for now), the search covers what is already on the page.
    const found = res?.ok && Array.isArray(body);
    if (!list(found ? body : here)) message(found ? t('searchNothing', { q }) : t('searchSampleOnly', { n: state.order.length }));
  }
  input.addEventListener('input', () => { clearTimeout(timer); hits = []; at = 0; timer = setTimeout(look, 160); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { asked++; hide(); }
    if (e.key === 'Enter' && hits[at]) pick(hits[at]);
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : at < 0 ? hits.length : hits.length - 1)) % hits.length; mark(); }
  });
  input.addEventListener('blur', hide);
  input.addEventListener('focus', () => { if (!input.value.trim()) suggest(); else if (hits.length) { show(...listBox.childNodes); mark(); } });
  return el('div', { class: 'search' }, input, listBox);
}

// ---------- The company's reported figures ----------
/** A listed company without any figure yet: its page, its price and its chat work; the figures are asked for when an analysis starts. The ones it holds until then are never shown. */
function blankCompany(x) {
  const c = { ...enteredCompany(x, { sales: 1, shares: 1 }, typicalOf(state.industries?.levels), new Date().toISOString().slice(0, 10)), blank: true };
  addCompany(c, null);
  store.set('companies', { ...store.get('companies', {}), [c.id]: { company: c, guidance: null } });
  return c.id;
}
/** Whose figures these are, in words. */
const enteredWords = (c) => t('enteredFrom', { date: shortDate(c.entered.date) });
const changeFigures = (c) => el('button', { class: 'link-btn', 'data-figures': c.id, onclick: () => enterFigures(c, c.entered) }, t('enteredChange'));
/**
 * The few figures a company is valued on when the SEC's data does not hold enough (decision 114): nobody is stopped there. x: { cik, ticker, name };
 * was: the figures given before, to change them.
 */
function enterFigures(x, was = null) {
  const typical = typicalOf(state.industries?.levels), fields = {}, boxes = {};
  const field = (key, value, unit, echo = () => '') => {
    const says = el('span', { class: 'small muted num', 'aria-live': 'polite' }), wrong = el('div', { class: 'small setup-error', id: `figure-${key}-wrong`, hidden: true });
    const look = () => { const n = typedNumber(fields[key].value); says.textContent = n > 0 ? echo(n * unit) : ''; };
    fields[key] = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', id: `figure-${key}`, value: value == null ? '' : String(+(value / unit).toFixed(4)), 'aria-describedby': `figure-${key}-note figure-${key}-wrong`, oninput: () => { wrong.hidden = true; look(); } });
    look(); boxes[key] = wrong;
    return el('div', { class: 'field' }, el('label', { for: `figure-${key}` }, t(`figure.${key}`)), el('div', { class: 'figure-row' }, fields[key], says), el('div', { class: 'small muted', id: `figure-${key}-note` }, t(`figureNote.${key}`, { g: pct(typical.growth), m: pct(typical.margin) })), wrong);
  };
  const save = (e) => {
    e.preventDefault();
    const read = (k, unit) => { const n = typedNumber(fields[k].value); return n == null ? null : n * unit; };
    const given = { sales: read('sales', 1e6), shares: read('shares', 1e6), growth: read('growth', 0.01), margin: read('margin', 0.01) }, wrong = wrongFigures(given);
    for (const k of Object.keys(boxes)) { boxes[k].hidden = !wrong.includes(k); boxes[k].textContent = wrong.includes(k) ? t(`figureWrong.${k}`) : ''; }
    if (wrong.length) { fields[wrong[0]].focus(); return; }
    const c = enteredCompany(x, given, typical, new Date().toISOString().slice(0, 10)), old = was ? modelOn(c.id) : state.models[c.id];
    // A start nobody has touched is made again on the new figures; an analysis under way keeps its levels.
    if (old && planKey(old) === old.start?.key) delete state.models[c.id];
    addCompany(c, null);
    store.set('companies', { ...store.get('companies', {}), [c.id]: { company: c, guidance: null } });
    applyQuotes(); closeSheet(); renderStrip();
    if (priced() && !state.quotes.bySymbol[c.ticker]) refreshQuotes({ quiet: true, only: c.ticker });
    if (state.screen === 'stock' && was) renderPage(); else if (state.screen === 'value' && state.companyId === c.id) renderValue(); else startWork(c.id);
  };
  openSheet(el('form', { id: 'figures-sheet', novalidate: true, onsubmit: save }, el('h2', {}, t(was ? 'figuresAgain' : 'figuresTitle', { name: x.name })), el('p', {}, t('figuresText')),
    el('div', { class: 'figure-grid' }, field('sales', was?.sales, 1e6, (n) => `= ${bigMoney(n)}`), field('shares', was?.shares, 1e6, (n) => `= ${n < 1e6 ? WHOLE.format(n) : n < 1e9 ? t('millions', { v: +(n / 1e6).toFixed(1) }) : inBn(n)}`),
    field('growth', was?.growth, 0.01), field('margin', was?.margin, 0.01)),
    el('button', { class: 'btn', type: 'submit', id: 'figures-save' }, t(was ? 'figuresSave' : 'figuresStart'))));
  fields.sales.focus();
}
function enteredCard(c) {
  if (c.blank) return el('div', { class: 'card', id: 'financials-card' }, el('h2', {}, t('blankTitle')), el('p', {}, t('blankText', { name: c.name })), el('button', { class: 'btn small', 'data-figures': c.id, onclick: () => enterFigures(c) }, t('blankDo')));
  const e = c.entered, row = (k, v) => el('tr', {}, el('td', {}, t(`figureShort.${k}`)), el('td', { class: 'num' }, v));
  const or = (v, k) => (v == null ? t('enteredTypical', { v: signedPct(e[k]) }) : signedPct(v));
  return el('div', { class: 'card', id: 'financials-card' }, el('h2', {}, t('enteredTitle', { name: c.name })), el('p', { class: 'small muted' }, enteredWords(c)),
    el('div', { class: 'calc-wrap' }, el('table', { class: 'calc fin' }, el('tbody', {}, row('sales', bigMoney(e.sales)), row('shares', inBn(e.shares)), row('growth', or(e.growth, 'g')), row('margin', or(e.margin, 'm'))))),
    el('p', { class: 'small', style: 'margin:10px 0 0' }, changeFigures(c)));
}
function financialsCard(c) {
  if (c.entered) return enteredCard(c);
  const last = c.quarters.at(-1), cell = (x) => el('td', { class: 'num' }, x ?? '');
  const table = (heads, rows) => el('div', { class: 'calc-wrap' }, el('table', { class: 'calc fin' },
    el('thead', {}, el('tr', {}, el('th', {}, t('finMillions')), heads.map((h) => el('th', { class: 'num' }, h)))),
    el('tbody', {}, rows.filter(Boolean).map(([k, xs]) => el('tr', {}, el('td', {}, k), xs.map(cell))))));
  const growth = (xs, lag) => xs.map((x, i) => (i >= lag ? pctSigned(x.revenue / xs[i - lag].revenue - 1) : ''));
  const q = c.quarters, y = c.years;
  const late = (Date.now() - Date.parse(last.end)) / 86400000 > 150;
  return el('div', { class: 'card', id: 'financials-card' },
    el('h2', {}, t('finTitle', { name: c.name })),
    help(t('finNote', { q: qName(c, last.end), date: shortDate(last.end) }), isProperty(q) ? t('finProperty') : null, t('finShares', { n: t('billions', { v: (c.latest.shares / 1e9).toFixed(2) }), source: c.latest.sharesSource, date: shortDate(c.latest.sharesAsOf) })),
    last.release || late ? el('p', { class: 'small muted' }, last.release ? t(q.some((x) => x.release && !Number.isFinite(x.fcf)) ? 'finFromRelease' : 'finFromReleaseAll', { qs: q.filter((x) => x.release).map((x) => qName(c, x.end)).join(', ') }) : t('finLate')) : null,
    ...oddYear(c),
    el('h3', {}, t('finQuarters')),
    table(q.map((x) => qName(c, x.end)), [[t('chartSales'), q.map((x) => mill(x.revenue))], [t('finGrowth'), growth(q, 4)], [t('chartProfit'), q.map((x) => (x.netIncome == null ? '' : mill(x.netIncome)))], [t('finMargin'), q.map((x) => (x.netIncome == null ? '' : pct(x.netIncome / x.revenue)))],
      ...(hasCash(c) ? [q.some((x) => x.cfo != null) ? [t('finCfo'), q.map((x) => (x.cfo == null ? '' : mill(x.cfo)))] : null, q.some((x) => x.capex != null) ? [t('finCapex'), q.map((x) => (x.capex == null ? '' : mill(-x.capex)))] : null, q.some((x) => x.stockPay != null) ? [t('finStockPay'), q.map((x) => (x.stockPay == null ? '' : mill(-x.stockPay)))] : null, q.some((x) => x.kept != null) ? [t('finKept'), q.map((x) => (x.kept == null ? '' : mill(-x.kept)))] : null, q.some((x) => x.preferred > 0) ? [t('finPreferred'), q.map((x) => (x.preferred ? mill(-x.preferred) : ''))] : null, q.some((x) => x.others > 0) ? [t('finOthers'), q.map((x) => (x.others ? mill(-x.others) : ''))] : null,
        [t('finCash'), q.map((x) => (x.fcf == null ? '' : mill(x.fcf)))], [t('finCashMargin'), q.map((x) => (x.fcf == null ? '' : signedPct(x.fcf / x.revenue)))]] : [])]),
    el('h3', { style: 'margin-top:14px' }, t('finYears')),
    table(y.map((x) => shortDate(x.fiscalYearEnd)), [[t('chartSales'), y.map((x) => mill(x.revenue))], [t('finGrowth'), growth(y, 1)], y.some((x) => x.operatingIncome != null) ? [t('finOperating'), y.map((x) => (x.operatingIncome == null ? '' : mill(x.operatingIncome)))] : null, [t('chartProfit'), y.map((x) => mill(x.netIncome))], [t('finMargin'), y.map((x) => pct(x.netIncome / x.revenue))]]),
    ...balanceRow(c));
}

// ---------- The analysts reviewing this company in public ----------
/** Each analyst's latest published valuation of a company, newest first; yours too. */
function reviewsOf(id) {
  const seen = new Set();
  return allValuations().filter((v) => v.company === id && !v.left && !v.given && !seen.has(v.analyst) && seen.add(v.analyst));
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
let valueObserver, playObserver;
function watchValueCard() {
  valueObserver?.disconnect();
  valueObserver = new IntersectionObserver((entries) => { const mv = $('#mini-value'); if (mv) mv.hidden = entries.at(-1).isIntersecting; }, { rootMargin: '-60px 0px 0px 0px' });
  valueObserver.observe($('#value-top'));
  // Undo and Redo stand in the bar at the top only while what one plays with is on the screen.
  playObserver?.disconnect();
  playObserver = new IntersectionObserver((entries) => $('#mini-value')?.classList.toggle('playing', entries.at(-1).isIntersecting), { rootMargin: '-160px 0px -160px 0px' });
  playObserver.observe($('#chart-card'));
}
function figure(k, v) { return el('div', { class: 'figure' }, el('div', { class: 'k' }, k), el('div', { class: 'v num' }, v)); }

// Sales and net profit by quarter: the 12 reported, then the active scenario's forecast to 30 years.
// Quarters after the last period's end follow its levels (they continue forever), drawn lighter.
function forecastQuarters(c, s, H) {
  const sales = [], out = [];
  const recent = salesBase(c.quarters);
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
const reported = (c) => c.quarters.map((x, i) => ({ name: qName(c, x.end), sales: x.revenue, profit: flowOf(c, x), growth: i >= 4 ? x.revenue / c.quarters[i - 4].revenue - 1 : null, margin: flowOf(c, x) == null ? null : flowOf(c, x) / x.revenue, past: true }));
// The share of the width each stretch of time gets in the 'near' view: reported, years 1 to 3, 4 to 10, 11 to 20, 21 to 30, long term.
const NEAR = [[FINE, 0.48], [20, 0.12], [40, 0.15], [40, 0.11], [4, 0.05]], NEAR_SMALL = [[FINE, 0.54], [20, 0.13], [40, 0.13], [40, 0.09], [4, 0.05]];
/** What the graphs share, so that one quarter sits at the same place in all of them. x: left edge of a column; w: its width; find: the column under a pixel, with its fraction. */
function frameOf(box, P) {
  // On a narrow screen the controls keep a width a finger can use, and slide sideways.
  const near = state.view === 'near', seen = Math.max(300, Math.round(box.clientWidth || 340)), W = near && box.classList.contains('strips') && !box.classList.contains('still') ? Math.max(seen, 1200) : seen, big = window.innerWidth >= 1100;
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
  drawMoney($('#chart'), c, m);
  drawStrips($('#strips'), c, m, s);
}
/** The result on one graph: the free cash flow of each quarter as it comes in, pale, and its worth today, dark; under it, on the same time line, what each stretch of years puts in the value of a share (founder, decision 293). All the scenarios together, by weight, as the value itself. */
function drawMoney(box, c, m) {
  const res = weightedOf(c, m), split = splitParts(c, m, res), H = horizonOf(m.periods), runs = split ? res.items.map((x, i) => ({ ...x, s: m.scenarios[i] })).filter((x) => x.ok && x.share > 0) : [];
  const past = reported(c), P = past.length, F = frameOf(box, P), { W, big, padL, padR, N, x, w } = F, long = P + longStart(m);
  const flows = runs.map((run) => { let d = 1; const q = run.result.quarters, last = q.at(-1); return forecastQuarters(c, run.s, H).slice(0, N).map((f, i) => { d = q[i]?.discount ?? d / Math.pow(1 + last.ret, 0.25); return { sales: run.share * f.sales, profit: run.share * f.profit, today: run.share * f.profit * d }; }); });
  const ahead = Array.from({ length: N }, (_, q) => ({ name: forecastQ(c, q), q, after: q >= H, ...Object.fromEntries(['sales', 'profit', 'today'].map((k) => [k, flows.length ? sum(flows.map((f) => f[q][k])) : null])) }));
  const all = [...past, ...ahead], foot = big ? 24 : 18, top = big ? 24 : 18, room = big ? 220 : 150, Ht = top + room;
  const vals = all.flatMap((d) => [d.profit, d.today]).filter(Number.isFinite), rawMax = Math.max(1, ...vals), scale = `max-cash-${N}`;
  // A steady scale while the analyst edits, so the bars visibly move; it changes only when bars would leave the
  // chart or shrink below half of it.
  if (!m[scale] || (!chartHeld && (rawMax > m[scale] || rawMax < m[scale] / 2))) m[scale] = rawMax * 1.08;
  else if (chartHeld && rawMax * 1.03 > m[scale]) m[scale] = rawMax * 1.03; // a bar pushed over the top opens the scale at once
  const yMax = m[scale], yMin = Math.min(0, ...vals), y = (v) => top + ((yMax - v) / (yMax - yMin)) * room;
  const sv = svg('svg', { class: big ? 'fc-chart big' : 'fc-chart', viewBox: `0 0 ${W} ${Ht + foot}`, width: W, height: Ht + foot, role: 'img', 'aria-label': t('resultAria') });
  // The bands are the stretches of years named under the graph.
  const band = (cls, a, b) => sv.append(svg('rect', { class: `band ${cls}`, x: x(a), y: 0, width: Math.max(0, x(b) - x(a)), height: Ht }));
  band('past', 0, P);
  if (x(P) - x(0) > 62) svgText(sv, 'band-label', 3 + x(0), big ? 16 : 13, say(c, 'chartReportedShort'));
  const stretches = (split?.parts ?? []).filter((p) => p.from != null && p.from < N).map((p) => ({ ...p, a: x(P + p.from), b: x(P + Math.min(p.to, N)), whole: p.to <= N || (p.to === Infinity && N === MAX_QUARTERS) }));
  stretches.forEach((p, i) => band(i % 2 ? 'odd' : 'even', P + p.from, P + Math.min(p.to, N)));
  const tick = niceStep((yMax - yMin) / 4);
  for (let v = Math.ceil(yMin / tick) * tick; v <= yMax + 1e-6; v += tick) {
    sv.append(svg('line', { class: Math.abs(v) < 1e-6 ? 'base' : 'grid', x1: padL, x2: W - padR, y1: y(v) + 0.5, y2: y(v) + 0.5 }));
    svgText(sv, 'axis', padL - 5, y(v) + 3, Math.abs(v) < 1e-6 ? '0' : bigMoney(v).replace(' ', '\u202f'), 'end');
  }
  all.forEach((one, i) => {
    if (i > long) return;
    const d = i === long ? { ...one, ...Object.fromEntries(['sales', 'profit', 'today'].map((f) => [f, mean(all.slice(i).map((z) => z[f]))])) } : one, wide = i === long ? x(P + N) - x(i) : w(i), bw = Math.max(1, wide * 0.74);
    for (const [v, cls] of [[d.profit, d.past ? 'b-profit' : 'b-day'], [d.today, 'b-profit']]) {
      if (!Number.isFinite(v)) continue;
      const from = y(Math.max(v, 0)), to = y(Math.min(v, 0));
      sv.append(svg('rect', { class: `${cls} ${d.past ? 'past' : d.after ? 'after' : 'fc'}`, x: x(i) + (wide - bw) / 2, y: from, width: bw, height: Math.max(0.5, to - from), rx: Math.min(2, bw / 3) }));
    }
    const hit = svg('rect', { class: 'hit', x: x(i), y: 0, width: wide, height: Ht }), money0 = (v) => (Number.isFinite(v) ? bigMoney(v) : t('notGiven'));
    withTip(hit, { head: i === long ? t('chartTipLong', { from: periodName(c, m, m.periods.at(-1)) }) : t('chartTip', { q: d.name, where: d.past ? say(c, 'chartTipReported') : d.after ? t('chartTipAfter') : t('chartTipForecast') }), rows: [
      [t('chartTipSales'), money0(d.sales)], [t('chartTipCash'), money0(d.profit)], d.profit == null || !(d.sales > 0) ? null : [t('chartTipMargin'), signedPct(d.profit / d.sales)], d.past ? null : [t('cashToday'), money0(d.today)]] });
    sv.append(hit);
  });
  drawYears(sv, all, F, Ht, Ht + foot - 6, long);
  sv.append(svg('line', { class: 'now', x1: x(P), x2: x(P), y1: 0, y2: Ht }));
  const key = el('div', { class: 'legend' }, el('span', {}, el('i', { class: 'sw past-cash' }), say(c, 'chartReportedShort')), el('span', {}, el('i', { class: 'sw day' }), t('cashDay')), el('span', {}, el('i', { class: 'sw profit' }), t('cashToday')),
    runs.length > 1 ? el('span', { class: 'muted' }, t('allByWeight')) : null, quarterKey(c) ? el('span', { class: 'muted' }, quarterKey(c)) : null);
  box.replaceChildren(key, sv, ...(split ? splitRow(split, stretches, W) : []));
  resultWords = split ? [t('resultHelp'), split.note, runs.length > 1 ? t('splitTogether') : '', split.whole > 0 ? t('splitShare', { v: money(split.whole) }) : ''].filter(Boolean).join(' ') : t('resultHelp');
}
/** Under the graph of the cash: what each stretch of years puts in the value of a share, right under its years, and what is not on the time line (cash at hand) before them on the same line (founder, decision 314); all in one list where they are too narrow or run out of the graph. */
function splitRow({ parts, whole }, stretches, W) {
  const show = (p) => (p.signed ? signedMoney(p.v) : p.v < -0.005 ? `−${money(-p.v)}` : money(Math.abs(p.v))), share = (p) => (whole > 0 ? `${p.v / whole <= -0.005 ? '−' : ''}${pct(Math.abs(p.v) / whole, 0)}` : null);
  const cell = (p, name = p.label, style = null) => el('div', { class: `from-part${p.v < -0.005 ? ' minus' : ''}`, style, title: p.label }, el('span', { class: 'from-name' }, name), el('strong', {}, show(p)), share(p) ? el('span', { class: 'from-share' }, share(p)) : null);
  const off = parts.filter((p) => p.from == null), room = off.length ? ((stretches[0]?.a ?? 0) - 9) / off.length : Infinity; // before the first year, under the quarters reported
  const placed = stretches.length > 1 && room >= 84 && stretches.every((p) => p.whole && p.b - p.a >= (p.to === Infinity ? 40 : 84));
  return [el('h4', { class: 'from-title' }, t('splitTitle', { v: money(whole) })),
    placed ? el('div', { class: 'from-row num', style: `width:${W}px` }, off.map((p, i) => cell(p, p.label, `left:${i * room}px;width:${room - 3}px`)), stretches.map((p) => cell(p, p.to === Infinity ? t('axisLongName') : p.label, `left:${p.a}px;width:${p.b - p.a - 3}px`))) : null,
    placed ? null : el('div', { class: 'from-list num' }, parts.map((p) => cell(p)))].filter(Boolean);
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
  band('past', 0, P, say(c, 'chartReportedShort'));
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
  // On the third: the saved return one looks at, and the yields the baseline is worked out from (founder, decision 302).
  const over = s.retMode === 'spread', look = still ? null : m.look, shownReturn = look ? (q) => levelAt(look, q) + (look.mode === 'spread' ? gov[q] : 0) : null, yields = still || s.rf ? null : (q) => (q < CURVE_QUARTERS ? parAt(state.treasury.par, (q + 1) / 4) : null);
  const made = KEYS.map((k) => {
    const F = frameOf(box, past.length), { W, big, padL, padR, P, N, x, w } = F;
    const at = (q) => e[k][Math.min(q, H - 1)], recent = baseOf(c, m).recent, away = k === 'growth' && ran(recent), even = away ? evenGrowth(e[k], recent) : e[k];
    const r = implies && c.marketPrice > 0 ? impliedShift(baseOf(c, m), [{ weight: 1, path: e }], k, c.marketPrice, IMPLIED_SPAN[k]) : null;
    const span = Math.min(N, IMPLIED_SPAN[k]), implied = r?.ok ? (q) => at(q) + (q < span ? r.delta : 0) : null;
    const quarters = Array.from({ length: N }, (_, q) => q), ruled = away ? quarters.slice(4) : quarters; // the first year of a company whose sales ran away stays at the edge too, its figure in its tip
    // A past of several hundred percent does not flatten the forecast: it stays at the edge, and its tip gives the figure (Anthropic, Micron; decision 176).
    const own = [0, ...ruled.map(at), ...(implied ? ruled.map(implied) : [])].filter(Number.isFinite), most = Math.max(1, 1.5 * Math.max(...own.map(Math.abs)));
    const vals = [...own, ...(k === 'ret' ? [...gov.slice(0, N), ...(shownReturn ? quarters.map(shownReturn) : [])] : past.map((d) => d[k]).filter((v) => v != null).map((v) => clamp(v, -most, most)))].filter(Number.isFinite);
    if (!m.scales[k] || !chartHeld) { const lo = Math.min(...vals), hi = Math.max(...vals, lo + 0.06); m.scales[k] = [lo - (lo < 0 ? 0.08 : 0) * (hi - lo), hi + 0.28 * (hi - lo)]; }
    else {
      // While a level is held the scale is steady, until the level nears its top or bottom: from there the scale opens with the hand.
      const own = ruled.map(at).filter(Number.isFinite), up = Math.max(...own), down = Math.min(...own), [a, b] = m.scales[k];
      m.scales[k] = [down < 0 ? Math.min(a, down - 0.08 * (b - down)) : a, Math.max(b, up + 0.12 * (up - a))];
    }
    const [lo, hi] = m.scales[k], Ht = (still ? (big ? 150 : 100) : big ? 200 : 140) + head, padT = head, padB = 6, plotH = Ht - padT - padB; // the graph itself; the years come under it
    const y = (v) => padT + ((hi - clamp(v, lo, hi)) / (hi - lo)) * plotH;
    const sv = svg('svg', { class: `fc-chart strip-svg${big ? ' big' : ''}`, 'data-k': k, 'data-plot': plotH, viewBox: `0 0 ${W} ${Ht + foot}`, width: W, height: Ht + foot, role: 'img', 'aria-label': t('stripAria', { label: t(`inputs.${k}.label`), name: s.name }) });
    drawBands(sv, c, m, F, { top: 0, height: Ht, labelY: row, pick: true });
    named.draw(sv, head - 7);
    drawYears(sv, shown, F, Ht, Ht + foot - 6, P + longStart(m));
    const tick = niceStep((hi - lo) / 4);
    for (let v = Math.ceil(lo / tick) * tick; v <= hi; v += tick) {
      sv.append(svg('line', { class: Math.abs(v) < 1e-9 ? 'base' : 'grid', x1: padL, x2: W - padR, y1: y(v), y2: y(v) }));
      if (y(v) > padT + 3) svgText(sv, 'axis', padL - 5, y(v) + 4, signedPct(Math.abs(v) < 1e-9 ? 0 : v), 'end');
    }
    // One step per quarter.
    const line = (f, a, b) => { let d = ''; for (let q = a; q < b; q++) { const v = f(q); if (v == null || !Number.isFinite(v)) continue; d += `${d ? 'L' : 'M'}${x(P + q)} ${y(v)}L${x(P + q + 1)} ${y(v)}`; } return d; };
    if (k === 'ret') {
      const top = line((q) => gov[q], 0, N), moves = over && !still && m.follows;
      if (over) {
        sv.append(svg('path', { class: 'gov', d: `${top}L${x(P + N)} ${y(0)}L${x(P)} ${y(0)}Z` }));
        // What one asks on top of the baseline: the space up to one's line.
        let under = ''; for (let q = N - 1; q >= 0; q--) under += `L${x(P + q + 1)} ${y(gov[q])}L${x(P + q)} ${y(gov[q])}`;
        sv.append(svg('path', { class: 'gov-points', d: `${line(at, 0, N)}${under}Z` }));
      }
      if (yields) sv.append(svg('path', { class: 'ln-yield', d: line(yields, 0, N) }));
      sv.append(svg('path', { class: `ln-gov${moves || !over ? ' moves' : ''}`, d: top }));
      if (over) svgText(sv, 'band-label', x(P) + 6, y(0) - 5, moves ? t('govMoves') : still && !s.rf ? t('govBase') : t('govStays', { date: shortDate(s.rf ? s.rfDate : state.treasury.date) }));
      if (over && y(gov[2]) - y(at(2)) > 34) svgText(sv, 'band-label', x(P) + 6, (y(gov[2]) + y(at(2))) / 2 + 5, t(still ? 'govPointsOf' : 'govPoints'));
      if (shownReturn) sv.append(svg('path', { class: 'ln-look', d: line(shownReturn, 0, N) }));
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
      showTip(ev, { head: q >= long ? periodName(c, m, m.periods.at(-1)) : names[P + q].name, rows: [[t(`inputs.${k}.label`), signedPct(at(q))], implied && q < span ? [t('stripTipImplied'), signedPct(implied(q))] : null, ...(k === 'ret' ? [[t('stripTipGov'), pct(gov[q], 2)], [t(still ? 'govPointsOf' : 'govPoints'), signedPct(at(q) - gov[q])], yields?.(q) != null ? [t('tipYield', { y: (q + 1) / 4 }), pct(yields(q), 2)] : null, shownReturn ? [look.name, signedPct(shownReturn(q))] : null] : [])] });
    });
    sv.append(hover);
    // The reported quarters say their name and figure too, with their point made larger. A required return has no past.
    if (k !== 'ret' && P) {
      const seen = svg('circle', { class: 'pt-seen', r: 5, visibility: 'hidden' }), before = svg('rect', { class: 'look', 'data-past': k, x: x(0), y: 0, width: x(P) - x(0), height: Ht });
      const tell = (ev) => {
        const i = clamp(Math.floor(F.find(ev.clientX - sv.getBoundingClientRect().left)), 0, P - 1), v = past[i][k], has = Number.isFinite(v);
        showTip(ev, { head: t('chartTip', { q: past[i].name, where: say(c, 'chartTipReported') }), rows: [[t(k === 'growth' ? 'chartTipGrowth' : `inputs.${k}.label`), has ? signedPct(v) : t('notGiven')]] });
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
        // Between two single cells an edge cannot move: the mouse draws across them instead.
        const ex = x(P + p.start + p.length), room = edgesIn({ start: p.start, length: p.length + m.periods[j + 1].length }).length > 1;
        sv.append(svg('line', { class: 'edge-line', x1: ex, x2: ex, y1: 0, y2: Ht }));
        if (room && !still) sv.append(svg('rect', { class: 'edge-grip', x: ex - 3, y: padT + plotH / 2 - 11, width: 6, height: 22, rx: 3 }), svg('rect', { class: 'edge', 'data-edge': j, x: ex - 7, y: 0, width: 14, height: Ht }));
      }
      const v = mean(quarters.slice(p.start, p.start + n).map(at)), cy = y(at(p.start + Math.floor(n / 2)));
      if (wide >= 9 && !still) sv.append(svg('circle', { class: 'knob', cx: mid, cy, r: wide >= 16 ? 7 : 4.5 }));
      if (!still) sv.append(svg('circle', { class: 'knob-hit', 'data-period': j, cx: mid, cy, r: clamp(wide / 2 - 8, 4, 20) }));
      if (wide > 60 || (j === m.sel && !still) || (big && wide > signedPct(v).length * 7.4 + (signedPct(v).length < 4 ? 6 : 1))) svgText(sv, wide > 60 ? 'knob-label' : 'knob-label close', wide > 110 && !still ? mid + 13 : mid, cy < padT + 18 ? cy + 22 : cy - 11, signedPct(v), wide > 110 && !still ? 'start' : 'middle');
    });
    return [el('div', { class: 'strip-head' }, el('strong', {}, lineMark(k), t(`inputs.${k}.label`)),
      el('span', {}, el('i', { class: 'key mine' }), t(mine, { v: signedPct(first10(even)) }), k === 'ret' && over ? [' = ', el('i', { class: 'key points' }), t(still ? 'sumPointsOf' : 'sumPoints', { v: signedPct(first10(even) - first10(gov)) }), ' + ', el('i', { class: 'key gov' }), t('sumBase', { v: pct(first10(gov)) })] : null),
      k === 'ret' && !over ? el('span', {}, el('i', { class: 'key gov-line' }), t('sumGov', { v: pct(first10(gov)) })) : null,
      k === 'ret' && yields ? el('span', {}, el('i', { class: 'key yield' }), t('lineYield')) : null,
      k === 'ret' && shownReturn ? el('span', { id: 'look-key' }, el('i', { class: 'key look' }), `${look.name}: ${signedPct(first10(quarters.map(shownReturn)))}`) : null,
      implies && c.marketPrice > 0 ? el('span', {}, el('i', { class: 'key implied' }), implied ? t('stripImplied', { v: signedPct(first10(even) + r.delta) }) : t('stripNoImplied')) : null), sv];
  });
  // The boxes of the graphs stay in place while the graphs are drawn again.
  if (box.children.length === made.length) made.forEach((xs, i) => xs.forEach((x, j) => box.children[i].children[j].replaceWith(x)));
  else box.replaceChildren(...made.map((xs, i) => el('div', { class: 'strip-graph' }, xs)));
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
    drag = { m, s, k, i, sv0: sv.getBoundingClientRect().left, q: m.periods[i].start, edge: edge != null, x0: ev.clientX, y: ev.clientY, moved: 0, F, perPx: (hi - lo) / Number(sv.dataset.plot), from: edge != null ? m.periods[i].length : s.path[k][m.periods[i].start], both: edge != null ? m.periods[i].length + m.periods[i + 1].length : 0 };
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
      // An edge stops where a cell begins: a quarter in the first five years, a year after.
      const F = drag.F, start = m.periods[i].start, at = F.find(F.x(F.P + start + drag.from) + ev.clientX - drag.x0) - F.P, next = start + drag.both, low = isEdge(start) ? (start < FINE ? start + 1 : start + 4) : snap(start + 4), high = next <= FINE ? next - 1 : Math.ceil(next / 4) * 4 - 4;
      const length = clamp(clamp(snap(at), low, Math.max(low, high)) - start, 1, drag.both - 1);
      if (length !== m.periods[i].length) { applyEdit(m, { op: 'resize', i, length }); update(); }
      showTip(ev, t('edgeTip', { n: i + 1, q: forecastQ(company(), m.periods[i].start + length - 1), y: String((m.periods[i].start + length) / 4) }));
      return;
    }
    // With Shift held, the level moves five times finer, from where it stands.
    drag.moved += (drag.y - ev.clientY) * drag.perPx * (ev.shiftKey ? 0.2 : 1); drag.y = ev.clientY;
    const level = (p) => round(limitLevel(m, s, p, k, drag.from + drag.moved), 0.001);
    let p = m.periods[i];
    if (isCell(m, p)) {
      // Over single cells the mouse draws: each quarter or year passed takes the level of the hand, evenly in between.
      const q = clamp(Math.floor(drag.F.find(ev.clientX - drag.sv0)) - drag.F.P, 0, drag.F.N - 1), to = m.periods.find((x) => q >= x.start && q < x.start + x.length);
      if (to && to.start !== drag.q && isCell(m, to)) {
        const was = m.periods.indexOf(p = m.periods.find((x) => x.start === drag.q)), now = m.periods.indexOf(to), a = s.path[k][drag.q], b = level(to), n = Math.abs(now - was), dir = Math.sign(now - was);
        for (let j = 1; j <= n; j++) { const x = m.periods[was + dir * j]; if (isCell(m, x)) putLevel(m, s, x, k, round(a + ((b - a) * j) / n, 0.001)); }
        drag.q = to.start; m.sel = now;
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
    settleMove(company(), model());
  };
  // A double click separates a block into its cells.
  box.addEventListener('dblclick', (ev) => {
    const sv = ev.target.closest('svg[data-k]');
    if (!sv) return;
    const m = model(), F = frameOf(box, company().quarters.length), q = Math.floor(F.find(ev.clientX - sv.getBoundingClientRect().left)) - F.P;
    const i = m.periods.findIndex((p) => q >= p.start && q < p.start + p.length);
    if (i >= 0) separate(m, i);
  });
  box.addEventListener('pointerup', drop);
  box.addEventListener('pointercancel', drop);
}
/** Keeps a dragged level where a value exists: the last period continues forever, so there the return stays 3 points above growth, in every scenario that moves. The boxes go further. */
function limitLevel(m, s, p, k, v) {
  // Any quarter may be dragged up to 300% (decision 270). Where sales ran away from the year before, one of the first year may go further: up to four times the latest one.
  const recent = m.apart && p.start < 4 ? salesBase(company().quarters) : null;
  const lim = { growth: [-0.5, Math.max(3, recent ? (4 * recent[3]) / recent[p.start] - 1 : 0)], margin: [-3, 0.9], ret: s.retMode === 'spread' ? [0, 0.4] : [0.01, 0.6] }[k];
  let [lo, hi] = lim;
  if (p === m.periods.at(-1) && k !== 'margin') {
    const moving = m.together ? m.scenarios : [s], room = Math.max(0, Math.min(...moving.map((x) => eff(x).ret.at(-1) - x.path.growth.at(-1))) - 0.03), now = s.path[k][p.start];
    if (k === 'growth') hi = Math.min(hi, now + room); else lo = Math.max(lo, now - room);
  }
  return clamp(v, lo, Math.max(lo, hi));
}
/** Where the value of a share comes from: today's worth of the cash of each stretch of years, then of everything after. All the scenarios together, by their weights, so it adds up to the value shown (decision 181). from, to: its quarters; without them, an amount that is not on the time line. */
function splitParts(c, m, res) {
  const runs = res.ok ? res.items.filter((x) => x.ok && x.share > 0) : [], r = runs[0]?.result;
  if (!r) return null;
  // The last period continues forever, so it is one part with what follows it.
  const H = horizonOf(m.periods), last = m.periods.at(-1), single = m.periods.length === 1, H0 = single ? H : last.start, ends = [12, 20, 40, 80, H0].filter((q, i, xs) => q <= H0 && xs.indexOf(q) === i);
  const worth = (a, b) => sum(runs.map((x) => (x.share * sum(x.result.quarters.slice(a, b).map((q) => q.pv))) / x.result.shares));
  const parts = ends.filter((e) => e > 0).map((e, i, xs) => { const from = i ? xs[i - 1] : 0; return { label: periodName(c, { periods: [null, null] }, { start: from, length: e - from }), v: worth(from, e), from, to: e }; });
  parts.push({ label: t('splitEver', { a: H0 / 4 + 1 }), v: worth(H0, H) + sum(runs.map((x) => (x.share * x.result.terminal.pv) / x.result.shares)), from: H0, to: Infinity });
  if (r.cash) parts.push({ label: t('cashAtHand'), v: r.cash / r.shares });
  for (const x of m.other) if (x.n) parts.push({ label: otherName(x), v: x.n / r.shares, signed: true });
  // A scenario worth less than nothing counts as $0: what it was below zero is put back here.
  const floored = -sum(runs.map((x) => x.share * Math.min(0, x.result.perShare)));
  if (floored > 0.005) parts.push({ label: t('splitFloored'), v: floored });
  return { parts, whole: res.perShare, note: t(r.other ? 'splitNoteOther' : r.cash ? 'splitNoteCash' : 'splitNote') };
}
/** The element at the top of one's analysis: the market price, one's value, how they stand to each other, the last move (decision 282). */
function drawTop(card, c, m, res, trouble) {
  const v = res.ok ? res.perShare : null, price = c.marketPrice > 0 ? c.marketPrice : null, range = res.ok ? rangeOfValues(res, m.scenarios) : null, shares = sharesOf(c, m), mv = m.move;
  const spot = (x) => `${clamp(x / price / 2, 0, 1) * 100}%`;
  card.replaceChildren(...[
    el('div', { class: 'top-cols' },
      marketCol(c, shares),
      el('div', { class: 'res-col yours' },
        el('div', { class: 'label' }, t('scoreLabel')),
        el('div', { class: 'res-line' }, el('div', { class: 'res-big num', id: 'score-value' }, v == null ? t('noValue') : money(v)), v != null && price ? el('div', { class: 'gap-pill num', id: 'gap' }, gapTextOf(gap(v, price))) : null),
        v == null ? null : el('div', { class: 'res-sub num', id: 'your-cap' }, t('capLine', { v: bigMoney(v * shares) }), range && !range.single ? el('span', { id: 'your-range' }, ` · ${t('scenarioSpan', { v: rangeText(range) })}`) : null)),
      el('div', { class: 'res-col top-move' },
        el('div', { class: 'label' }, t('lastMove')),
        el('div', { class: `top-moved num chg ${mv > 0.004 ? 'up' : mv < -0.004 ? 'down' : ''}`, id: 'score-move' }, mv == null || Math.abs(mv) < 0.005 ? '–' : signedMoney(mv)))),
    trouble,
    price && v != null ? el('div', { class: 'gauge', role: 'img', 'aria-label': t('gaugeAria', { v: money(v), p: money(price) }) },
      range ? el('span', { class: 'g-range', style: `left:${spot(range.lo)};right:calc(100% - ${spot(range.hi)})` }) : null,
      el('span', { class: 'g-price' }), el('span', { class: 'g-price-label small num' }, t('gaugePrice', { p: money(price) })), el('span', { class: 'g-dot', style: `left:${spot(v)}` })) : null,
    price && v != null ? el('div', { class: 'res-growth', id: 'implied-growth' }, impliedWords(c, m)) : null].filter(Boolean));
  $('#undo-pair')?.replaceChildren(...playButtons(c, m));
}
/** Where one plays with the timelines, and only there: Undo, Redo, Start again. */
const playButtons = (c, m) => [...undoButtons(c, m, 'period'), el('button', { class: 'btn small ghost', id: 'start-again', disabled: m.start?.key === planKey(m), onclick: () => startAgain(c, m) }, t('startAgain'))];
/** Undo and Redo, wherever one works: at the value, over the periods, and in the bar that stays at the top (there as signs only). */
function undoButtons(c, m, place) {
  const small = place === 'mini', one = (id, sign, can, act) => el('button', { type: 'button', class: small ? 'mini-undo' : 'btn small ghost', id: `${place}-${id}`, disabled: !can, tabindex: small ? -1 : null, title: t(`${id}Help`), 'aria-label': t(id), onclick: () => { act(c, m); $(`#${place}-${id}`)?.focus({ preventScroll: true }); } }, small ? sign : `${sign} ${t(id)}`);
  return [one('undo', '↶', m.past && (m.past.stack.length || m.past.key !== planKey(m)), undo), one('redo', '↷', m.past?.redo?.length && m.past.key === planKey(m), redo)];
}
// Every move is remembered once it is finished: it can be undone, and the draft is kept in this browser.
let moveTimer;
function noteMove(c, m, res) {
  const key = planKey(m), value = res.ok ? res.perShare : null;
  m.past ??= { key, value, stack: [] };
  if (key === m.past.key) return;
  m.move = value != null && m.past.value != null ? value - m.past.value : null;
  const settle = () => { if (chartHeld) moveTimer = setTimeout(settle, 400); else settleMove(c, m); };
  clearTimeout(moveTimer);
  moveTimer = setTimeout(settle, 600);
}
/** A move is finished: it becomes one step to undo. Called at once for a single act, so that two quick ones are two steps. */
function settleMove(c, m) {
  clearTimeout(moveTimer);
  const now = planKey(m);
  if (!m.past || now === m.past.key) return;
  m.past.stack.push(m.past.key);
  if (m.past.stack.length > 60) m.past.stack.shift();
  m.past.redo = [];
  const r = weightedOf(c, m);
  m.past.key = now; m.past.value = r.ok ? r.perShare : null;
  keepDraft(c, m);
}
function keepDraft(c, m) {
  const drafts = store.get('drafts', {}), key = planKey(m);
  // One that still says what the market price says has no plan of its own: it opens at the price of the day.
  noteStart(c.id);
  const saved = drafts[c.id]?.saved;
  drafts[c.id] = { at: new Date().toISOString(), plan: m.start?.key === key && saved !== key ? null : key, from: m.from, ...(saved ? { saved } : {}) };
  store.set('drafts', drafts);
  drawSaveBar();
}
/** Whether the draft of a stock holds something the saved analysis does not. */
const unsaved = (id) => { const d = store.get('drafts', {})[id]; return !!d && !(d.saved && d.saved === d.plan); };
/** The analysis one is working on, as it is kept: a new version when the last one is with others, the same one again while it is one's own only. */
function keptOf(c, m, { scenarios, why, summary, talk }) {
  const last = myVersions(c.id)[0], again = last && seenBy(last) === 'me' ? last : null, before = again ? null : last, was = again ? again.was : before && (before.value ?? valuationOf(before).perShare), root = again ? again.root : before && rootOf(before);
  return {
    // A new version of the same analysis: the earlier ones stay, each with the figures of its day (decision 061); never the market price, which is each reader's own (236).
    ...(root ? { root } : {}), ...(was > 0 ? { was } : {}),
    value: weightedOf(c, m).perShare, 
    base: { recent: salesBase(c.quarters), end: c.quarters.at(-1).end },
    id: again?.id ?? `mine-${Date.now()}`, analyst: 'me', company: c.id, date: new Date().toISOString().slice(0, 10), at: new Date().toISOString(),
    lengths: [...m.lengths], shares: c.entered && m.shares.basis !== 'own' ? { basis: 'own', n: c.latest.shares } : { ...m.shares }, cash: { ...m.cash }, other: otherKept(m), scenarios,
    why, summary, shared: false, from: m.from, ...(talk === false ? { talk: false } : {}),
  };
}
/** The scenarios as they are kept. A return set as a spread either follows the government curve from day to day or keeps the curve of one day. */
const keptScenarios = (m, follows = !!m.follows) => m.scenarios.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, ...(s.retMode === 'spread' && !follows ? { rf: [...curveOf(s)], rfDate: s.rf ? s.rfDate : state.treasury.date } : {}), path: clonePath(s.path) }));
/** Puts it first among one's own; the one it replaces goes. Said in the log when it is a new version. */
function putKept(kept) {
  const again = state.published.some((v) => v.id === kept.id);
  state.published = [kept, ...state.published.filter((v) => v.id !== kept.id)]; keepPublished();
  if (!again) noteEvent(kept.company, 'kept', { id: kept.id, value: kept.value });
}
/** Save: one press, nothing asked. It stays in this browser, and one goes on working. */
function saveWork() {
  clearTimeout(moveTimer);
  const c = company(), m = model(), last = myVersions(c.id)[0];
  if (!weightedOf(c, m).ok) { toast(t('noValue')); return; }
  const begun = store.get('reasons', {})[c.id] ?? {}, { summary, ...why } = begun;
  putKept(keptOf(c, m, { scenarios: keptScenarios(m), why: { ...last?.why, ...Object.fromEntries(Object.entries(why).filter(([, x]) => x?.trim())) }, summary: summary?.trim() || last?.summary || '', talk: last?.talk }));
  noteStart(c.id); if (!state.myStocks.includes(c.id)) addStock(c.id);
  const key = planKey(m); store.set('drafts', { ...store.get('drafts', {}), [c.id]: { at: new Date().toISOString(), plan: key, saved: key, from: m.from } });
  drawSaveBar(); drawWorkFacts(); toast(t('savedPrivate'));
}
/** At the top of one's analysis: who sees it, Save, Publish, and the rest behind "⋯" (decisions 217, 278). */
function saveBar(c) {
  const v = myVersions(c.id)[0], open = unsaved(c.id) || !v, others = v && seenBy(v) !== 'me';
  return el('div', { class: 'save-bar', id: 'save-bar' },
    el('span', { class: 'save-state', role: 'status' }, v ? seenTag(v) : null, v && open ? el('span', { class: 'small muted' }, t(others ? 'changesNotOut' : 'changesNotSaved')) : null),
    el('button', { class: `btn small${open ? '' : ' ghost'}`, id: 'save-work', disabled: !open, onclick: saveWork }, t(open ? 'saveButton' : 'savedButton')),
    el('button', { class: `btn small${open ? ' ghost' : ''}`, id: 'share-work', onclick: () => go('publish') }, t('publishButton')),
    workMenu(c, v, open));
}
/** Behind "⋯": what is seldom needed, and when the work was begun and last changed. */
function workMenu(c, v, open) {
  const drafted = !!store.get('drafts', {})[c.id], shut = (what) => () => { menu.open = false; what(); };
  const menu = el('details', { class: 'work-menu', id: 'work-menu' }, el('summary', { class: 'btn small ghost', 'aria-label': t('moreActions'), title: t('moreActions') }, '⋯'),
    el('div', { class: 'work-menu-box' },
      el('button', { type: 'button', id: 'all-my-works', onclick: shut(toMyWorks) }, t('allMyWorks')),
      v ? el('button', { type: 'button', id: 'save-csv', title: t(open ? 'csvSavedTip' : 'csvTip', { file: csvFile(v) }), onclick: shut(() => exportCsv(v)) }, t('exportCsv')) : null,
      el('button', { type: 'button', id: 'make-model', onclick: shut(() => keepAsModel(c, model())) }, t('makeModel')),
      drafted && open ? el('button', { type: 'button', id: 'drop-draft', onclick: shut(() => discard(c.id)) }, t('dropThisDraft')) : null,
      el('p', { class: 'small muted' }, t('draftKept'), ' ', workDates(c.id))));
  return menu;
}
function drawSaveBar() { const x = $('#save-bar'); if (!x) return; const at = x.contains(document.activeElement) ? document.activeElement.id : null, next = saveBar(company()); x.replaceWith(next); if (at) (next.querySelector(`#${at}:not([disabled])`) ?? next.querySelector('#share-work')).focus({ preventScroll: true }); }
/** The model of a stock when the page opens: the draft left there, or a fresh start. */
function openModel(c) {
  const d = store.get('drafts', {})[c.id];
  if (d?.plan) try { const [lengths, kept, shares, cash, other, ...on] = JSON.parse(d.plan), scenarios = isRunning(c.quarters) && !on.includes('year') ? kept.map((s) => ({ ...s, path: { ...s.path, growth: rebase(s.path.growth, lastFour(c), salesBase(c.quarters)) } })) : kept; return Object.assign(newModel(c, { lengths, scenarios, shares, cash, other, follows: on.includes('follows') }), { from: d.from }); } catch { /* a draft of an older version */ }
  return Object.assign(newModel(c), d?.from ? { from: d.from } : {});
}
function redrawAll() { renderShares(company(), model()); renderCash(company(), model()); renderOther(model()); renderScenarios(); renderPeriods(); renderDiscount(); renderImpliedControls(); update(); }
function undo(c, m) {
  clearTimeout(moveTimer);
  const now = planKey(m), key = now !== m.past?.key ? m.past?.key : m.past.stack.pop();
  if (!key) return;
  m.past.redo = [...(m.past.redo ?? []), now];
  putBack(c, m, key);
}
function redo(c, m) {
  if (!m.past?.redo?.length || planKey(m) !== m.past.key) return;
  m.past.stack.push(m.past.key);
  putBack(c, m, m.past.redo.pop());
}
/** The analysis as it stood at one step. */
function putBack(c, m, key) {
  const before = weightedOf(c, m), [lengths, scenarios, shares, cash, other, ...on] = JSON.parse(key);
  m.periods = periodsFromLengths(lengths); m.lengths = lengths; m.scenarios = scenarios; m.shares = shares; m.cash = cash ?? { basis: 'none', n: 0 }; m.other = other ?? []; m.follows = on.includes('follows');
  m.active = Math.min(m.active, scenarios.length - 1); m.implied.from = Math.min(m.implied.from, scenarios.length - 1);
  const after = weightedOf(c, m);
  m.past.key = key; m.past.value = after.ok ? after.perShare : null;
  m.move = after.ok && before.ok ? after.perShare - before.perShare : null;
  keepDraft(c, m);
  redrawAll();
}
function startAgain(c, m) {
  clearTimeout(moveTimer);
  const fresh = Object.assign(newModel(c), m.follows ? { follows: true } : {}), before = weightedOf(c, m), after = weightedOf(c, fresh);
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
const lendsOrServes = (c) => /^6[0-4]/.test(String(codeOf(c) ?? '')) || c.quarters.some((q) => q.kept != null); // a bank, an insurer, a broker or a regulated utility
/** The debt a higher return is asked for (decision 185). */
const owedOn = (c) => owedOf({ id: c.id, cash: c.latest.cash, debt: c.latest.debt, finance: lendsOrServes(c) });
/** The return added for debt, in one line with its "?": what the value uses beyond the analyst's own return. r: the value worked out. Nothing where none is added. */
function debtLine(c, r) {
  if (!r.ok || !(r.extra >= 0.0005)) return [];
  const L = c.latest, owed = owedOn(c), worth = r.perShare * sharesOf(c);
  return [el('span', {}, t('debtLine', { x: points(r.extra) })), help(t('debtHelp'), t('debtHelpHere', { debt: bigMoney(L.debt), cash: bigMoney(L.cash ?? 0), date: shortDate(L.balanceAsOf ?? L.fiscalYearEnd), net: bigMoney(owed), part: worth > 0 ? pct(owed / worth, 0) : '–', worth: bigMoney(worth), x: points(r.extra) }))];
}
function cashOf(c) {
  const L = c.latest, since = c.quarters.filter((q) => q.end > (L.balanceAsOf ?? L.fiscalYearEnd)).map((q) => (q.cfo != null && q.capex != null ? q.cfo - q.capex : q.fcf ?? 0)); // pay given in shares uses no cash
  return spareCash({ cash: L.cash, debt: L.debt, used: sum(since), tax: L.effectiveTaxRate, rate: mean(state.rf.slice(0, 40)), finance: lendsOrServes(c) });
}
/** What the filings say of the cash, in words. */
function cashWords(c) {
  const L = c.latest, x = cashOf(c), vars = { cash: bigMoney(L.cash ?? 0), debt: bigMoney(L.debt ?? 0), date: shortDate(L.balanceAsOf ?? L.fiscalYearEnd), net: bigMoney(x.net ?? 0), used: bigMoney(-x.used), interest: bigMoney(x.interest), n: bigMoney(x.n) };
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
    ...basis === 'own' ? [' ', own, el('span', { class: 'small muted' }, ` ${t('ownCashUnit')}`)] : [], help(cashWords(c)));
}
// Other amounts (decision 109): what belongs to the shareholders, or is owed, and is in no future cash flow. Each one has a name, and adds or takes off.
const MOST_OTHER = 8;
const otherName = (x) => x.name.trim() || t('otherUnnamed');
function renderOther(m, focus = null) {
  const box = $('#other-basis');
  if (!box) return;
  const known = t('otherKnown');
  box.replaceChildren(
    el('div', {}, el('strong', {}, t('otherTitle')), help(t('otherNote'))),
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
window.addEventListener('resize', () => { clearTimeout(chartTimer); chartTimer = setTimeout(() => { if (state.screen === 'value') { renderChart(); } else redrawPage?.(); }, 120); });

// Scenarios: tabs, the active one's name and weight, and "move every period" sliders.
/** Adds the optimistic or the pessimistic scenario beside the main one, which gives it a quarter of the weight. */
function addBeside(m, id) {
  const at = mainScenario(m.scenarios), src = m.scenarios[at], whole = sum(m.scenarios.map((s) => s.weight)) === 100;
  if (whole && src.weight >= 50) src.weight -= 25;
  m.active = id === 'optimistic' ? at : at + 1;
  m.scenarios.splice(m.active, 0, { name: t(`defaultNames.${id}`), weight: 25, retMode: src.retMode, rf: src.rf, rfDate: src.rfDate, path: besideCase(id, src.path) });
  redrawScenarios();
}
/** Takes the chosen scenario away; where the weights made 100%, the heaviest of the others takes its share. */
function dropScenario(m) {
  const whole = sum(m.scenarios.map((s) => s.weight)) === 100, [gone] = m.scenarios.splice(m.active, 1);
  if (whole) m.scenarios.reduce((a, b) => (b.weight > a.weight ? b : a)).weight += gone.weight;
  m.active = Math.min(mainScenario(m.scenarios), m.scenarios.length - 1);
  m.implied.from = Math.min(m.implied.from, m.scenarios.length - 1);
  redrawScenarios();
}
function redrawScenarios() { renderScenarios(); renderPeriods(); renderDiscount(); renderImpliedControls(); settleMove(company(), model()); update(); }
function renderScenarios() {
  const m = model();
  const card = $('#scenarios-card');
  const s = m.scenarios[m.active];
  const tabs = el('div', { class: 'tabs scen-tabs', role: 'tablist' },
    m.scenarios.map((x, i) => el('button', {
      role: 'tab', 'aria-selected': String(i === m.active), 'data-scen': i,
      onclick: () => { m.active = i; renderScenarios(); renderPeriods(); renderDiscount(); update(); },
    }, el('span', { class: 'scen-name' }, x.name), el('strong', { class: 'scen-v num', 'data-scen-value': i }, '–'), m.scenarios.length > 1 ? el('span', { class: 'scen-w num' }, t('weightOf', { w: `${x.weight}%` })) : null)),
  );
  const full = m.scenarios.length >= MOST_SCENARIOS, has = (id) => m.scenarios.some((x) => x.name === t(`defaultNames.${id}`));
  const adds = el('div', { class: 'scen-adds' }, ['optimistic', 'pessimistic'].filter((id) => !full && !has(id)).map((id) => el('button', { type: 'button', class: 'scen-add', id: `add-${id}`, onclick: () => addBeside(m, id) }, `+ ${t(`defaultNames.${id}`)}`)),
    full ? null : el('button', { type: 'button', class: 'scen-add', id: 'add-another', onclick: () => {
      const copy = { name: t('copyOf', { name: s.name }), weight: 0, retMode: s.retMode, rf: s.rf, rfDate: s.rfDate, path: clonePath(s.path) };
      m.scenarios.push(copy); m.active = m.scenarios.length - 1;
      redrawScenarios();
    } }, `+ ${t('addScenario')}`),
    el('button', { type: 'button', class: 'scen-add', id: 'starts-open', 'aria-expanded': String($('#starts-card')?.hidden === false), 'aria-controls': 'starts-card', onclick: () => showStarts($('#starts-card').hidden) }, t('startFrom')));
  const weight = el('input', { type: 'range', id: 'scen-weight', min: 0, max: 100, step: 1, value: s.weight, 'aria-label': t('weight'),
    oninput: (e) => setWeight(Number(e.target.value), typed) });
  // Any weight may be typed, also 12.5 (decision 262).
  const typed = el('input', { type: 'number', id: 'scen-weight-val', class: 'num', min: 0, max: 100, step: 'any', value: s.weight, 'aria-label': `${t('weight')}, %`, oninput: (e) => { if (e.target.value !== '') setWeight(Math.round(clamp(Number(e.target.value), 0, 100) * 100) / 100, weight); }, onblur: (e) => { e.target.value = s.weight; } });
  function setWeight(x, other) { s.weight = x; other.value = x; card.querySelector(`[data-scen="${m.active}"] .scen-w`).textContent = t('weightOf', { w: `${x}%` }); update(); }
  const name = el('input', { type: 'text', id: 'scen-name', maxlength: 40, value: s.name, 'aria-label': t('scenarioName'),
    oninput: (e) => { s.name = e.target.value || '…'; card.querySelector(`[data-scen="${m.active}"] .scen-name`).textContent = s.name; $('#shift-title').textContent = t('moveAll', { name: s.name }); renderDiscount(); renderImpliedControls(); update(); } });
  card.replaceChildren(
    el('div', { class: 'scen-row' }, tabs, adds),
    el('div', { class: 'scen-edit' },
      el('label', {}, t('scenarioName'), ' ', name),
      m.scenarios.length > 1 ? [el('label', { class: 'scen-weigh' }, t('weight'), ' ', weight, el('span', { class: 'typed-weight' }, typed, ' %')),
        el('button', { class: 'link-btn small', id: 'drop-scenario', onclick: () => dropScenario(m) }, t('removeScenario')),
        el('label', { class: 'small' }, el('input', { type: 'checkbox', id: 'together', checked: m.together, onchange: (e) => { m.together = e.target.checked; } }), ' ', t('together')),
        el('span', { class: 'small muted', id: 'weights-total', hidden: true })] : null));
  renderShifts();
}
/** All the periods of a scenario at once, a level up or down: in sight right above the first timeline (founder, decision 301). */
function renderShifts() {
  const m = model(), s = m.scenarios[m.active], box = $('#shift-all');
  if (!box) return;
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
    return el('div', { class: 'shift-one' },
      el('div', { class: 'slider-head' }, el('label', { for: `shift-${k}` }, t(`inputs.${k}.label`)), out), range);
  });
  box.replaceChildren(help(t('moveAllNote')), el('h4', { id: 'shift-title' }, t('moveAll', { name: s.name })), el('div', { class: 'shift-row' }, shifts));
}

// Periods and their assumptions, for the active scenario. It starts as one period. Each period has an end; the next
// period starts after it. In each: sales growth, net margin and required return, each with a box and a slider.
const labelOf = (s, k) => (k === 'ret' && s.retMode === 'spread' ? t('spreadLabel') : t(`inputs.${k}.label`));
function applyEdit(m, edit) {
  const before = m.periods, paths = m.scenarios.map((s) => s.path), levels = m.scenarios.map((s) => periodsFromPath(m.periods, s.path));
  let r = editPeriods(m.lengths, edit);
  // The first four quarters of a company whose sales ran away each keep their own growth: they are not joined, and nothing after them takes their level.
  if (m.apart) { const cut = editPeriods(r.lengths, { op: 'cuts', at: [1, 2, 3, 4] }); r = { lengths: cut.lengths, from: cut.from.map((f) => r.from[f]) }; }
  m.periods = periodsFromLengths(r.lengths);
  m.lengths = m.periods.map((p) => p.length);
  m.scenarios.forEach((s, j) => {
    s.path = pathFromPeriods(m.periods, Object.fromEntries(KEYS.map((k) => [k, r.from.map((f, i) => (m.apart && before[f].start < 4 ? paths[j][k][m.periods[i].start] : levels[j][k][f]))])));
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
  const was = String(m.lengths);
  applyEdit(m, edit);
  if (m.apart && was === String(m.lengths) && edit.op !== 'cuts') toast(t('firstYearApart'));
  m.sel = Math.max(0, m.periods.findIndex((p) => at >= p.start && at < p.start + p.length));
  renderPeriods(); update(); settleMove(company(), m);
}
/** One cell of the time line, or a part of one: a quarter in the first five years, a year after. The long term, which continues forever, is set by itself. */
const isCell = (m, p) => Boolean(p) && p !== m.periods.at(-1) && !edgesIn(p).length;
/** A block back into its cells, each at the level of the block: the value does not move. */
function separate(m, i) {
  const p = m.periods[i], at = edgesIn(p);
  if (at.length) changePeriods(m, { op: 'cuts', at }, p.start);
}
/** The periods i to j as one block, at their average level. */
function joinPeriods(m, i, j) {
  if (j <= i) return;
  const at = m.periods[i].start;
  if (m.apart && at < 4) toast(t('firstYearApart'));
  regroup(m, joined(m.lengths, i, j), at);
}
/** Lays the 30 years out again: each new period takes the average of what it covers; the last one, which continues forever, keeps its level. */
function regroup(m, lengths, at = 0) {
  const next = m.apart ? firstYearApart(lengths) : lengths;
  for (const s of m.scenarios) for (const k of KEYS) s.path[k] = levelled(s.path[k], next);
  m.periods = periodsFromLengths(next); m.lengths = m.periods.map((p) => p.length);
  m.sel = Math.max(0, m.periods.findIndex((p) => at >= p.start && at < p.start + p.length));
  renderPeriods(); update(); settleMove(company(), m);
}
const GRIDS = { detailed: DETAILED, standard: PLAN_LENGTHS, simple: SIMPLE };
const gridOf = (m, g) => (!m.apart ? GRIDS[g] : g === 'standard' ? APART_LENGTHS : firstYearApart(GRIDS[g]));
/** A small picture of a layout: how the time is divided. */
function layoutIcon(g) {
  const sv = svg('svg', { viewBox: '0 0 26 12', width: 26, height: 12, 'aria-hidden': 'true' });
  let x = 0;
  for (const w of { detailed: [3, 3, 3, 3, 3, 3, 3, 3], standard: [3, 3, 3, 6, 10], simple: [8, 8, 9] }[g]) { sv.append(svg('rect', { x, y: 1, width: w - 0.8, height: 10, rx: 1 })); x += w + 0.2; }
  return sv;
}
/** Over the bar: the three layouts, the chosen block to separate, and the way back. */
function renderPeriodTools() {
  const box = $('#period-tools'), c = company(), m = model(), p = m.periods[m.sel];
  if (!box || !p) return;
  const same = (g) => JSON.stringify(gridOf(m, g)) === JSON.stringify(m.lengths), focus = document.activeElement?.closest?.('#period-tools') ? document.activeElement.id : null;
  box.replaceChildren(...[el('strong', {}, t('periodBar')),
    help({ h: t('helpSplit'), p: t('periodHint') }, { h: t('helpLayouts'), p: Object.keys(GRIDS).map((g) => `${t(`grids.${g}`)}: ${t(`gridHelp.${g}`)}.`).join(' ') }, { h: t('undo'), p: t('undoNote') }, { h: t('helpMove'), p: t('playHint') }, { h: t('helpShows'), p: [say(c, 'chartNote'), c.entered ? '' : ` ${t('source', { source: c.source.replace('10-K filings', '10-K and 10-Q filings'), date: shortDate(c.extractedAt) })}`] }, growthNote(c), () => ({ h: t('helpStart'), p: startNote(c, m) })),
    el('div', { class: 'layouts', role: 'group', 'aria-label': t('periodBar') }, Object.keys(GRIDS).map((g) => el('button', { type: 'button', id: `grid-${g}`, title: t(`gridHelp.${g}`), 'aria-pressed': String(same(g)), onclick: () => { if (!same(g)) regroup(m, gridOf(m, g)); } }, layoutIcon(g), t(`grids.${g}`)))),
    edgesIn(p).length > 1 ? el('button', { class: 'link-btn small', id: 'period-separate', onclick: () => separate(m, m.sel) }, t('separate', { name: periodName(c, m, p) })) : null,
    el('span', { class: 'undo-pair', id: 'undo-pair' }, playButtons(c, m))].filter(Boolean));
  if (focus) $(`#${focus}`)?.focus({ preventScroll: true });
}
/** Can a splitter stand, or go, at quarter q? '+' where one can be added, '×' where one can be taken away, else null. */
function splitAt(m, q) {
  if (!(q > 0) || q >= horizonOf(m.periods) || (m.apart && q <= 4)) return null;
  return m.periods.some((p) => p.start === q) ? '×' : isEdge(q) ? '+' : null;
}
/** The round button over the bar that adds or takes away the splitter at quarter q. */
function splitMark(c, m, F, q, more = {}) {
  const sign = splitAt(m, q);
  return sign && q < F.N ? el('button', { type: 'button', class: `pb-mark${sign === '+' ? ' add' : ''}`, 'data-q': q, 'data-bar': `s${q}`, 'aria-label': t(sign === '+' ? 'addSplit' : 'dropSplit', { q: forecastQ(c, q) }), style: `left:${F.x(F.P + q)}px`, ...more }, sign) : null;
}
function useSplit(m, q) {
  const sign = splitAt(m, q), i = m.periods.findIndex((p) => p.start === q);
  if (sign === '+') changePeriods(m, { op: 'cuts', at: [q] }, q);
  else if (sign) joinPeriods(m, i - 1, i);
}
/** Drag across the bar: the periods passed over become one block when the hand lets go. Beside it, the splitter nearest to the hand. */
function joinable(bar) {
  let pull = null;
  const at = (ev) => { const m = model(), F = frameOf($('#strips'), company().quarters.length), q = Math.floor(F.find(ev.clientX - bar.getBoundingClientRect().left)) - F.P; return m.periods.findIndex((p) => q >= p.start && q < p.start + p.length); };
  const range = () => [Math.min(pull.from, pull.to), Math.max(pull.from, pull.to)];
  const stop = () => { bar.querySelector('.pb-join')?.remove(); const was = pull; pull = null; return was; };
  const bare = () => bar.querySelector('.pb-mark.near')?.remove();
  /** Shows the splitter nearest to the hand, to add or to take away. */
  const near = (ev) => {
    if (ev.target.closest?.('.pb-mark')) return;
    const m = model(), F = frameOf($('#strips'), company().quarters.length), x = ev.clientX - bar.getBoundingClientRect().left;
    let best = null;
    for (let q = 1; q < Math.min(F.N, horizonOf(m.periods)); q++) { const d = Math.abs(F.x(F.P + q) - x); if (d < 18 && (!best || d < best.d) && splitAt(m, q)) best = { q, d }; }
    if (Number(bar.querySelector('.pb-mark.near')?.dataset.q) === best?.q) return;
    bare();
    const mark = best && splitMark(company(), m, F, best.q, { tabindex: -1 });
    if (mark) { mark.classList.add('near'); bar.append(mark); }
  };
  bar.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') bare(); });
  bar.addEventListener('click', (ev) => { const mark = ev.target.closest('.pb-mark'); if (mark) useSplit(model(), Number(mark.dataset.q)); else if (ev.detail) near(ev); });
  bar.addEventListener('pointerdown', (ev) => { if (ev.target.closest('.pb-mark')) return; const i = at(ev); if (ev.button > 0 || i < 0) return; pull = { from: i, to: i, id: ev.pointerId }; });
  bar.addEventListener('pointermove', (ev) => {
    if (!pull) { if (!ev.buttons) near(ev); return; }
    if (!ev.buttons) { stop(); return; }
    const i = at(ev);
    if (i < 0 || i === pull.to) return;
    pull.to = i;
    bare();
    try { bar.setPointerCapture(pull.id); } catch { /* the pointer is already gone */ }
    const c = company(), m = model(), [a, b] = range(), F = frameOf($('#strips'), c.quarters.length), start = m.periods[a].start, end = Math.min(F.N, m.periods[b].start + m.periods[b].length), left = F.x(F.P + start);
    let over = bar.querySelector('.pb-join');
    if (!over) bar.append(over = el('div', { class: 'pb-join' }));
    over.style.left = `${left}px`; over.style.width = `${F.x(F.P + end) - left - 1}px`; over.hidden = a === b;
    over.textContent = t('joinThese', { name: periodLabel(c, { start, length: end - start }) });
  });
  bar.addEventListener('pointerup', () => { if (!pull) return; const [a, b] = range(); stop(); if (b > a) joinPeriods(model(), a, b); });
  bar.addEventListener('pointercancel', stop);
  bar.addEventListener('dblclick', (ev) => { if (ev.target.closest('.pb-mark')) return; const i = at(ev); if (i >= 0) separate(model(), i); });
}
/** The periods over the graphs: press one to select it, drag across several to join them, press twice to separate one. */
function drawPeriodBar(c, m, bar, strips, still) {
  const F = frameOf(strips, c.quarters.length), key = JSON.stringify([m.lengths, m.sel, state.view, F.W]);
  if (bar.dataset.key === key) return;
  bar.dataset.key = key;
  const focus = document.activeElement?.closest?.('#period-bar') ? document.activeElement.dataset.bar : null;
  bar.replaceChildren(...m.periods.flatMap((p, j) => {
    if (p.start >= F.N) return [];
    const n = Math.min(p.length, F.N - p.start), left = F.x(F.P + p.start), wide = F.x(F.P + p.start + n) - left, on = j === m.sel, name = periodName(c, m, p), full = periodLabel(c, p), words = name === full ? name : `${name} (${full})`;
    const short = periodShort(c, m, p), text = wide > name.length * 8 + 10 ? name : wide > short.length * 7 + 4 ? short : wide < 24 ? '' : j && j === m.periods.length - 1 ? '∞' : p.start % 4 ? '' : t('yearShort', { a: p.start / 4 + 1 });
    if (still) return [el('span', { class: 'pb', title: words, style: `left:${left}px;width:${Math.max(1, wide - 1)}px` }, text)];
    return [el('button', { class: `pb${edgesIn(p).length ? ' block' : ''}`, 'data-bar': `p${j}`, 'aria-pressed': String(on), 'aria-label': words, style: `left:${left}px;width:${Math.max(1, wide - 1)}px`, onclick: () => { m.sel = j; renderPeriods(); renderChart(); }}, text)];
  }).filter(Boolean));
  // The chosen period always shows its own: those at its two ends, and one to add in its middle.
  const p = m.periods[m.sel];
  if (!still && p) {
    const inside = edgesIn(p).filter((q) => splitAt(m, q) === '+'), half = p.start + p.length / 2, mid = inside.reduce((a, q) => (a == null || Math.abs(q - half) < Math.abs(a - half) ? q : a), null);
    let last = -99;
    for (const q of [p.start, mid, p.start + p.length].filter((x) => x != null)) { const x = F.x(F.P + Math.min(q, F.N)), mark = x - last >= 21 ? splitMark(c, m, F, q) : null; if (mark) { bar.append(mark); last = x; } }
  }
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
  const boxes = KEYS.map((k) => el('span', { class: 'pe-var' },
    el('label', { for: `pe-${k}` }, lineMark(k), labelOf(s, k)),
    el('input', { type: 'number', inputmode: 'decimal', step: 0.1, class: 'cell num', id: `pe-${k}`, 'data-k': k, value: (s.path[k][p.start] * 100).toFixed(1),
      oninput: (e) => { const x = parseFloat(e.target.value); if (Number.isFinite(x)) { putLevel(m, s, m.periods[m.sel], k, x / 100); update(); } } }), el('span', { class: 'unit' }, '%')));
  box.replaceChildren(
    help(t('peHelp')),
    el('div', { class: 'pe-row' }, el('h4', {}, t('peTitle')), el('span', { class: 'pe-step' },
      el('button', { class: 'pe-nav', id: 'pe-prev', 'aria-label': t('prevPeriod'), title: t('prevPeriod'), disabled: i === 0, onclick: () => step(-1) }, '‹'),
      el('strong', {}, periodName(c, m, p)),
      el('button', { class: 'pe-nav', id: 'pe-next', 'aria-label': t('nextPeriod'), title: t('nextPeriod'), disabled: !after, onclick: () => step(1) }, '›')),
      el('span', { class: 'pe-dates' },
        before ? pick('pe-start', t('fromLabel'), span(before.start + 1, end - 1).filter((q) => q === p.start || isEdge(q)), p.start, (q) => forecastQ(c, q), (q) => changePeriods(m, { op: 'resize', i: i - 1, length: q - before.start }, q)) : el('span', {}, t('fromQ', { q: forecastQ(c, 0) })), ' ',
        after ? pick('pe-end', t('toLabel'), span(p.start, after.start + after.length - 2).filter((q) => q === end - 1 || isEdge(q + 1)), end - 1, (q) => `${forecastQ(c, q)}${(q + 1) % 4 ? '' : t('endYears', { y: (q + 1) / 4 })}`, (q) => changePeriods(m, { op: 'resize', i, length: q - p.start + 1 }, p.start)) : el('span', {}, t('toLast'))),
      // Always there, so that nothing moves from one period to the next.
      el('button', { class: 'btn small ghost', id: 'pe-join', disabled: i === 0, onclick: () => joinPeriods(m, m.sel - 1, m.sel) }, t('joinPeriod')),
      el('button', { class: 'btn small ghost', id: 'pe-join-next', disabled: !after, onclick: () => joinPeriods(m, m.sel, m.sel + 1) }, t('joinNext'))),
    el('div', { class: 'pe-row' }, boxes,
      el('span', { class: 'small muted', id: 'pe-eff' }),
      el('button', { class: 'link-btn', id: 'pe-known', onclick: () => $('#period-info').scrollIntoView({ behavior: 'smooth', block: 'center' }) }, t('peInfo', { name: periodName(c, m, p) }))));
  $('#period-info').replaceChildren(el('h2', {}, t('peInfo', { name: periodName(c, m, p) })), help(t('peInfoHelp')), ...(p.length > 4 ? [el('p', { class: 'small muted' }, t('peInfoLong'))] : []), el('div', { class: 'small pe-facts num', id: 'pe-facts' }), ...expected(c, p));
  syncGrid();
  renderPeriodTools();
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
  return t('peFacts', { sales: bigMoney(now.sales), profit: bigMoney(now.profit) }) + (was ? ` ${say(a - 4 + p.length <= c.quarters.length ? c : {}, a - 4 + p.length <= c.quarters.length ? 'peBefore' : 'peBeforeYours', { sales: bigMoney(was.sales), growth: older ? signedPct(was.sales / older.sales - 1) : '–', margin: signedPct(was.profit / was.sales) })}` : '');
}
const ORDINALS = ['first', 'second', 'third', 'fourth'];
/** What the company itself expects for a near quarter or year, from its last results release. Its titles use its own quarters, so they are matched only when those names are known. */
function expected(c, p) {
  const g = state.guidance[c.id];
  if (p.start >= 12 || p.length > 4 || c.entered) return [];
  const [, q, year] = /^Q(\d) (\d{4})$/.exec(forecastQ(c, p.start)), known = ownName(c, c.quarters.at(-1).end);
  const about = (title) => title.includes(year) && (new RegExp(`\\b(${ORDINALS[q - 1]}[- ]quarter|q${q})\\b`, 'i').test(title) || /full[- ]year|fiscal year/i.test(title));
  const rows = known ? (g?.periods ?? []).filter((x) => about(x.title)).flatMap((x) => x.rows.filter((r) => r.text && /revenue|sales|margin|income|EPS|earnings/i.test(r.item)).map((r) => [x.title, r])) : [];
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
  // Stretches with the same level are one; with many levels, the lowest and the highest.
  const runs = [], show = (v) => pct(v);
  let at = 0;
  for (const x of cv.runs) { const last = runs.at(-1); at += x.length; if (last && Math.abs(last.level - x.level) < 0.0005) last.to = at; else runs.push({ level: x.level, to: at }); }
  const levels = runs.map((x) => x.level), words = runs.length > 4 ? t('runSpan', { a: show(Math.min(...levels)), b: show(Math.max(...levels)) }) : runs.map((x, k) => (k === runs.length - 1 ? show(x.level) : t('runTo', { lv: show(x.level), y: x.to / 4 }))).join(t('runThen'));
  return cv.mode === 'spread' ? t('spreadLevel', { v: words }) : t('wholeLevel', { v: words });
};
/** Whether the value goes on moving with the government rate once the analysis is out (founder, decision 299). One that follows holds no rate of an earlier day. */
function setFollows(m, on) { m.follows = on; if (on) for (const s of m.scenarios) { delete s.rf; delete s.rfDate; } }
/** Where the government rates come from, with the way there: the Treasury's own page of the year. */
const ratesSource = () => [t('source', { source: '', date: shortDate(state.treasury.date) }).split(':')[0], ': ', el('a', { href: `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve&field_tdr_date_value=${state.treasury.date.slice(0, 4)}`, target: '_blank', rel: 'noopener noreferrer' }, state.treasury.source), `, ${shortDate(state.treasury.date)}.`];
/** The level of a saved return in one quarter, and whether a scenario asks just that. */
const levelAt = (cv, q) => { let end = 0; for (const x of cv.runs) { end += x.length; if (q < end) return x.level; } return cv.runs.at(-1).level; };
const inUse = (cv, s) => (s.retMode ?? 'abs') === cv.mode && s.path.ret.every((x, q) => Math.abs(x - levelAt(cv, q)) < 0.0005);
function renderDiscount() {
  const m = model(), s = m.scenarios[m.active];
  const mode = s.retMode ?? 'abs';
  const tab = (id) => el('button', { role: 'tab', 'data-mode': id, 'aria-selected': String(mode === id), onclick: () => { for (const x of m.together ? m.scenarios : [s]) setRetMode(m, x, id); renderDiscount(); renderPeriods(); update(); } }, t(`retMode.${id}`));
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
    renderPeriods(); renderDiscount(); update(); toast(t('curveUsed', { name: cv.name }));
  };
  // Under the mouse a saved return shows on the graph above; a press on its name keeps it there.
  const show = (cv) => { if (m.look !== cv) { m.look = cv; renderChart(); } };
  if (m.pinned && ![...state.curves, ...EXAMPLE_CURVES].includes(m.pinned)) m.pinned = null;
  const seen = m.look ?? null; m.look = m.pinned ?? null;
  if (seen !== m.look) renderChart();
  const item = (cv, own) => el('div', { class: 'curve-item', 'data-curve': cv.name, onpointerenter: (e) => { if (e.pointerType === 'mouse') show(cv); }, onpointerleave: (e) => { if (e.pointerType === 'mouse') show(m.pinned ?? null); } },
    el('div', { class: 'curve-name' }, el('button', { type: 'button', class: 'link-btn curve-show', 'aria-pressed': String(m.pinned === cv), title: t('curveShow'), onclick: () => { m.pinned = m.pinned === cv ? null : cv; renderDiscount(); $(`[data-curve="${CSS.escape(cv.name)}"] .curve-show`)?.focus({ preventScroll: true }); } }, cv.name), inUse(cv, s) ? el('span', { class: 'tag in-use' }, t('curveInUse', { name: s.name })) : null, own ? null : el('span', { class: 'tag' }, t('exampleTag')), ' ', el('span', { class: 'small muted' }, runsText(cv))),
    el('button', { class: 'btn small ghost curve-use', onclick: use(cv, false) }, t('useIn', { name: s.name })),
    m.scenarios.length > 1 ? el('button', { class: 'btn small ghost curve-use-all', onclick: use(cv, true) }, t('useInAll')) : null,
    own ? el('button', { class: 'btn small ghost', onclick: () => { state.curves = state.curves.filter((x) => x !== cv); store.set('curves', state.curves); renderDiscount(); } }, t('removePeriod')) : null);
  $('#discount-card').replaceChildren(
    help(t('baseHelp', { date: shortDate(s.rf ? s.rfDate : state.treasury.date) }), t('curveExplain'), { h: t('afterTitle'), p: t('afterHelp') }, { h: t('savedCurves'), p: t('savedCurvesNote') }, ratesSource),
    el('div', { class: 'base-row' }, el('strong', {}, t('baseTitle')),
      el('div', { class: 'tabs', role: 'tablist', 'aria-label': t('baseTitle') }, tab('spread'), tab('abs'))),
    m.scenarios.some((x) => x.retMode === 'spread') ? el('div', { class: 'base-row base-after' }, el('strong', {}, t('afterTitle')),
      el('div', { class: 'tabs', role: 'tablist', 'aria-label': t('afterTitle'), id: 'base-after' }, [false, true].map((on) => el('button', { role: 'tab', 'data-follows': String(on), 'aria-selected': String(!!m.follows === on), onclick: () => { setFollows(m, on); renderDiscount(); renderPeriods(); update(); } }, t(on ? 'afterFollows' : 'afterFixed'))))) : '',
    s.rf && mode === 'spread' ? el('p', { class: 'small', id: 'curve-held' }, t('curveHeld', { date: shortDate(s.rfDate) }), ' ',
      el('button', { class: 'link-btn', onclick: () => { delete s.rf; delete s.rfDate; renderDiscount(); renderPeriods(); update(); } }, t('curveRelease'))) : '',
    // The saved returns stay in sight (founder, decision 298).
    el('div', { class: 'base-saved', id: 'base-saved' }, el('div', { class: 'base-row' }, el('strong', {}, t('savedCurves')), el('span', { class: 'base-save' }, name, el('button', { class: 'btn small ghost', id: 'curve-save', onclick: save }, t('saveCurve')))),
      el('div', { class: 'curve-list' }, state.curves.map((cv) => item(cv, true)), EXAMPLE_CURVES.map((cv) => item(cv, false)))));
}
const EXAMPLE_CURVES = [
  { name: t('exampleCurves.grocery'), mode: 'spread', runs: [{ length: MAX_QUARTERS, level: 0.03 }] },
  { name: t('exampleCurves.ai'), mode: 'spread', runs: [{ length: 20, level: 0.1 }, { length: 20, level: 0.07 }, { length: MAX_QUARTERS - 40, level: 0.045 }] },
];
/** Three lines over 30 years: the yield by maturity, the rate it implies for each quarter, the required return. */
// ---------- What the company expects ----------
function renderGuidance(c, box) {
  box.hidden = !!c.entered;
  if (c.entered) return;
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
    box.replaceChildren(el('h2', {}, t('guidanceTitle', { name: c.name })), help(fromWords('guidance')),
      el('p', { class: 'small' }, t('guidanceWords')),
      quote(0),
      g.quotes.length > 1 ? el('details', { id: 'guidance-more' }, el('summary', {}, t('guidanceMoreWords', { n: g.quotes.length })),
        g.quotes.slice(1).map((_, k) => quote(k + 1, 'margin:8px 0'))) : '',
      el('p', { class: 'small muted' }, src));
    return;
  }
  if (g?.status !== 'found') {
    box.replaceChildren(el('h2', {}, t('guidanceTitle', { name: c.name })), help(fromWords('guidance')),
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
    el('h2', {}, t('guidanceTitle', { name: c.name })), help(fromWords('guidance')),
    el('p', { class: 'guidance-head' }, `${p0.title}: ${first.item}, `, el('strong', {}, firstText), first.prior ? el('span', { class: 'muted small' }, ` ${t('guidancePrior', { prior: first.prior })}`) : null),
    el('details', { id: 'guidance-more' }, el('summary', {}, t('guidanceMore')),
      g.periods.map((p) => el('div', { class: 'calc-wrap' }, el('h3', { style: 'margin:10px 0 4px' }, p.title),
        el('table', { class: 'calc guidance' },
          p.cols ? el('thead', {}, el('tr', {}, el('th', {}, ''), p.cols.map((x) => el('th', {}, x)))) : null,
          el('tbody', {}, p.rows.map((r) => el('tr', {}, el('td', {}, r.item), cells(p, r)))))))),
    el('p', { class: 'small muted' }, src));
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
    help(t('impliedNote'), () => impliedAnchorWords),
    // One row for the choices, one for the answer; without a price, only the way to have one (founder, decision 292).
    company().marketPrice ? el('div', { class: 'implied-row small' }, keyBtns,
      m.scenarios.length > 1 ? el('span', {}, el('label', { for: 'implied-from' }, t('othersFrom')), from) : null,
      im.key !== 'ret' ? el('span', {}, el('label', { for: 'implied-anchor' }, say(company(), 'anchorLabel')), anchor) : null) : '',
    el('div', { class: 'implied-row', id: 'implied-out' }));
}
let impliedAnchorWords = null; // what the first quarters repeat, for the "?" of the card
function renderImplied(c, m) {
  impliedAnchorWords = null;
  const im = m.implied;
  const src = m.scenarios[Math.min(im.from, m.scenarios.length - 1)];
  const running = !c.entered && isRunning(c.quarters), pace = running ? startGrowth(facts(c).pace.growth)[0] : null, first = running ? climb(salesBase(c.quarters), pace) : null;
  const trend = c.entered ? Array(4).fill({ growth: c.entered.g, margin: c.entered.m }) : running ? [0, 1, 2, 3, 4, 5, 6, 7].map((q) => { const x = c.quarters.at((q % 4) - 4); return { growth: first[q] ?? pace, margin: (flowOf(c, x) ?? x.netIncome) / x.revenue }; }) : recentTrend(c.quarters.map((x) => ({ revenue: x.revenue, netIncome: flowOf(c, x) ?? x.netIncome })));
  // The choices come with the first price, and with a second scenario.
  if (Boolean(c.marketPrice) !== Boolean($('#implied-card .tabs')) || (c.marketPrice && m.scenarios.length > 1) !== Boolean($('#implied-from'))) renderImpliedControls();
  if (!c.marketPrice) { $('#implied-out').replaceChildren(priceCall() ?? el('p', { class: 'muted small' }, t('needPrice'))); return; }
  const res = solveImplied(baseOf(c, m), eff(src), trend, im.key, c.marketPrice, im.anchor);
  const box = $('#implied-out');
  if (!res.ok) {
    box.replaceChildren(el('div', { class: 'error-box' }, el('strong', {}, t('impliedUnreachable')), el('p', {}, res.error.message)));
    return;
  }
  const fromQ = forecastQ(c, res.anchor);
  const vars = { price: money(c.marketPrice), key: t(`inputs.${im.key}.label`).toLowerCase(), level: pct(res.level, 1), from: fromQ, others: src.name };
  const avg = (k) => mean(trend.map((x) => x[k]));
  if (res.anchor > 0) impliedAnchorWords = say(c, running ? 'impliedAnchorRunning' : 'impliedAnchor', { n: res.anchor, g: pct(running ? pace : avg('growth')), m: pct(avg('margin')) });
  box.replaceChildren(
    el('strong', { class: 'implied-level num', id: 'implied-level' }, pct(res.level, 1)),
    el('span', { class: 'small', id: 'implied-text' }, im.key === 'ret' ? t('impliedResultRet', vars) : t('impliedResult', vars)),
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
/** The gap to the market price beside a value, in colour (founder, decision 273). */
const gapBeside = (g) => (g == null ? null : el('span', { class: `gap-beside num chg${Math.abs(g) < 0.005 ? '' : g > 0 ? ' up' : ' down'}` }, gapTextOf(g)));
const gapTextOf = (g) => (Math.abs(g) < 0.005 ? t('gapEqual') : g > 0 ? t('gapAbove', { pct: pct(g, 0) }) : t('gapBelow', { pct: pct(-g, 0) }));
/** What the market says of a stock: price, day's change, value of the whole company. */
function marketCol(c, shares) {
  return el('div', { class: 'res-col' },
    el('div', { class: 'label' }, t('resMarket'), c.marketPrice && !c.livePrice ? el('span', { class: 'tag' }, t('typedTag')) : null),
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
/** The growth in the scenarios and the growth the price implies, side by side in one sentence. */
function impliedWords(c, m) {
  const g = impliedGrowth(c, m.scenarios, m), own = viewOf(evenScenarios(m.scenarios, baseOf(c, m).recent)).growth;
  return g == null ? t('impliedGrowthNone', { own: signedPct(own) }) : t('impliedGrowthLine', { own: signedPct(own), implied: signedPct(g) });
}
function update() {
  const c = company(), m = model();
  const res = weightedOf(c, m);
  const card = $('#value-top');
  if (!card) return;
  const debt = $('#debt-basis'), forDebt = res.ok ? points(res.extra) : '';
  if (debt && debt.dataset.x !== forDebt) { debt.dataset.x = forDebt; debt.replaceChildren(...debtLine(c, res)); }
  const totalW = sum(m.scenarios.map((s) => s.weight));
  { const n = $('#weights-total'); if (n) n.textContent = t('weightsNote', { total: `${totalW}%` }); if (n) n.hidden = totalW === 100; }
  for (const b of document.querySelectorAll('[data-scen]')) {
    const s = m.scenarios[Number(b.dataset.scen)];
    const w = b.querySelector('.scen-w'); if (s && w) w.textContent = t('weightOf', { w: `${s.weight}%` });
  }
  syncGrid();
  for (const n of document.querySelectorAll('[data-scen-value]')) { const x = res.items?.[n.dataset.scenValue]; n.textContent = x?.ok ? money(x.perShare) : '–'; }
  noteMove(c, m, res);
  drawTop(card, c, m, res);
  renderChart();
  // The cards below the graphs wait until the mouse is released, so the graphs follow the hand.
  if (!chartHeld) { renderImplied(c, m); renderCompare(c, m); drawRarity?.(); }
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
    drawTop(card, c, m, res,
      el('div', { class: 'error-box', role: 'alert' },
        el('strong', {}, t('errorTitle')),
        s && p ? el('p', { style: 'font-weight:600' }, t('errorIn', { scenario: s.name, period: periodLabel(c, p) })) : null,
        el('p', {}, res.error.message), fix));
    $('#mini-value').replaceChildren(el('span', {}, t('yourValueShort')), el('strong', {}, t('noValue')), ...undoButtons(c, m, 'mini'));
    $('#tornado').replaceChildren();
    $('#calc-body').replaceChildren();
    return;
  }
  const priced = c.marketPrice > 0;
  $('#mini-value').replaceChildren(el('span', {}, t('yourValueShort')), el('strong', { class: 'num' }, money(res.perShare)), ...undoButtons(c, m, 'mini'),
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
const REASONS = ['growth', 'margin', 'ret', 'weights', 'mind'], ALL_REASONS = ['growth', 'margin', 'ret', 'weights', 'range', 'together', 'second', 'mind', 'cash', 'other']; // range, together: the AI analysts' (decision 248)
/** The cash is argued only by who does not take what the filings say. */
const cashChanged = (c, m) => m.cash.basis === 'own' || (m.cash.basis === 'none' && cashOf(c).n > 0);
/** What the market price says: the averages of the start that gives the price. Null without a price, or when no start meets it. */
function marketView(c) {
  const { scenarios, start } = startOf(c);
  if (!start.by) return null;
  const sum = summaryOf(evenScenarios(scenarios, startBase(c).recent), curveOf), full = scenarios.map((s) => ({ ...s, path: { ...s.path, ret: s.path.ret.map((x, q) => x + state.rf[q]) } }));
  const [less, more] = !start.loss ? [-0.02, 0.02].map((d) => returnStep(startBase(c), full, start.price, d)) : [null, null];
  return { ...sum, price: start.price, loss: start.loss, cash: start.cash, moved: start.by === 'growth' && !start.loss ? start.raised : 0, trade: less != null && more != null ? { less: sum.spread + less, more: sum.spread + more } : null };
}
/** The return each real price pays, for the stocks followed here whose price is met by a return (decision 083). */
const returnsPaid = () => state.order.map((id) => state.companies[id]).filter((c) => c.livePrice && hasCash(c) && !c.entered).flatMap((c) => {
  const { scenarios, start } = startOf(c);
  return start.by === 'return' ? [{ id: c.id, name: c.name, sales: facts(c).ttm, spread: summaryOf(scenarios, curveOf).spread }] : [];
});
function disagreeView(market, mine) {
  const list = market ? differences(market, mine) : [];
  return [el('h2', {}, t('disagreeTitle')), market ? help(t('disagreeNote', { price: money(market.price) })) : el('p', { class: 'small muted' }, t('disagreeNoPrice')),
    !market ? null : !list.length ? el('p', {}, t('disagreeNone')) : el('div', { class: 'calc-wrap' }, el('table', { class: 'calc compare' },
      el('thead', {}, el('tr', {}, el('th', {}), el('th', { class: 'num' }, t('disagreeMarket')), el('th', { class: 'num' }, t('disagreeMine')), el('th', { class: 'num' }, t('disagreeGap')))),
      el('tbody', {}, list.map((d) => el('tr', { 'data-row': d.key }, el('td', {}, t(`disagreeKeys.${d.key}`)), numCell(d.market), numCell(d.mine), el('td', { class: 'num' }, el('strong', {}, t('pointsMove', { d: `${d.change > 0 ? '+' : '−'}${(Math.abs(d.change) * 100).toFixed(1)}` })))))))) ].filter(Boolean);
}
function checksOf(c, m, missing) {
  const res = weightedOf(c, m), f = facts(c), scens = m.scenarios.filter((s) => s.weight > 0), range = res.ok ? rangeOfValues(res, m.scenarios) : null;
  // The part of the value that comes after year 30, by the weights.
  const after = res.ok ? sum(res.items.filter((x) => x.ok && !x.floored).map((x) => x.share * (x.result.terminal.pv + sum(x.result.quarters.slice(120).map((y) => y.pv))) / x.result.shares)) / res.perShare : null;
  const margins = c.quarters.length >= 8 ? c.quarters.map((_, i, all) => (i < 3 ? null : sum(all.slice(i - 3, i + 1).map((x) => x.netIncome)) / sum(all.slice(i - 3, i + 1).map((x) => x.revenue)))).filter((x) => x != null) : [];
  return checks({ value: res.ok ? res.perShare : null, price: c.marketPrice, after30: after, mine: summaryOf(evenScenarios(scens.length ? scens : m.scenarios, baseOf(c, m).recent), curveOf), own: { growth: f.pace.now, bestMargin: margins.length ? Math.max(...margins) : null }, industryGrowth: benchOf(c)?.growth ?? null, industryMargin: benchOf(c)?.margin ?? null, longRate: state.treasury.par.at(-1).rate, range: range ? [range.lo, range.hi] : null, missing, farMargins: scens.map((s) => s.path.margin.at(-1)) });
}
const checkWords = (x) => t(`check.${x.id}`, { v: x.v == null ? '' : signedPct(x.v), limit: x.limit == null ? '' : signedPct(x.limit), list: x.missing?.map((k) => t(`reasonNames.${k}`)).join(', ') ?? '' });
/** The record of an analysis (decision 230): each version, and what moved the value between them. */
function versionsCard(v) {
  const list = versionsOf(v, allValuations()), first = list[0].v, of = new Map(list.map((x) => [x.v.id, { ...x, view: askedOf(x.v) }]));
  const follows = followsFrom(list.at(-1).v);
  const row = (e) => {
    const x = of.get(e.id), moved = el('td', { class: 'num' }, e.change == null ? '–' : pctSigned(e.change, 1)), value = el('td', { class: 'num' }, e.value == null ? t('noValue') : money(e.value));
    if (e.why === 'rates' || e.why === 'figures') return el('tr', { class: 'moved', 'data-moved': e.why }, el('td', {}, t(`movedBy.${e.why}`)), el('td', {}, shortDate(e.date)), value, moved, el('td', { colspan: '3' }));
    return el('tr', { class: e.id === v.id ? 'total' : null }, el('td', {}, e.id === v.id ? t('versionN', { n: x.n }) : el('button', { class: 'link-btn', onclick: () => openValuation(x.v) }, t('versionN', { n: x.n }))), el('td', {}, shortDate(e.date)), value, moved, numCell(x.view.growth), numCell(x.view.margin), numCell(x.view.spread));
  };
  return el('div', { class: 'card', id: 'versions' }, el('h2', {}, t('versionsTitle')), help(t('versionsNote'), t(follows ? 'versionsFollow' : 'versionsFixed')),
    el('div', { class: 'calc-wrap' }, el('table', { class: 'calc compare' },
      el('thead', {}, el('tr', {}, [t('versionCol'), t('versionDay'), t('colValue'), t('versionMoved'), t('compareGrowth'), t('compareCash'), t('colReturn')].map((h, i) => el('th', { class: i > 1 ? 'num' : null }, h)))),
      el('tbody', {}, first.was && !first.root ? el('tr', {}, el('td', {}, t('versionBefore')), el('td', {}, '–'), el('td', { class: 'num' }, money(first.was)), el('td', { colspan: '4', class: 'small muted' }, t('versionNotKept'))) : null,
        trackLines(v).map(row)))));
}
/** The return the price of a stock pays beside that of the others, each a mark on one line (decisions 083, 300). Drawn once the page stands: it looks at every stock. */
let paidAt = null;
function returnCard(c) {
  const card = el('div', { class: 'card', id: 'return-card', hidden: true });
  if (c.entered || !c.livePrice) return card;
  setTimeout(() => {
    if (!card.isConnected) return;
    const key = state.order.map((id) => state.companies[id].livePrice ? state.companies[id].marketPrice : 0).join();
    if (paidAt?.key !== key) paidAt = { key, all: returnsPaid() };
    const own = paidAt.all.find((x) => x.id === c.id), b = own && returnBeside(own, paidAt.all);
    if (!b) return;
    const all = [...b.others.map((x) => x.spread), own.spread], lo = Math.min(...all), hi = Math.max(...all), at = (v) => `left:${(((v - lo) / (hi - lo || 1)) * 100).toFixed(2)}%`;
    card.replaceChildren(el('h2', {}, t('paidTitle')), help(t('paidNote', { name: c.name }), t('paidNote2')),
      el('p', {}, el('strong', {}, t('paidOwn', { v: pct(own.spread, 1) })), ' ', t('paidLine', { name: c.name, price: money(c.marketPrice), below: b.below, n: b.others.length })),
      el('div', { class: 'paid-line', role: 'img', 'aria-label': t('paidAria', { lo: pct(b.low, 1), mid: pct(b.middle, 1), hi: pct(b.high, 1), own: pct(own.spread, 1) }) },
        b.others.map((x) => el('i', { style: at(x.spread), title: `${x.name}: ${pct(x.spread, 1)}` })), el('i', { class: 'mid', style: at(b.middle) }), el('i', { class: 'own', style: at(own.spread), title: `${c.name}: ${pct(own.spread, 1)}` })),
      el('div', { class: 'paid-ends small muted num' }, el('span', {}, t('paidLow', { v: pct(b.low, 1) })), el('span', { class: 'mid', style: `left:clamp(120px, ${(((b.middle - lo) / (hi - lo || 1)) * 100).toFixed(1)}%, calc(100% - 130px))` }, t('paidMid', { v: pct(b.middle, 1) })), el('span', {}, t('paidHigh', { v: pct(b.high, 1) }))));
    card.hidden = false;
  }, 60);
  return card;
}
/** What to know before trusting the last 12 months: the profit or the cash is far from the usual. */
function oddYear(c) {
  const f = facts(c), over = cashOver(c.quarters), out = [];
  if (f.ttmMargin != null && Math.abs(f.ttmMargin - f.medianMargin) > 0.05) out.push(t('oddProfit', { now: signedPct(f.ttmMargin), usual: signedPct(f.medianMargin) }));
  if (over && f.cashMargin != null && Math.abs(f.cashMargin - over.margin) > Math.max(0.05, Math.abs(over.margin) * 0.25)) out.push(t('oddCash', { now: signedPct(f.cashMargin), usual: signedPct(over.margin) }));
  return out.map((x) => el('p', { class: 'small odd-year' }, x));
}
/** What it holds and owes, at its last balance sheet. */
function balanceRow(c) {
  const L = c.latest, xs = [['balCash', L.cash], ['balDebt', L.debt], ['balEquity', L.equity]].filter(([, v]) => v != null);
  return xs.length ? [el('h3', { style: 'margin-top:14px' }, t('balTitle', { date: shortDate(L.balanceAsOf ?? L.fiscalYearEnd) })), el('div', { class: 'key-facts', id: 'balance' }, xs.map(([k, v]) => figure(t(k), bigMoney(v))), figure(t('balShares'), inBn(L.shares)))] : [];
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
    help(t('calcIntro', { name: s.name, currency: c.currency }), it?.ok && !it.floored ? t('terminalShareNote', { pct: pct(it.result.terminalShare, 0) }) : null),
    el('div', { class: 'calc-wrap' }, el('table', { class: 'calc' },
      el('thead', {}, el('tr', {}, el('th', {}, t('period')), el('th', {}, t('calcSales')), el('th', {}, t('calcProfit')), el('th', {}, t('calcPv')))),
      el('tbody', {}, rows))),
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
        el('div', { class: 'card' }, el('h2', {}, t('variablesTitle')),
          el('dl', { class: 'vars' }, KEYS.flatMap((k) => [el('dt', {}, t(`inputs.${k}.label`)), el('dd', {}, t(`inputs.${k}.help`))]))),
        el('div', { class: 'card' }, el('h2', {}, t('reverseTitle')), el('p', { class: 'small' }, t('reverseText')))),
      el('div', {},
        el('div', { class: 'card', id: 'lesson' }),
        el('div', { class: 'card', id: 'about-middle' }, el('h2', {}, t('about.communityTitle')), el('p', {}, t('communityHow')), el('ul', {}, t('countRules').map((x) => el('li', {}, x))), el('p', {}, t('about.community'))),
        el('div', { class: 'card' }, el('h2', {}, t('referencesTitle')),
          t('references').map((r) => el('div', { class: 'ref' }, el('cite', {}, r.title), r.original ? el('div', { class: 'small' }, el('span', { class: 'ref-tongue' }, t('inFrench')), ' ', el('i', { lang: 'fr' }, r.original)) : null, el('div', { class: 'small' }, `${r.author} · ${r.date}`), el('div', { class: 'small muted' }, r.note)))),
        el('p', { class: 'small muted' }, t('notAdvice'))));
}
function renderLesson() {
  const box = $('#lesson');
  if (!box) return;
  const c = state.companies[LESSON_COMPANY];
  const steps = t('lessonSteps');
  const i = state.lesson.step;
  const st = steps[i];
  const avg = eff(startingScenarios(c)[0]);
  const base = startBase(c), one = (path) => valueWeighted(base, [{ weight: 1, path }]);
  const v0 = one(avg);
  const out = el('p', { class: 'small' });
  const big = el('div', { class: 'lesson-val num' });
  const valLabel = el('output', { class: 'slider-val num' });
  const draw = () => {
    const d = state.lesson.shift;
    const v1 = one(shiftPath(avg, st.key, d / 100));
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
  const asPublished = (follows) => keptScenarios(m, follows), last = myVersions(c.id)[0];
  const pick = audiencePicker(last && seenBy(last) !== 'me' ? last : last ? { talk: last.talk, onX: last.onX, sent: true } : null, { c, change: (to) => { const b = $('#publish-btn'); if (b) b.textContent = t(`shareDo.${to}`); } });
  const follows = () => !!$('#curve-follows')?.checked;
  const res = weightedOf(c, m);
  const valueLines = (scens) => {
    const r = valueWeighted(baseOf(c, m), scens.map((s) => ({ weight: s.weight, path: eff(s) })));
    return [
      el('div', { class: 'vrow' }, el('strong', {}, stockLink(c)), el('span', { class: 'v num' }, rangeOrNone(r, scens))),
      el('p', { class: 'small muted' }, r.ok ? `${t('weightedLabel')} ${money(r.perShare)} · ` : '', scens.map((s, i) => t('scenarioLine', { name: s.name, value: r.ok && r.items[i]?.ok ? money(r.items[i].perShare) : t('noValue'), weight: `${s.weight}%` })).join(' · '))];
  };
  const shown = el('div', { id: 'publish-value' }, valueLines(asPublished(!!m.follows)));
  // The same choice as beside the third timeline: changed here, it is changed there.
  const pickRate = () => { setFollows(m, follows()); settleMove(c, m); shown.replaceChildren(...valueLines(asPublished(follows()))); };
  const choice = (id, name, checked, title, note, onchange) => el('label', { class: 'choice' }, el('input', { type: 'radio', name, id, checked, onchange }), el('span', {}, el('strong', {}, title), el('span', { class: 'small muted' }, ` ${note}`)));
  // The reasons being written are kept in this browser too, so leaving the page loses none.
  const asked = [...REASONS.filter((k) => k !== 'weights' || m.scenarios.length > 1), ...(cashChanged(c, m) ? ['cash'] : []), ...(otherKept(m).length ? ['other'] : [])], fields = {}, begun = store.get('reasons', {})[c.id] ?? {};
  const keepReasons = () => store.set('reasons', { ...store.get('reasons', {}), [c.id]: Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.value])) });
  const field = (id, label, ph) => { fields[id] = el('textarea', { id: `why-${id}`, rows: 2, placeholder: ph, maxlength: id === 'summary' ? '500' : '1500', oninput: keepReasons }); fields[id].value = begun[id] ?? (id === 'summary' ? last?.summary : last?.why?.[id]) ?? ''; return el('div', { class: 'field' }, el('label', { for: `why-${id}` }, label), fields[id]); };
  const form = el('div', { class: 'card' },
    el('h1', {}, t('publishTitle')),
    help(t('publishIntro')),
    shown,
    pick.node,
    KEYS.map((k) => field(k, t('whyLabel', { label: t(`inputs.${k}.label`).toLowerCase() }), t('whyPlaceholder'))),
    field('weights', t('whyWeights'), t('whyPlaceholder')),
    asked.includes('cash') ? field('cash', t(m.cash.n ? 'whyCash' : 'whyNoCash'), t('whyPlaceholder')) : null,
    asked.includes('other') ? field('other', t('whyOther', { list: otherKept(m).map(otherName).join(', ') }), t('whyOtherPlaceholder')) : null,
    field('mind', t('whyMind'), t('whyMindPlaceholder')),
    field('summary', t('summaryLabel'), t('summaryPlaceholder')),
    el('div', { class: 'field', role: 'radiogroup', 'aria-label': t('curveChoice'), id: 'curve-choice' },
      el('div', { class: 'choice-head' }, t('curveChoice')),
      over.length ? [
        choice('curve-fixed', 'curve', !m.follows, t('curveFixedTitle'), t('curveFixedNote', { date: shortDate(heldOn) }), pickRate),
        choice('curve-follows', 'curve', !!m.follows, t('curveFollowsTitle'), t('curveFollowsNote'), pickRate),
        over.length < m.scenarios.length ? el('p', { class: 'small muted' }, t('curveSomeAbs')) : null,
      ] : el('p', { class: 'small muted' }, t('curveAbs'))),
    el('button', {
      class: 'btn block', id: 'publish-btn', disabled: !res.ok,
      onclick: async (e) => {
        const btn = e.currentTarget;
        // Everyone needs at least the idea in a few words; otherwise nothing is asked.
        const a = pick.asked();
        if (!a) return;
        if (a.to === 'all' && !fields.summary.value.trim()) { toast(t('summaryFirst')); fields.summary.focus(); return; }
        const why = Object.fromEntries(asked.map((k) => [k, fields[k].value.trim()]));
        const kept = keptOf(c, m, { scenarios: asPublished(follows()), why, summary: fields.summary.value.trim(), talk: a.to === 'all' ? a.talk : undefined });
        if (a.onX) kept.onX = true;
        let done = null;
        if (a.to !== 'me' && signedIn()) { btn.disabled = true; done = await sendWork(kept, audienceFor(a)); btn.disabled = false; if (!done) return; } // why it failed has been said; the form stays
        else putKept(kept);
        noteStart(c.id); addStock(c.id);
        if (!done) toast(t('savedPrivate'));
        dropDraft(c.id);
        store.set('reasons', { ...store.get('reasons', {}), [c.id]: undefined });
        if (done) { afterShare(done, a); return; }
        go('analysis', { id: kept.id });
        if (a.to !== 'me') { store.set('publishAfter', { id: kept.id, a }); askSignIn('signInToPublish'); }
      },
    }, t(`shareDo.${pick.to()}`)));
  const mine = el('div', {}, el('div', { class: 'card', id: 'disagree' }), el('div', { class: 'card', id: 'checks' }), el('div', { class: 'card' }, el('h2', {}, t('myValuations')),
    state.published.length ? state.published.filter((v) => state.companies[v.company]).map((v) => valuationCard(v, { compact: true })) : el('p', { class: 'muted small' }, t('noValuations'))));
  $('#screen-publish').replaceChildren(el('div', { class: 'two-col' }, form, mine));
  // Beside the form: where this differs from what the market price says, and the checks, again at each change.
  const look = () => {
    const list = checksOf(c, m, asked.filter((k) => !fields[k].value.trim()));
    $('#disagree').replaceChildren(...disagreeView(marketView(c), summaryOf(evenScenarios(m.scenarios, baseOf(c, m).recent), curveOf)));
    $('#checks').replaceChildren(el('h2', {}, t('checksTitle')), help(t('checksNote')), ...(list.length ? list.map((x) => el('div', { class: `check${x.stop ? ' stop' : ''}`, 'data-check': x.id }, el('span', { 'aria-hidden': 'true' }, x.stop ? '✕' : '!'), el('div', {}, checkWords(x)))) : [el('p', {}, t('checksFine'))]));
    $('#publish-btn').disabled = !res.ok || list.some((x) => x.stop);
  };
  for (const k of asked) fields[k].addEventListener('input', look);
  look();
}

// ---------- Feed and analysts ----------
/** Everyone with a page: the analysts, and the readers who write in the chats. */
const people = () => [...state.social.analysts, ...(state.social.readers ?? [])];
const analyst = (id) => (id === 'me' ? { id: 'me', name: state.x ? `@${state.x.handle}` : t('you'), initials: state.x ? state.x.handle.slice(0, 2).toUpperCase() : 'ME', colour: '#A8792B' } : people().find((x) => x.id === id));
const allValuations = () => [...state.published, ...state.social.valuations, ...givenWorks()].filter((v) => state.companies[v.company]).sort((x, y) => y.date.localeCompare(x.date));
const scenariosOf = (v) => v.scenarios.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, rf: s.rf, rfDate: s.rf ? s.rfDate ?? v.date : undefined, path: s.path ?? specPath(s) }));
// An analysis does not change, and the government rates are read once a visit: its value is worked out once, until its company has new figures (decision 151).
const worked = new WeakMap();
function valuationOf(v) {
  const c = state.companies[v.company], had = worked.get(v);
  if (had?.c === c) return had.r;
  const r = valueWeighted(baseOf(c, v), scenariosOf(v).map((s) => ({ weight: s.weight, path: eff(s) })));
  worked.set(v, { c, r });
  return r;
}

// ---------- How a value moved: its analyst, the government rates, the company's figures (decision 230) ----------
/** The rates of each quarter on each day kept. Worked out when first asked for. */
const rateDays = () => { for (const d of state.rateDays) d.rf ??= toHorizon(quarterRates(d.par)); return state.rateDays; };
/** From which day the value of an analysis follows the government rates, or null: it keeps those of its day. */
const followsFrom = (v) => (analyst(v.analyst)?.ai ? (v.left ? null : [AI_FOLLOWS, v.date].sort().at(-1)) : v.scenarios.some((s) => s.retMode === 'spread' && !s.rf) ? v.date : null);
/** What an analysis is worth under the curve of a given day, with its company's figures of now. */
function worthUnder(v, rf) {
  const held = analyst(v.analyst)?.ai ? null : (s) => s.rf, r = valueWeighted(baseOf(state.companies[v.company], v), scenariosOf(v).map((s) => ({ weight: s.weight, path: s.retMode === 'spread' ? { ...s.path, ret: s.path.ret.map((x, q) => x + (held?.(s) ? curveOf(s) : rf)[q]) } : s.path })));
  return r.ok ? r.perShare : null;
}
/** The record of an analysis, all its versions together: when its value moved, and why. */
function trackLines(v) {
  const list = versionsOf(v, allValuations()).map((x) => x.v), last = list.at(-1), r = valuationOf(last);
  return trackOf({ versions: list.map((x) => ({ id: x.id, date: x.date, value: x.value ?? lineOf(x).value, rfDate: x.rfDate ?? null, follows: followsFrom(x), v: x })), days: rateDays(), today: today(), now: r.ok ? r.perShare : null, worth: (x, rf) => (rf ? worthUnder(x.v, rf) : null) });
}
/** Under a value: what it was when written, when it is no longer the same; and what moved it. */
function writtenWords(v) {
  const then = v.value, r = valuationOf(v);
  if (!(then > 0) || !r.ok || v.shared === false || Math.abs(r.perShare / then - 1) < 0.001) return null;
  const from = v.rfDate ?? curveOn(state.rateDays, v.date)?.date, was = followsFrom(v) && from !== state.treasury.date ? rateDays().find((d) => d.date === from) : null, base = was && worthUnder(v, was.rf);
  const rates = base > 0 ? (then * r.perShare) / base : then, byRates = Math.abs(rates / then - 1) >= 0.001, byFigures = Math.abs(r.perShare / rates - 1) >= 0.001;
  return el('div', { class: 'res-sub num', 'data-written': v.id }, t('writtenValue', { value: money(then), date: shortDate(v.date) }), ' ',
    byRates && byFigures ? t('movedBoth', { rates: signedMoney(rates - then), figures: signedMoney(r.perShare - rates) }) : t(byRates ? 'movedRates' : 'movedFigures', { d: signedMoney(r.perShare - then) }));
}

// ---------- Profile pictures (decision 096) ----------
/** The analysts with a drawn picture: an emblem of what each looks for, never a face, since none of them is a real person. */
const DRAWN = new Set(['nova', 'atlas', 'vesper', 'meridian', 'tangent', 'aurora', 'boreas', 'comet', 'anvil', 'lantern', 'rampart', 'prism', 'quarry', 'harbour', 'pendulum']);
/** Which picture the person uses: the one they chose while it exists, else that of their X profile, else none. */
function myPictureUse() {
  const { use, own } = state.picture;
  if (use === 'none' || (use === 'own' && own)) return use;
  return state.x?.picture ? 'x' : 'none';
}
const pictureFor = (p) => (p.id === 'me' ? { x: state.x?.picture, own: state.picture.own, none: null }[myPictureUse()] : p.face ? p.face : DRAWN.has(p.id) ? `pictures/${p.id}.svg` : p.picture ?? null);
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
  return el('div', { class: 'card', id: 'picture-card' }, el('h2', {}, t('pictureTitle')), state.x && !state.x.picture ? null : help(t(state.x ? 'pictureTextX' : 'pictureTextOut')),
    el('div', { class: 'picture-row' }, avatar(analyst('me')), el('div', {},
      el('div', { class: 'options', role: 'group', 'aria-label': t('pictureTitle') },
        pick('x', use === 'x', t('pictureX'), fromX),
        pick('own', use === 'own', t('pictureOwn'), () => (own && use !== 'own' ? setPicture({ use: 'own' }) : file.click())),
        pick('none', use === 'none', t('pictureNone'), () => setPicture({ use: 'none' }))),
      state.x && !state.x.picture ? el('p', { class: 'small muted' }, t('pictureXAgain')) : null,
      own ? el('div', { class: 'row small' }, el('button', { class: 'link-btn', id: 'picture-change', onclick: () => file.click() }, t('pictureChange')), el('button', { class: 'link-btn', id: 'picture-remove', onclick: async () => { if (await ask({ title: t('pictureRemoveAsk'), text: t('pictureRemoveText'), yes: t('pictureRemove') })) setPicture({ use: undefined, own: undefined }); } }, t('pictureRemove'))) : null, file)));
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
  return el('div', { class: 'card', id: 'try-x' }, el('h2', {}, t('tryXTitle')), help(t('tryXText')), el('div', { class: 'row' }, el('div', { style: 'flex:1' }, box), el('button', { class: 'btn small', onclick: ask }, t('tryXAsk'))), said);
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
/** What the value of a stock is called: a middle needs three analysts (decision 190). */
const valueName = (n) => t(n === 0 ? 'analystsValue' : n === 1 ? 'value1' : n === 2 ? 'value2' : 'communityValue');
/** Under a value in a list: how many analysts, and whether they all date from before the last results. */
const whoUnder = (k) => el('div', { class: 'small muted' }, nAnalysts(k.n), k.old ? [el('br'), t('oldTag')] : null);
/** The mark of an analysis that does not count, with the reason. Only the latest version of one that others can read has it. */
const outTag = (v) => { const no = v.shared === false ? null : whyOut(v); return no ? el('span', { class: 'tag', title: outWords(v, no), 'data-out': no }, t(no === 'old' ? 'oldTag' : 'outTag')) : null; };
const outWords = (v, no) => t(`outWhy.${no}`, { date: shortDate(resultsAfter({ date: v.date, end: v.base?.end }, resultDays(state.companies[v.company]))) });
/**
 * The analysts' middle value of a stock (decisions 033 and 077): each analyst's latest valuation, each counting once
 * (decision 078), when it counts (decision 190); the main analyst is the best and most rated. Your own valuations stay out of it.
 * `old`: none is recent, so it is made of those from before the last results. `out`: how many do not count.
 */
const resultDays = (c) => [...(state.covered?.[c.id]?.released ?? []), ...datesOf(c.ticker).filter((d) => d.date < today() || d.actual != null).map((d) => d.date)];
/** Why an analysis does not count in the middle value on a day, or null. */
const whyOut = (v, on = today()) => { const c = state.companies[v.company]; return notCounted(v, { days: resultDays(c).filter((d) => d <= on), today: on, retired: analyst(v.analyst)?.state === 'retired', farMargins: scenariosOf(v).map((s) => s.path.margin.at(-1)) }); };
/** `by`: only the analyses of one analyst or one swarm (whoOf); without it, those of everyone. */
function consensus(id, by = null) {
  const all = latestOfEach(state.social.valuations, id).filter((v) => !by || by.has(v.analyst)).map((v) => ({ v, r: valuationOf(v), no: whyOut(v) })).filter((x) => x.r.ok), { xs, old } = countedOf(all), out = all.length - xs.length;
  const avg = analystsMiddle(xs.map((x) => ({ id: x.v.analyst, swarm: voiceOf(x.v), value: x.r.perShare, ratings: votesOn(x.v) })));
  if (!avg) return { n: xs.length, xs, old, out };
  return { n: xs.length, xs, old, out, value: avg.value, main: analyst(avg.main), date: xs.map((x) => x.v.date).sort().at(-1), lo: Math.min(...xs.map((x) => x.r.perShare)), hi: Math.max(...xs.map((x) => x.r.perShare)) }; // from one analyst's value to another's, not their scenarios (decision 180)
}
function valuationCard(v, { compact = false, stockFirst = false } = {}) {
  const p = analyst(v.analyst);
  const c = state.companies[v.company];
  const r = valuationOf(v);
  const g = r.ok && c.marketPrice ? gap(r.perShare, c.marketPrice) : null;
  return el('div', { class: compact ? 'hyp' : 'card' },
    compact || stockFirst ? null : el('div', { class: 'person' }, faceLink(p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, analystLink(p)), el('div', { class: 'small muted' }, t('updated', { date: shortDate(v.date) }))), followBtn(p.id)),
    el('div', { class: 'vrow' }, el('strong', {}, stockFirst ? el('button', { class: 'link-btn stock-name', onclick: () => openCompany(c.id) }, c.name) : stockLink(c), el('span', { class: 'muted small' }, ` ${c.ticker}`), v.given ? el('span', { class: 'tag' }, t('givenTag')) : p.id === 'me' ? seenTag(v) : null),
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
 * sort upwards; `wide` ones are left out on a phone. `most`: how many lines show, in the order chosen. `first` rows stay on top, outside the order.
 * `numbered`: a first column with the place of each row in the order chosen.
 */
function sortTable(id, cols, rows, { sort, open, first = [], most = Infinity, numbered = false }) {
  if (!cols.some((x) => x.key === sorts[id]?.key)) sorts[id] = { ...sort }; // a column may have gone since
  const now = sorts[id], col = cols.find((x) => x.key === now.key);
  const order = (a, b) => { const x = col.by(a), y = col.by(b); return x == null || y == null ? (x == null) - (y == null) : (typeof x === 'string' ? x.localeCompare(y) : x - y) * now.dir; };
  const again = (x) => { sorts[id] = { key: x.key, dir: now.key === x.key ? -now.dir : x.text ? 1 : -1 }; const next = sortTable(id, cols, rows, { sort, open, first, most, numbered }); node.replaceWith(next); next.querySelector(`[data-sort="${x.key}"]`).focus(); };
  const line = (r, own, i) => el('tr', { class: own ? 'go own' : 'go', 'data-row': r.id ?? null, tabindex: '0', onclick: () => open(r), onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(r); } }, numbered ? el('td', { class: 'place' }, i == null ? '' : (i + 1).toLocaleString('en-GB')) : null, cols.map((x) => el('td', { class: [x.wide && 'wide', x.left && 'left', x.roomy && 'roomy', x.fold && 'fold'].filter(Boolean).join(' ') || null }, x.cell(r))));
  const node = el('div', { class: 'calc-wrap' }, el('table', { class: `rank num sortable${numbered ? ' numbered' : ''}`, id },
    el('thead', {}, el('tr', {}, numbered ? el('th', { class: 'place', 'aria-label': t('placeColumn'), title: t('placeColumn') }, '#') : null, cols.map((x) => el('th', { class: [x.wide && 'wide', x.left && 'left', x.roomy && 'roomy', x.fold && 'fold'].filter(Boolean).join(' ') || null, 'aria-sort': x.key === now.key ? (now.dir > 0 ? 'ascending' : 'descending') : 'none' },
      el('button', { class: 'sort', 'data-sort': x.key, onclick: () => again(x) }, x.label, el('span', { 'aria-hidden': 'true' }, x.key === now.key ? (now.dir > 0 ? ' ↑' : ' ↓') : '')))))),
    el('tbody', {}, first.map((r) => line(r, true)), [...rows].sort(order).slice(0, most).map((r, i) => line(r, false, i)))));
  return node;
}

// ---------- What the pages share ----------
/** The picture of a person, leading to their page. Beside a name that leads there too, the keyboard passes over it. */
const faceLink = (p, alone = false) => el('button', { class: 'face-link', tabindex: alone ? null : '-1', title: t('seeProfile', { name: p.name }), 'aria-label': t('seeProfile', { name: p.name }), onclick: (e) => { e.stopPropagation(); go('analyst', { id: p.id }); } }, avatar(p));
const analystLink = (p) => (el('button', { class: 'link-btn plain', onclick: (e) => { e.stopPropagation(); go('analyst', { id: p.id }); } }, p.name));
const aiTag = (p) => (p.ai ? el('span', { class: 'tag' }, t('aiTag')) : null);
/** An analyst at rest or in trial says so. */
const stateTag = (p) => (p.ai && p.state && p.state !== 'active' ? el('span', { class: 'tag state', 'data-state': p.state }, t(`manage.tag.${p.state}`)) : null);
/** A swarm as readers see it, with what its owner changed (decision 252). */
const swarmNow = (s) => dressedSwarm(s, s.guest ? { bio: '', about: [] } : t(`swarmPages.${s.id}`), state.swarms?.[s.id]);
const swarmFor = (p) => { const s = swarmOf(p); return s && swarmNow(s); };
const swarmLink = (s, words = s.name) => el('button', { class: 'link-btn plain', title: t('seeSwarm', { name: s.name }), onclick: (e) => { e.stopPropagation(); go('swarm', { id: s.id }); } }, words);
/** Under an AI analyst's name: the swarm it is part of, leading to its page. */
const swarmLine = (p) => { const s = swarmFor(p); return s && el('div', { class: 'small muted' }, swarmLink(s, t('swarmName', { name: s.name }))); };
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
  const words = t(from.model ? 'modelFrom' : from.own ? 'ownFrom' : from.stock ? 'importedFrom' : 'startedFrom', { name: from.name, date: shortDate(from.date), stock: from.stock }), v = analysisOf(from.id);
  return v ? el('button', { class: 'link-btn', onclick: () => openValuation(v) }, words) : words;
}
/** A published analysis as a model the graphs and the comparison can read. */
const modelOf = (w) => { const v = yearly(w); return Object.assign(newModel(state.companies[v.company], { lengths: v.lengths ?? (v.plan || v.scenarios[0]?.path ? undefined : SPEC_LENGTHS), plan: v.plan, shares: v.shares, cash: v.cash, other: v.other, follows: v.analyst === 'me' && !!followsFrom(v), scenarios: scenariosOf(v).map((s) => ({ ...s, path: clonePath(s.path) })) }), { date: v.date, base: v.base }); };
/** One line of a table for an analysis: its value, the price against it, and what it assumes over the first 10 years. */
function lineOf(v) {
  const c = state.companies[v.company], r = valuationOf(v), value = r.ok ? r.perShare : null;
  return { v, c, p: analyst(v.analyst), value, range: r.ok ? rangeOfValues(r, v.scenarios) : null, gap: value != null && c.marketPrice ? marketGap(c.marketPrice, value) : null, view: askedOf(v) };
}
const viewCols = () => [
  { key: 'value', label: t('colValue'), by: (x) => x.value, cell: (x) => (x.value == null ? t('noValue') : [el('strong', {}, money(x.value)), x.range && !x.range.single ? el('div', { class: 'small muted' }, rangeText(x.range)) : null]) },
  { key: 'gap', label: t('rankGap'), by: (x) => x.gap, cell: (x) => (x.c.marketPrice ? gapMeter(x.gap, x.c, x.value) : noPrice()) },
  { key: 'growth', label: t('colGrowth'), wide: true, fold: true, by: (x) => x.view.growth, cell: (x) => signedPct(x.view.growth) },
  { key: 'margin', label: t('compareCash'), wide: true, fold: true, by: (x) => x.view.margin, cell: (x) => signedPct(x.view.margin) },
  { key: 'spread', label: t('colReturn'), wide: true, fold: true, by: (x) => x.view.spread, cell: (x) => signedPct(x.view.spread) },
  { key: 'date', label: t('colUpdated'), wide: true, by: (x) => x.v.date, cell: (x) => shortDate(x.v.date) },
];
/** The graphs of an analysis, to read: the same as where one works, without the controls. */
function stillGraphs(c, m, { title, mine, implies = true, notes = [] }) {
  const chart = el('div', { class: 'chart' }), bar = el('div', { class: 'period-bar' }), strips = el('div', { class: 'strips still' }), figures = el('div', { class: 'calc-wrap' });
  // The first lines are always there; the rest on demand.
  const FIRST = 5, more = m.periods.length > FIRST ? el('button', { class: 'btn small ghost more', 'aria-expanded': 'false', onclick: () => { all = !all; more.textContent = t(all ? 'showLess' : 'showMore'); more.setAttribute('aria-expanded', String(all)); draw(); } }, t('showMore')) : null;
  let all = false;
  const draw = () => {
    const s = m.scenarios[m.active], total = eff(s);
    drawMoney(chart, c, m);
    drawStrips(strips, c, m, s, { bar, still: true, mine, implies });
    // In dollars too: a quarter's amount, a year's total, and over several years the average of a year; the cash also at today's worth.
    const worth = discounts(s, sinceQuarter(c, m)), flows = forecastQuarters(c, s, horizonOf(m.periods)).map((d) => ({ ...d, today: d.profit * worth[d.q] }));
    const amount = (p, k) => { const xs = flows.slice(p.start, p.start + p.length).map((d) => d[k]); return sum(xs) / Math.max(1, xs.length / 4); };
    figures.replaceChildren(el('table', { class: 'calc' },
      el('thead', {}, el('tr', {}, el('th', {}, t('period')), el('th', { class: 'num' }, t('chartSales')), el('th', { class: 'num' }, t('inputs.growth.label')), el('th', { class: 'num' }, t('finCash')), el('th', { class: 'num' }, t('inputs.margin.label')), el('th', { class: 'num' }, t('inputs.ret.label')), el('th', { class: 'num' }, t('cashToday')))),
      el('tbody', {}, (all ? m.periods : m.periods.slice(0, FIRST)).map((p) => el('tr', {}, el('td', {}, periodName(c, m, p)), ['sales', 'growth', 'profit', 'margin', 'ret', 'today'].map((k) => (KEYS.includes(k) ? numCell(mean(total[k].slice(p.start, p.start + p.length))) : el('td', { class: 'num' }, bigMoney(amount(p, k))))))))));
  };
  const node = el('section', { class: 'card group' },
    el('div', { class: 'card-head' }, el('h2', {}, title),
      m.scenarios.length > 1 ? el('label', { class: 'small' }, t('showScenario'), ' ', el('select', { onchange: (e) => { m.active = Number(e.target.value); draw(); } }, m.scenarios.map((s, i) => el('option', { value: i, selected: i === m.active }, `${s.name} (${s.weight}%)`)))) : null),
    help(...notes, growthNote(c)),
    resultPanel(chart), timelinesPanel(draw, el('div', { class: 'play-scroll' }, bar, strips)),
    el('section', { class: 'by-period' }, subHead(el('h3', {}, t('figuresByPeriod')), () => t('figuresNote')), figures, more));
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
/** How large a company is: its market value, or, without a price, the value held by the public that it tells the SEC once a year (decision 122). */
const bigOf = (c) => capOf(c) ?? state.covered?.[c.id]?.float ?? null;
const sizeOfStock = (c) => sizeOf(bigOf(c));
const sectorOfStock = (c) => sectorOf(codeOf(c), Number(c.cik));
const sectorName = (k) => (k ? t(`sectors.${k}`) : null);
const sizeName = (k) => (k ? t(`sizes.${k}`) : null);
/** The narrowest industry the SEC has a name for: "Electronic computers", where the wide one says "Industrial machinery". */
const narrowest = (levels) => { const l = levels?.findLast((x) => x.name); return l ? tidyIndustry(l.name) : null; };
/** The cells and columns the list of stocks on Home and the page "All stocks" share. x: { c, big, cap, size, sector, industry }. */
const sizeCol = () => ({ key: 'size', label: t('colSize'), wide: true, left: true, by: (x) => x.big, cell: (x) => (x.size ? [el('div', { class: 'size' }, sizeName(x.size)), el('div', { class: 'size small muted', title: x.cap == null ? t('sizeFromFloat') : null }, bigMoney(x.big))] : '') });
const sectorCol = () => ({ key: 'sector', label: t('colSector'), text: true, wide: true, left: true, by: (x) => sectorName(x.sector), cell: (x) => (x.sector ? [sectorName(x.sector), el('div', { class: 'small muted' }, x.industry ?? '')] : '') });
const pickOf = (label, all, words, keys, now, set) => el('select', { 'aria-label': label, onchange: (e) => set(e.target.value) }, el('option', { value: '' }, all), keys.map((k) => el('option', { value: k, selected: k === now }, words(k))));
const sizePick = (now, set) => pickOf(t('colSize'), t('allSizes'), (k) => t(`sizesLong.${k}`), SIZES.map((x) => x.key), now, set);
const sectorPick = (now, set) => pickOf(t('colSector'), t('allSectors'), sectorName, SECTORS, now, set);
/** The analysts with an analysis, by name, and the swarms they are in; PEOPLE stands for those in none (founder, decision 288). */
const PEOPLE = 'people';
const groupOf = (p) => swarmOf(p)?.id ?? PEOPLE;
const analystsHere = () => [...new Set(state.social.valuations.filter((v) => state.companies[v.company]).map((v) => v.analyst))].map(analyst).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
const groupName = (id) => (id === PEOPLE ? t('noSwarm') : swarmNow(swarmAt(id)).name);
/** Whose analyses a list is about: { ids, name }, or null for everyone. A choice that is no longer there counts as none. */
function whoOf(f) {
  if (!f.swarm && !f.analyst) return null;
  const ps = analystsHere().filter((p) => (!f.swarm || groupOf(p) === f.swarm) && (!f.analyst || p.id === f.analyst));
  return ps.length ? { ids: new Set(ps.map((p) => p.id)), name: f.analyst ? ps[0].name : groupName(f.swarm), one: Boolean(f.analyst) } : null;
}
/** The two lists to choose a swarm and an analyst; a swarm leaves only its own analysts to choose from. */
function whoPicks(f, set) {
  const ps = analystsHere(), groups = [...new Set(ps.map(groupOf))].sort((a, b) => (a === PEOPLE) - (b === PEOPLE) || groupName(a).localeCompare(groupName(b))), inIt = ps.filter((p) => !f.swarm || groupOf(p) === f.swarm);
  return [pickOf(t('colSwarm'), t('allSwarms'), groupName, groups, f.swarm, (v) => set({ swarm: v, analyst: v && f.analyst && groupOf(analyst(f.analyst)) !== v ? '' : f.analyst })),
    pickOf(t('colAnalyst'), t('allAnalysts'), (id) => analyst(id).name, inIt.map((p) => p.id), f.analyst, (v) => set({ analyst: v }))];
}
const valueHead = (who) => (who ? t('valueBy', { name: who.name }) : t('analystsValue'));
/** What the lists say of a stock whose figures are here. */
function stockRow(id, who = null) {
  const c = state.companies[id], k = consensus(id, who?.ids), top = [...k.xs].sort((a, b) => analystWeight(votesOn(b.v)) - analystWeight(votesOn(a.v)));
  return { id, c, k, top, name: c.name, ticker: c.ticker, last: reviewChange(k), cap: capOf(c), big: bigOf(c), size: sizeOfStock(c), sector: sectorOfStock(c), code: fourDigits(codeOf(c)), industry: narrowest(levelsOf(c)), sales: c.blank ? 0 : yearSales(c), covered: k.n > 0, gap: k.value != null && c.marketPrice ? marketGap(c.marketPrice, k.value) : null };
}
const stocksFilter = { q: '', size: '', sector: '', swarm: '', analyst: '', code: '', covered: true, most: 50 };
/** The page of all stocks, with only what is asked for chosen. */
const listStocks = (change = {}) => { Object.assign(stocksFilter, { q: '', size: '', sector: '', swarm: '', analyst: '', code: '', covered: true, most: 50 }, change); go('stocks'); };
/** Every stock the analysts cover, the largest company first; the same for every visitor (decision 055). The first ten: the others are on their own page (decision 122). */
function stocksCard() {
  const f = state.stocksFilter ??= { size: '', sector: '', swarm: '', analyst: '' }, redraw = () => { const left = card.querySelector('.filters').scrollLeft, next = stocksCard(); card.replaceWith(next); next.querySelector('.filters').scrollLeft = left; }, who = whoOf(f);
  const all = state.order.map((id) => stockRow(id, who)).filter((x) => x.covered).sort((a, b) => (b.big ?? -1) - (a.big ?? -1) || b.sales - a.sales);
  const some = all.some((x) => x.c.marketPrice), rows = findStocks(all, f);
  const to = (v) => (e) => { e.stopPropagation(); openValuation(v); };
  const face = (y) => { const p = analyst(y.v.analyst); return el('button', { class: 'face', style: `background:${p.colour}`, title: `${p.name}: ${money(y.r.perShare)}`, 'aria-label': `${p.name}: ${money(y.r.perShare)}`, onclick: to(y.v) }, p.initials, pictureImg(p)); };
  const seeAll = (id) => el('button', { class: 'btn small ghost', id, onclick: () => listStocks({ ...f }) }, t('seeAllStocks'));
  const card = el('div', { class: 'card', id: 'all-stocks' },
    el('div', { class: 'card-head' }, el('h2', {}, t('stocksTitle'), ' ', el('span', { class: 'small muted num title-count' }, `(${rows.length.toLocaleString('en-GB')})`)),
      el('div', { class: 'filters' }, sizePick(f.size, (v) => { f.size = v; redraw(); }), sectorPick(f.sector, (v) => { f.sector = v; redraw(); }), whoPicks(f, (x) => { Object.assign(f, x); redraw(); }), seeAll('see-all-top'))),
    help(t(some ? 'stocksNote' : 'stocksNoteNoPrice')), priceCall(),
    rows.length ? sortTable('stocks-table', [
      { key: 'name', label: t('rankStock'), text: true, left: true, by: (x) => x.name, cell: (x) => [el('strong', {}, x.name), el('div', { class: 'small muted' }, x.ticker), x.size ? el('div', { class: 'small muted narrow' }, sizeName(x.size)) : null] },
      sizeCol(), sectorCol(),
      { key: 'price', label: t('colPrice'), by: (x) => x.c.marketPrice, cell: (x) => (x.c.marketPrice ? [money(x.c.marketPrice), el('div', { class: 'small' }, changeTag(x.c))] : noPrice()) },
      { key: 'value', label: valueHead(who), wide: some, by: (x) => x.k.value, cell: (x) => (x.k.value == null ? '–' : [el('strong', {}, money(x.k.value)), who?.one ? null : whoUnder(x.k)]) },
      { key: 'gap', label: t('rankGap'), by: (x) => x.gap, cell: (x) => (!x.c.marketPrice ? noPrice() : [gapMeter(x.gap, x.c, x.k.value), el('div', { class: 'small muted' }, gapMoveWords(gapMove(x.c, x.k.value)))]) },
      { key: 'top', label: t('colTop'), text: true, left: true, wide: !some, by: (x) => analystWeight(votesOn(x.top[0].v)), cell: (x) => el('div', { class: 'faces' }, x.top.slice(0, votesOn(x.top[0].v).count ? 3 : 5).map(face), !votesOn(x.top[0].v).count ? null : el('span', { class: 'wide' }, el('button', { class: 'link-btn plain', onclick: to(x.top[0].v) }, analyst(x.top[0].v.analyst).name), el('div', { class: 'small muted' }, `★ ${votesOn(x.top[0].v).average.toFixed(1)}`))) },
      { key: 'last', label: t('lastReview'), wide: true, left: true, roomy: true, by: (x) => x.last?.date, cell: (x) => (x.last ? [`${x.last.who.name}, ${dayMonth(x.last.date)}`, el('div', { class: 'small muted' }, x.last.change == null ? t('firstReview') : t('movedAverage', { d: pctSigned(x.last.change, 1) }))] : '–') },
    ], rows, { sort: { key: 'size', dir: -1 }, open: (x) => openCompany(x.id), most: 10, numbered: true }) : el('p', { class: 'muted' }, t('stocksNoneHere')),
    el('div', { class: 'see-all' }, seeAll('see-all')));
  return card;
}

// ---------- All stocks (decision 122) ----------
// Every company listed with the SEC, to be searched by name, size and sector. The list is a file of its own, read when the page first opens.
let directory = null, drawStocks = null;
const readDirectory = () => (directory ??= fetch('data/directory.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch(() => { directory = null; return null; }));
function renderStocks() {
  const f = stocksFilter, list = el('div', { id: 'stocks-list' }, el('p', { class: 'muted' }, t('stocksLoading')));
  const set = (change) => { Object.assign(f, change, { most: 50 }); drawStocks?.(); };
  let timer, rows = null;
  const picks = el('span', { class: 'who-picks' }), drawPicks = () => picks.replaceChildren(...whoPicks(f, (x) => { set(x); drawPicks(); }));
  drawPicks();
  const q = el('input', { type: 'search', id: 'stocks-search', value: f.q, placeholder: t('stocksSearch'), 'aria-label': t('stocksSearch'), autocomplete: 'off', oninput: (e) => { clearTimeout(timer); timer = setTimeout(() => set({ q: e.target.value }), 150); } });
  $('#screen-stocks').replaceChildren(el('div', { class: 'card', id: 'stocks-page' }, el('h1', {}, t('allStocksTitle')),
    help(t('expectedNote')),
    f.code ? el('p', { class: 'small', id: 'only-industry' }, t('onlyIndustry', { name: codeName(f.code) }), ' ', el('button', { class: 'link-btn', onclick: (e) => { e.currentTarget.parentNode.remove(); set({ code: '' }); } }, t('allIndustries'))) : '',
    el('div', { class: 'filters stocks-filters' }, q, sizePick(f.size, (v) => set({ size: v })), sectorPick(f.sector, (v) => set({ sector: v })), picks,
      el('label', { class: 'small only-covered' }, el('input', { type: 'checkbox', id: 'only-covered', checked: f.covered, onchange: (e) => set({ covered: e.target.checked }) }), t('onlyCovered'))),
    list));
  const mine = drawStocks = () => {
    if (!rows || !list.isConnected) return;
    // Those whose figures are here are read again each time: their prices move.
    const here = new Map(state.order.map((id) => [Number(state.companies[id].cik), id])), who = whoOf(f);
    const all = rows.map((x) => (here.has(x.cik) ? stockRow(here.get(x.cik), who) : x)).sort((a, b) => (b.big ?? -1) - (a.big ?? -1) || b.sales - a.sales);
    // The list opens on the stocks with an analysis, where nothing is missing; a search looks in all of them (decision 173).
    const box = $('.only-covered'); if (box) box.style.display = f.q.trim() || who ? 'none' : '';
    const only = Boolean(who) || (f.covered && !f.q.trim()), found = findStocks(all, { ...f, covered: only }), others = only && !who ? findStocks(all, { ...f, covered: false }).length - found.length : 0, more = found.length - f.most, sized = all.filter((x) => x.size).length;
    list.replaceChildren(
      el('p', { class: 'small muted', role: 'status' }, t(found.length === 1 ? 'stocksFound1' : 'stocksFound', { n: found.length.toLocaleString('en-GB') }), !only && f.size && sized < all.length ? ` ${t('sizesKnown', { n: sized.toLocaleString('en-GB'), all: all.length.toLocaleString('en-GB') })}` : '', !only && f.sector ? ` ${t('sectorsKnown', { n: all.filter((x) => x.sector).length.toLocaleString('en-GB') })}` : ''),
      found.length ? sortTable('directory-table', [
        { key: 'name', label: t('rankStock'), text: true, left: true, by: (x) => x.name, cell: (x) => [el('strong', {}, x.name), el('div', { class: 'small muted' }, x.ticker), x.size ? el('div', { class: 'small muted narrow' }, sizeName(x.size)) : null] },
        sizeCol(), sectorCol(),
        ...(only ? [] : [{ key: 'sales', label: t('colSales'), wide: true, roomy: true, fold: true, by: (x) => x.sales || null, cell: (x) => (x.sales ? bigMoney(x.sales) : '') }]),
        { key: 'price', label: t('colPrice'), by: (x) => x.c?.marketPrice, cell: (x) => (x.c?.marketPrice ? [money(x.c.marketPrice), el('div', { class: 'small' }, changeTag(x.c))] : x.c ? noPrice() : '') },
        { key: 'value', label: valueHead(who), fold: true, by: (x) => x.k?.value, cell: (x) => (x.k?.value == null ? el('span', { class: 'small muted' }, t(x.k?.out ? 'noneCountsShort' : 'noAnalysisYet')) : [el('strong', {}, money(x.k.value)), who?.one ? null : whoUnder(x.k)]) },
        { key: 'gap', label: t('rankGap'), wide: true, by: (x) => x.gap, cell: (x) => (x.gap == null ? '' : gapMeter(x.gap, x.c, x.k.value)) },
        ...expectedCols(),
      ], found, { sort: { key: 'size', dir: -1 }, open: (x) => (x.id ? openCompany(x.id) : openListed(x)), most: f.most, numbered: true }) : el('p', { class: 'muted' }, t('stocksNone')),
      more > 0 ? el('div', { class: 'see-all' }, el('button', { class: 'btn small ghost', id: 'more-stocks', onclick: () => { f.most += 100; drawStocks(); } }, t('showMore'))) : '',
      others > 0 ? el('p', { class: 'small muted', id: 'other-stocks' }, t('otherStocks', { n: others.toLocaleString('en-GB') }), ' ', el('button', { class: 'link-btn', onclick: () => { const box = $('#only-covered'); if (box) box.checked = false; set({ covered: false }); } }, t('showOthers'))) : '');
  };
  readDirectory().then((d) => {
    if (drawStocks !== mine || !list.isConnected) return;
    if (!d) { list.replaceChildren(el('p', {}, t('stocksFailed')), el('button', { class: 'btn small', onclick: renderStocks }, t('tryAgain'))); return; }
    const names = state.sic?.names ?? {}, inFile = new Set(d.rows.map((r) => r[0]));
    rows = d.rows.map(([cik, ticker, name, code, sales, float]) => ({ cik, ticker, name, sales, big: float || null, cap: null, size: sizeOf(float), sector: sectorOf(code, cik), code: fourDigits(code), industry: narrowest(classify(code, names)) }));
    for (const id of state.order) { const c = state.companies[id]; if (!inFile.has(Number(c.cik))) rows.push({ cik: Number(c.cik), ticker: c.ticker, name: c.name, sales: 0 }); }
    drawStocks();
  });
}

// ---------- A stock: facts, the same for everyone ----------
/** Where the reader stands on a stock: a draft to continue, an analysis published, or nothing yet. */
function myWorkBtn(c) {
  const draft = store.get('drafts', {})[c.id], done = state.published.find((v) => v.company === c.id);
  return el('button', { class: 'btn', id: 'my-work-btn', onclick: () => (!draft && done ? openValuation(done) : startWork(c.id)) }, t(draft ? 'continueDraft' : done ? 'openMine' : 'createMine'));
}
function renderStock() {
  const c = company(), k = consensus(c.id), lines = reviewsOf(c.id).map(lineOf), others = lines.filter((x) => x.p.id !== 'me');
  const m = newModel(c), priced = c.marketPrice > 0, g = k.value != null && priced ? marketGap(c.marketPrice, k.value) : null;
  const drop = c.blank ? null : growthPoint(baseOf(c, m), forEngine(m)), hard = drop != null && drop > HARD_TO_VALUE;
  const graphs = c.blank ? null : stillGraphs(c, m, { title: priced ? t('atPriceTitle') : say(c, 'atReturnTitle'), mine: 'stripHere', implies: false, notes: [say(c, 'atPriceNote')] });
  const guidance = el('div', { class: 'card', id: 'guidance-card' }), compare = el('div', { class: 'card', id: 'compare-card' });
  $('#screen-stock').replaceChildren(
    stockCrumbs(c),
    el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, c.name, el('span', { class: 'muted' }, ` ${c.ticker}`)), stockBtn(c.id), stockFollowers(c.id), myWorkBtn(c)),
    classLine(c) ?? '',
    el('div', { class: 'card value-card stock-card' }, el('h2', {}, t('priceValueTitle')), el('div', { class: 'res-cols' }, marketCol(c, c.latest.shares),
      el('div', { class: 'res-col yours' },
        el('div', { class: 'label' }, valueName(k.n)),
        k.value == null ? el('div', { class: 'res-sub' }, t(k.out ? 'noneCounts' : 'reviewsEmpty', { name: c.name })) : [
          el('div', { class: 'res-line' }, el('div', { class: 'res-big num', id: 'community' }, money(k.value)), gapBeside(g)),
          el('div', { class: 'res-sub num' }, t(k.n > 2 ? 'consensusLine' : k.n > 1 ? 'consensusTwo' : 'consensusOne', { who: k.n > 1 ? nAnalysts(k.n) : k.main.name, lo: money(k.lo), hi: money(k.hi) }), k.old ? ` ${t('allOld')}` : k.out ? ` ${t(k.out === 1 ? 'outOne' : 'outMany', { n: k.out })}` : null),
          g == null || gapMove(c, k.value) == null ? null : el('div', { class: 'res-sub num' }, t('gapToday', { move: gapMoveWords(gapMove(c, k.value)) }))]), resultsCol(c))),
    hard ? el('div', { class: 'card', id: 'hard-card' }, el('strong', {}, t('hardTitle')), ' ', t('hardNote', { name: c.name, drop: pct(drop, 0) }), facts(c).ttmMargin < 0 ? ` ${t('hardLoss')}` : '') : '',
    owesCard(c),
    group('glance', t('glanceGroup', { name: c.name }), {}, c.entered ? null : el('div', { class: 'card key-facts', id: 'key-facts' },
      figure(t('colGrowthPast'), signedPct(facts(c).ttmGrowth)), figure(t('colMarginPast'), signedPct(facts(c).ttmMargin)), facts(c).cashMargin == null ? null : figure(t('colCashPast'), signedPct(facts(c).cashMargin)), figure(t('colSalesLine'), salesLine(c))), remarksCard(c)),
    givenCard(c.id),
    el('div', { class: 'card', id: 'analysts-card' },
      el('div', { class: 'card-head' }, el('h2', {}, t('reviewsTitle', { name: c.name }))), lines.length ? help(t('analystsNote')) : null,
      lines.length ? [priceCall(), sortTable('stock-analysts', [
        { key: 'name', label: t('colAnalyst'), text: true, by: (x) => x.p.name, cell: (x) => el('div', { class: 'person' }, avatar(x.p), el('div', {}, el('strong', {}, x.p.name), el('div', { class: 'under-tag' }, aiTag(x.p), outTag(x.v)), swarmLine(x.p))) },
        { key: 'popular', label: t('colPopular'), by: (x) => analystWeight(votesOn(x.v)), cell: (x) => starsText(votesOn(x.v)) },
        ...viewCols()], others, { sort: { key: 'popular', dir: -1 }, open: (x) => openValuation(x.v), first: lines.filter((x) => x.p.id === 'me') })] : el('p', { class: 'muted' }, t('reviewsEmpty', { name: c.name }))),
    graphs?.node ?? '',
    group('figures-group', t('figuresGroup'), {}, financialsCard(c), guidance, returnCard(c), compare, historyCard(c, () => (c.blank ? null : { head: t(priced ? 'atPriceShort' : 'atReturnShort'), five: firstFive(evenScenarios(m.scenarios, baseOf(c, m).recent)) }))),
    talkCard({ kind: 'stock', id: c.id })); // the chat is the last thing on every page (founder, decision 201)
  graphs?.draw();
  renderGuidance(c, guidance);
  renderCompare(c, m, compare, t(priced ? 'atPriceShort' : 'atReturnShort'));
}

// ---------- An analysis, to read ----------
/** Copies an analysis into the reader's own draft. What they were working on stays one Undo away. */
function makeMine(v) {
  if (state.companies[v.company].blank && v.base?.recent && v.shares?.n > 0) {
    const b = state.companies[v.company], c = enteredCompany(b, { sales: sum(v.base.recent), shares: v.shares.n }, typicalOf(state.industries?.levels), new Date().toISOString().slice(0, 10));
    delete state.models[c.id];
    addCompany(c, null); applyQuotes();
    store.set('companies', { ...store.get('companies', {}), [c.id]: { company: c, guidance: null } });
  }
  const c = state.companies[v.company], old = modelOn(c.id), m = Object.assign(modelOf(v), { date: undefined, base: undefined }), r = weightedOf(c, m);
  const changed = old && planKey(old) !== old.start?.key, kept = old ? [...(old.past?.stack ?? []), planKey(old)] : [];
  m.past = { key: planKey(m), value: r.ok ? r.perShare : null, stack: kept };
  // Worked on again, it is valued as of today, on the latest reported quarters: no date and no base are kept.
  m.from = v.analyst === 'me' ? v.from : { id: v.id, name: analyst(v.analyst).name, date: v.date };
  state.models[c.id] = m;
  // One's own latest version, opened again: nothing is unsaved yet.
  if (v.analyst === 'me' && myVersions(c.id)[0]?.id === v.id) store.set('drafts', { ...store.get('drafts', {}), [c.id]: { at: new Date().toISOString(), plan: null, saved: planKey(m) } });
  keepDraft(c, m);
  if (v.analyst !== 'me') noteEvent(c.id, 'based', { from: m.from });
  go('value', { id: c.id });
  toast(t(changed ? 'madeMineUndo' : 'madeMine'));
}
// ---------- A forecast taken from another analysis (decision 115) ----------
const followed = (v) => state.follows.has(v.analyst) || !!state.ratings[v.id];
/** One analysis of each analyst in turn, so that nobody fills a short list alone; each one's own order stays. */
const inTurn = (xs, who) => { const n = {}; return xs.map((x) => ({ x, turn: (n[who(x)] = (n[who(x)] ?? 0) + 1) })).sort((a, b) => a.turn - b.turn).map((y) => y.x); };
/** The analyses whose assumptions the reader may use, in the order they are looked for: their own (drafts too), those they follow or gave stars to, the others. An analyst's latest on each stock. */
function forecastSources(c) {
  const seen = new Set(), mine = [], known = [], others = [];
  for (const id of Object.keys(store.get('drafts', {}))) {
    const d = state.companies[id];
    if (d && !d.blank && id !== c.id && store.get('drafts', {})[id].plan) mine.push({ c: d, draft: true, by: t('myDraft'), m: modelOn(id), date: store.get('drafts', {})[id].at.slice(0, 10) });
  }
  for (const v of allValuations()) {
    const p = analyst(v.analyst), me = p?.id === 'me', key = `${v.analyst} ${v.company}`;
    // The assumptions of a person are for their followers (decision 033).
    if (!p || seen.has(key) || !(me || p.ai || v.given || state.follows.has(p.id))) continue;
    seen.add(key);
    (me ? mine : followed(v) ? known : others).push({ c: state.companies[v.company], v, by: me ? t('byMe') : p.name, m: modelOf(v), date: v.date });
  }
  const near = (xs) => inTurn(xs, (x) => x.v?.analyst ?? 'me').sort((a, b) => (b.c.id === c.id) - (a.c.id === c.id)); // the same company first; the order of the dates stays
  return [['mine', near(mine)], ['followed', near(known)], ['others', near(others)]];
}
/** Puts the growth, margins, returns and scenarios of another analysis in the reader's own. The company's shares, cash and other amounts stay. Undo brings back what was there. */
function importForecast(c, x) {
  // A return set over the government's rate counts from today's rate.
  // Growth crosses from one company to another as a pace: +800% on a year ago means nothing elsewhere.
  const scenarios = x.m.scenarios.map(({ rf, rfDate, ...s }) => ({ ...s, path: { ...clonePath(s.path), growth: x.c.id === c.id ? [...s.path.growth] : onPace(c, evenGrowth(s.path.growth, baseOf(x.c, x.m).recent)) } }));
  const from = x.v ? { id: x.v.id, name: x.v.analyst === 'me' ? analyst('me').name : x.by, date: x.date, stock: x.c.name } : { name: t('myDraft'), date: x.date, stock: x.c.name };
  startWith(c, { lengths: x.m.lengths, scenarios, from }, t('imported', { stock: x.c.name, by: x.by }));
}
/** Puts other periods and scenarios in the reader's own analysis, as one step for Undo. */
function startWith(c, { lengths, scenarios, from }, said) {
  clearTimeout(moveTimer);
  const old = modelOn(c.id), before = weightedOf(c, old);
  const m = newModel(c, { lengths, scenarios, shares: old.shares, cash: old.cash, other: old.other, follows: old.follows }), after = weightedOf(c, m);
  m.start = old.start; m.together = old.together;
  m.past = { key: planKey(m), value: after.ok ? after.perShare : null, stack: [...(old.past?.stack ?? []), planKey(old)] };
  m.move = after.ok && before.ok ? after.perShare - before.perShare : null;
  m.from = from;
  state.models[c.id] = m;
  keepDraft(c, m);
  noteEvent(c.id, 'based', { from: m.from });
  closeSheet(); go('value', { id: c.id });
  toast(said);
}
// ---------- One's own model: a general starting point (decision 279) ----------
const myModel = () => store.get('myModel', null);
/** Keeps the analysis as it stands now. Later changes to it do not touch the model. */
function keepAsModel(c, m) {
  store.set('myModel', { stock: c.name, company: c.id, date: new Date().toISOString().slice(0, 10), lengths: [...m.lengths], scenarios: evenScenarios(m.scenarios, baseOf(c, m).recent).map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, path: clonePath(s.path) })) });
  redrawStarts(); toast(t('modelMade', { stock: c.name }));
}
function redrawStarts() { const card = $('#starts-card'); if (card) { const next = startsCard(company()); next.hidden = card.hidden; card.replaceWith(next); } }
/** Opens or closes the analyses to start from, under the row of the scenarios. */
function showStarts(on) { $('#starts-card').hidden = !on; $('#starts-open')?.setAttribute('aria-expanded', String(on)); }
/** Scenarios made on one company, set on the figures of another. */
const fitted = (c, scenarios) => onCompany(scenarios, startOf(c).scenarios, (key, x) => (key === 'margin' ? clamp(x, -2, 0.95) : clamp(x, -0.9, 3)));
/** One's own analysis: of the same stock as it is, of another one on this company's figures. */
function startFromOwn(c, x) {
  if (x.c.id === c.id) { importForecast(c, x); return; }
  startWith(c, { lengths: x.m.lengths, scenarios: fitted(c, evenScenarios(x.m.scenarios, baseOf(x.c, x.m).recent)), from: { name: analyst('me').name, date: x.date, stock: x.c.name, own: true } }, t('ownUsed', { stock: x.c.name }));
}
function startFromModel(c, k) {
  startWith(c, { lengths: k.lengths, scenarios: fitted(c, k.scenarios), from: { name: analyst('me').name, date: k.date, stock: k.stock, model: true } }, t('modelUsed'));
}
/** What an analysis asks, quarter by quarter, all its scenarios together: growth, margin, and the return above the government's rate. */
function pathOf(vs) {
  const one = (v) => { const xs = scenariosOf(yearly(v)); return Object.fromEntries(KEYS.map((k) => [k, averagePath(xs.map((s) => ({ weight: s.weight, path: k === 'ret' ? eff(s).ret.map((r, q) => r - curveOf(s)[q]) : s.path[k] })), MAX_QUARTERS)])); };
  const all = vs.map((v) => ({ path: one(v), voice: voiceOf(v) }));
  return Object.fromEntries(KEYS.map((k) => [k, all[0].path[k].map((_, q) => median(voices(all, (x) => x.path[k][q], (x) => x.voice)))])); // of several analysts, the middle one in each quarter
}
/** What each graph can be filled with: the middle of the analysts of the stock, each of those the reader may use, and the industry. { analysts, one: [], industry }, each { path, label } or null. */
function fillsOf(c) {
  const all = reviewsOf(c.id).filter((v) => v.analyst !== 'me' && analyst(v.analyst)), counted = consensus(c.id).xs.map((x) => x.v), middle = counted.length ? pathOf(counted) : null, b = benchOf(c), typical = typicalOf(state.industries?.levels);
  const one = all.filter((v) => analyst(v.analyst).ai || state.follows.has(v.analyst)).sort((x, y) => followed(y) - followed(x)).map((v) => ({ name: analyst(v.analyst).name, path: pathOf([v]) }));
  // The industry's return is that of the analyses of its other stocks; without one, that of every other stock analysed.
  const away = (vs) => vs.filter((v) => v.analyst !== 'me' && v.company !== c.id && analyst(v.analyst)), near = b ? away(industryAnalyses(c, b)) : [], last = new Set(), rest = near.length ? near : away(allValuations()).filter((v) => !last.has(`${v.analyst} ${v.company}`) && last.add(`${v.analyst} ${v.company}`));
  const flat = (v) => Array(MAX_QUARTERS).fill(v), growth = b?.growth ?? typical.growth, margin = b?.margin ?? typical.margin;
  return { all, one, middle, b, near: near.length > 0,
    industry: { growth: isRunning(c.quarters) ? paced(salesBase(c.quarters), growthPath(growth)) : growthPath(growth), margin: margin > 0 ? flat(margin) : null, ret: rest.length ? pathOf(rest).ret : null } };
}
/** Under each of the three graphs, the figures of the analysts or of the industry in one press (decisions 117, 132). { rows: one per graph, note } */
function fillsOver(c) {
  const f = fillsOf(c), gov = first10(state.rf), shown = (k, p) => signedPct(first10(k === 'growth' ? evenGrowth(p, salesBase(c.quarters)) : p) + (k === 'ret' ? gov : 0));
  const put = (k, path, who) => {
    const m = model(), over = path;
    m.scenarios = fillLevels(m.scenarios, m.active, k, m.scenarios.map((s) => (k === 'ret' && s.retMode !== 'spread' ? over.map((x, q) => x + curveOf(s)[q]) : over)), m.periods, m.together);
    redrawAll();
    noteEvent(c.id, 'filled', { label: t(`inputs.${k}.label`), who }); drawWorkFacts();
    toast(t('filled', { label: t(`inputs.${k}.label`), who }));
  };
  const chip = (k, path, key) => (path ? el('button', { class: 'btn small ghost', 'data-fill': `${k}-${key}`, onclick: () => put(k, path, t(`fillWho.${key}`)) }, t(`fillWith.${key}`), ' ', el('strong', { class: 'num' }, shown(k, path))) : null);
  const industry = f.b ? 'industry' : 'typical';
  const rows = Object.fromEntries(KEYS.map((k) => [k, el('div', { class: 'fill-row', role: 'group', 'aria-label': t('fillRow', { label: t(`inputs.${k}.label`) }) }, el('span', { class: 'small fill-name' }, lineMark(k), t(`inputs.${k}.label`)),
    chip(k, f.middle?.[k], 'analysts'), chip(k, f.industry[k], k === 'ret' && !f.near ? 'stocks' : industry),
        f.one.length ? el('select', { 'data-fill': `${k}-one`, 'aria-label': t('fillOneOf', { label: t(`inputs.${k}.label`) }), onchange: (e) => { const x = f.one[Number(e.target.value)]; e.target.value = ''; if (x) put(k, x.path[k], x.name); } },
          el('option', { value: '' }, t('fillOne')), f.one.map((x, i) => el('option', { value: String(i) }, `${x.name}, ${shown(k, x.path[k])}`))) : null)]));
  return { rows, words: [t('fillNote'), ' ', f.b ? t(f.b.level === 'chosen' ? 'fillGroup' : 'fillIndustry', { name: levelNameOf(f.b), n: f.b.n, year: state.industries.year }) : t('fillTypical')] };
}
/** On one's own analysis: the analyses of the same stock to start from, the most popular first, then the way to those of other companies. Folded once one has changed something. */
function startsCard(c) {
  const m = model(), FIRST = 5, xs = reviewsOf(c.id).filter((v) => v.analyst !== 'me' && analyst(v.analyst)).map(lineOf).sort((a, b) => analystWeight(votesOn(b.v)) - analystWeight(votesOn(a.v)) || followed(b.v) - followed(a.v));
  const one = (x) => {
    const r = votesOn(x.v), open = x.p.ai || state.follows.has(x.p.id);
    return el('div', { class: 'start-one', 'data-start': x.v.id },
      el('div', { class: 'person' }, avatar(x.p), el('div', {}, el('strong', {}, x.p.name), ' ', aiTag(x.p), el('div', { class: 'small muted num' }, r.count ? [el('span', { class: 'gold' }, '★ '), `${r.average.toFixed(1)} (${r.count.toLocaleString('en-US')})`] : t('noVotes')))),
      el('div', { class: 'num' }, el('strong', {}, x.value == null ? t('noValue') : money(x.value)), el('span', { class: 'small muted' }, ` ${dayMonth(x.v.date)}`)),
      el('div', { class: 'row' }, open ? el('button', { class: 'btn small', onclick: () => makeMine(x.v) }, t('startThis')) : null, el('button', { class: 'link-btn small', onclick: () => openValuation(x.v) }, t('readIt'))));
  };
  const list = el('div', { class: 'start-ones', id: 'starts-others' }, xs.slice(0, FIRST).map(one));
  const more = xs.length > FIRST ? el('button', { class: 'link-btn small', onclick: () => { list.replaceChildren(...xs.map(one)); more.remove(); } }, t('showMore')) : null;
  const k = myModel(), OWN = 3, taken = new Set(), own = forecastSources(c)[0][1].filter((x) => !(x.c.id === c.id && !unsaved(c.id)) && !taken.has(x.c.id) && taken.add(x.c.id)).slice(0, k ? OWN - 1 : OWN);
  const mineOne = (x) => { const r = weightedOf(x.c, x.m); return el('div', { class: 'start-one', 'data-start-own': x.c.id },
    el('div', {}, el('strong', {}, x.c.name), el('span', { class: 'muted' }, ` ${x.c.ticker}`), el('div', { class: 'small muted' }, `${t(x.draft && unsaved(x.c.id) ? 'startOwnDraft' : 'startOwnSaved')}, ${dayMonth(x.date)}`)),
    el('div', { class: 'num' }, el('strong', {}, r.ok ? money(r.perShare) : t('noValue'))),
    el('div', { class: 'row' }, el('button', { class: 'btn small', onclick: () => startFromOwn(c, x) }, t('startThis')))); };
  const modelOne = k ? el('div', { class: 'start-one start-model', id: 'start-model' },
    el('div', {}, el('strong', {}, t('modelTitle')), el('div', { class: 'small muted' }, t('modelMadeFrom', { stock: k.stock, date: dayMonth(k.date) }))),
    el('div', { class: 'small' }, k.scenarios.map((s) => s.name).join(', ')),
    el('div', { class: 'row' }, el('button', { class: 'btn small', id: 'use-model', onclick: () => startFromModel(c, k) }, t('modelUse')), el('button', { class: 'link-btn small', id: 'drop-model', onclick: async () => { if (!await ask({ title: t('modelDropTitle'), text: t('modelDropAsk'), yes: t('modelDrop') })) return; store.set('myModel', null); redrawStarts(); toast(t('modelGone')); } }, t('modelDrop')))) : null;
  return el('section', { id: 'starts-card', hidden: true, 'aria-label': t('startFrom') }, el('strong', { class: 'starts-title' }, t('startFrom')),
    help({ h: t('modelTitle'), p: t('modelHelp') }, { h: t('startsMine'), p: t('startsMineHelp') }, xs.length ? { h: t('startsOthers'), p: t('startsText', { name: c.name }) } : null),
    modelOne || own.length ? [el('h3', { class: 'starts-head' }, t('startsMine')), el('div', { class: 'start-ones', id: 'starts-mine' }, modelOne, own.map(mineOne)), el('h3', { class: 'starts-head' }, t('startsOthers'))] : null,
    xs.length ? null : el('p', { class: 'small muted' }, t('reviewsEmpty', { name: c.name })), list, more,
    el('div', { class: 'row starts-other' }, el('span', { class: 'small' }, t('startsOther')), el('button', { class: 'btn small ghost', id: 'import-forecast', onclick: () => pickForecast(c) }, t('importForecast'))));
}
/** The list to choose from, with a search by stock or by analyst. */
function pickForecast(c) {
  const groups = forecastSources(c), FIRST = 6, list = el('div', { id: 'forecast-list' }), open = new Set();
  const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const input = el('input', { type: 'search', id: 'forecast-search', autocomplete: 'off', placeholder: t('forecastSearch'), 'aria-label': t('forecastSearch'), oninput: () => draw() });
  const line = (x) => {
    const w = viewOf(evenScenarios(x.m.scenarios, baseOf(x.c, x.m).recent));
    return el('button', { class: 'source', type: 'button', 'data-source': x.v?.id ?? `draft-${x.c.id}`, onclick: () => importForecast(c, x) },
      el('span', {}, el('strong', {}, x.c.name), el('span', { class: 'muted' }, ` ${x.c.ticker}`), el('span', { class: 'small muted' }, ` ${x.by}, ${dayMonth(x.date)}`)),
      el('span', { class: 'small num' }, t('forecastLine', { g: signedPct(w.growth), m: signedPct(w.margin), r: points(w.spread) })));
  };
  const draw = () => {
    const words = plain(input.value.trim()).split(/\s+/).filter(Boolean), fits = (x) => { const s = ` ${plain(`${x.c.name} ${x.c.ticker} ${x.by}`)}`; return words.every((w) => s.includes(` ${w}`)); };
    const shown = groups.map(([k, xs]) => [k, xs.filter(fits)]).filter(([, xs]) => xs.length);
    list.replaceChildren(...(shown.length ? shown.flatMap(([k, xs]) => [el('h3', {}, t(`forecastGroup.${k}`), el('span', { class: 'small muted num' }, ` ${xs.length}`)),
      ...xs.slice(0, open.has(k) ? undefined : FIRST).map(line),
      ...(xs.length > FIRST && !open.has(k) ? [el('button', { class: 'link-btn small', type: 'button', onclick: () => { open.add(k); draw(); } }, t('showMore'))] : [])]) : [el('p', { class: 'muted' }, t('forecastNone'))]));
  };
  draw();
  openSheet(el('div', { id: 'forecast-sheet' }, subHead(el('h2', {}, t('forecastTitle', { name: c.name })), t('forecastText', { name: c.name }), t('forecastFollow')), input, list));
  input.focus();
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
  return sharedAnalyses().filter((v) => v.talk !== false).map((v) => { const at = v.at ?? `${v.date}T12:00:00.000Z`, root = { id: `a-${v.id}`, who: v.analyst, at: at > now ? now : at, re: `analysis:${rootOf(v)}`, v, likes: likesOf(`a-${v.id}`) }; return { root, replies: [], last: root.at }; });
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
  return el('div', { class: 'write' }, faceLink(analyst('me'), true), box, button);
}
function postView(post, { room = null, extra = null, context = null } = {}) {
  if (post.gone) return el('div', { class: 'post gone', 'data-post': post.id }, el('p', { class: 'small muted' }, t('postGone')));
  const p = analyst(post.who), v = post.v, place = placeOf(post, room), x = v && lineOf(v), mv = v && moveOf(v, x.value);
  return el('div', { class: 'post', 'data-post': post.id }, faceLink(p), el('div', { class: 'post-body' },
    el('div', { class: 'post-head' }, el('strong', {}, analystLink(p)), ' ', aiTag(p), isReader(p) || p.ai || p.id === 'me' ? null : el('span', { class: 'tag' }, t('colAnalyst')),
      el('span', { class: 'small muted' }, place, place ? ' · ' : '', sinceWords(post.at)), !v && !post.shared ? el('span', { class: 'tag' }, t('privateTag')) : null),
    context,
    v ? el('div', { class: 'post-work' },
      el('div', { class: 'num' }, t(`did.${mv.key}`), ' ', stockLink(x.c), mv.change == null ? (x.value == null ? '' : [' ', el('strong', {}, money(x.value))]) : [` ${t('fromTo', { a: money(v.was), b: money(x.value) })} `, el('strong', {}, pctSigned(mv.change, 0))]),
      v.summary ? el('p', { class: 'quote' }, v.summary) : null, x.gap == null ? null : el('div', { class: 'row' }, el('span', { class: 'small muted' }, t('rankGap')), gapMeter(x.gap, x.c, x.value)))
      : el('p', {}, marked(post.text)),
    el('div', { class: 'acts' }, likeBtn(post), v ? [el('button', { class: 'act', onclick: () => openValuation(v) }, t('readIt')), room?.kind === 'analysis' ? null : el('button', { class: 'act', onclick: () => openValuation(v, true) }, `${t('discuss')} (${postsOn(v).length})`)] : null, extra, v ? (p.id === 'me' && chatChoice() ? el('button', { class: 'act', 'data-remove': post.id, onclick: () => leaveChat(v) }, t('remove')) : null) : careActs('post', post.id, p, !post.shared))));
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
/** From the economy down to the company (decision 195): where the analyst starts, the same for all of them, and its own steps. */
function stepsCard(v, name) {
  const s = v.steps, cols = ['growth', 'margin', 'ret'], pct1 = (x) => (x == null ? '–' : `${x.toFixed(1)}%`), pts = (x) => (Math.abs(x) < 0.05 ? '0' : `${x > 0 ? '+' : '−'}${Math.abs(x).toFixed(1)}`);
  const from = (k) => s.rows.findLast((r) => r[k] != null)[k], label = (r) => (r.of === 'economy' ? t('stepsEconomy') : r.of === 'sector' ? t('stepsSector', { name: sectorName(r.key) }) : t('stepsIndustry', { name: codeName(r.key) }));
  const row = (first, cell, cls) => el('tr', cls ? { class: cls } : {}, el('td', {}, first), cols.map((k) => el('td', { class: 'num' }, cell(k))));
  return el('div', { class: 'card', id: 'steps-down' }, el('h2', {}, t('stepsTitle')), help(t('stepsHelp', { name })),
    el('div', { class: 'calc-wrap' }, el('table', { class: 'calc' }, el('thead', {}, el('tr', {}, el('th', {}, t('stepsStep')), cols.map((k) => el('th', {}, t(`stepsCol.${k}`))))),
      el('tbody', {}, s.rows.map((r) => row(label(r), (k) => pct1(r[k]))), cols.some((k) => s[k].view) ? row(t('stepsView', { name }), (k) => pts(s[k].view)) : null, row(t('stepsCompany'), (k) => pts(s[k].company)),
        row(t('stepsSum', { name }), (k) => pct1(from(k) + s[k].view + s[k].company), 'total')))));
}
/** Where the company stands today and what could happen, in the analyst's words (decision 335, founder: the worth of an analyst is less the number than the reasoning that leads to it). Nothing for an analysis written before. */
function coursesCard(v, r) {
  const list = (v.stories ?? []).map((s, i) => ({ s, it: r.ok ? r.items[i] : null })).filter((x) => x.s.story); if (!v.why?.now && !list.length) return '';
  return el('div', { class: 'card', id: 'courses' }, v.why?.now ? [el('h2', {}, t('nowTitle', { name: state.companies[v.company].name })), el('p', {}, v.why.now)] : null,
    list.length ? [el('div', { class: 'courses-head' }, el('h2', {}, t('coursesTitle')), help(t('coursesHelp'))), list.map(({ s, it }) => el('div', { class: 'hyp' }, el('div', { class: 'k' }, s.name, el('div', { class: 'small muted num' }, t('courseWorth', { w: s.weight, v: it?.ok ? money(it.perShare) : '–' }))), el('div', {}, s.story)))] : null);
}
/** What each reason of an analysis is called. */
const reasonName = (k) => (k === 'changed' ? t('whatChanged') : k === 'weights' ? t('whyWeights') : k === 'range' ? t('whyRange') : k === 'together' ? t('whyTogether') : k === 'second' ? t('whySecond') : k === 'mind' ? t('whyMind') : k === 'cash' ? t('cashAtHand') : k === 'other' ? t('otherTitle') : t(`inputs.${k}.label`));
const reasonsOf = (v) => ['changed', ...ALL_REASONS].filter((k) => v.why?.[k]);
const csvFile = (v) => csvName(state.companies[v.company].ticker, analyst(v.analyst).name, v.date);
/** The analysis as a CSV file (decision 196): what it says, its scenarios, and every quarter of each. */
function exportCsv(v) {
  const c = state.companies[v.company], p = analyst(v.analyst), r = valuationOf(v), b = baseOf(c, v), k = (x) => t(`csv.${x}`), from = qName(c, v.base?.end ?? c.quarters.at(-1).end), cents = (x) => (x == null ? null : Math.round(x * 100) / 100);
  const rows = analysisRows({
    facts: [[k('company'), c.name], [k('ticker'), c.ticker], [k('analyst'), p.name + (p.ai ? ` (${t('aiTag')})` : '')], [k('updated'), v.date], ...(v.model ? [[k('model'), v.model]] : []), [k('price'), cents(c.marketPrice)], [k('value'), r.ok ? cents(r.perShare) : t('noValue')], ...(v.value > 0 ? [[k('written'), cents(v.value)]] : []), [k('curve'), scenariosOf(v).find((s) => s.rf)?.rfDate ?? state.treasury.date],
      [k('shares'), b.shares], [k('amounts'), b.cash + b.other], [k('debt'), Math.round((r.extra ?? 0) * 1e4) / 100], ...(v.shared === false ? [] : [[k('page'), `${location.origin}${location.pathname}#analysis/${v.id}`]]), ...(v.summary ? [[k('summary'), v.summary]] : [])],
    reasons: [...(v.why?.now ? [[t('nowTitle', { name: c.name }), v.why.now]] : []), ...(v.stories ?? []).filter((s) => s.story).map((s) => [s.name, s.story]), ...reasonsOf(v).map((x) => [reasonName(x), v.why[x]])],
    scenarios: scenariosOf(v).map((s, i) => ({ name: s.name, weight: s.weight, worth: r.ok && r.items[i].ok ? r.items[i].perShare : null, result: r.ok && r.items[i].ok ? r.items[i].result : null })),
    quarterName: (q) => stepQuarter(from, q + 1),
  }, { ...Object.fromEntries(['reasons', 'scenario', 'weight', 'quarter', 'sales', 'growth', 'margin', 'cash', 'ret', 'today', 'after'].map((x) => [x, k(x)])), value: k('scenarioValue') });
  const url = URL.createObjectURL(new Blob([csvOf(rows)], { type: 'text/csv;charset=utf-8' })), a = el('a', { href: url, download: csvFile(v) });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function renderAnalysis() {
  const v = analysisOf(state.pageId), c = state.companies[v.company], p = analyst(v.analyst), me = p.id === 'me', m = modelOf(v), x = lineOf(v);
  // Without following the analyst, a reader sees the value and the summary; the rest is for followers (decision 033). An AI analyst is open to everyone (048).
  if (p.ai && v.root) needEarlier(); // the card of its versions
  const no = v.shared === false || allValuations().find((y) => y.analyst === v.analyst && y.company === v.company && y.shared !== false)?.id !== v.id ? null : whyOut(v); // an earlier version says so itself
  const locked = !me && !p.ai && !v.given && !state.follows.has(p.id), shares = sharesOf(c, v), r = valuationOf(v);
  const reasons = reasonsOf(v);
  const graphs = locked ? null : stillGraphs(c, m, { title: t('analysisGraphs'), mine: 'stripHere' });
  const compare = el('div', { class: 'card' });
  const latest = allValuations().find((x) => rootOf(x) === rootOf(v));
  if (!me && latest.id === v.id && state.follows.has(rootOf(v))) seenWork(v);
  $('#screen-analysis').replaceChildren(
    backTo(c),
    latest.id === v.id ? '' : el('div', { class: 'card', id: 'old-version' }, t('oldVersion', { date: shortDate(v.date) }), ' ', el('button', { class: 'link-btn', onclick: () => openValuation(latest) }, t('toLatest'))),
    no ? el('div', { class: 'card', id: 'not-counted' }, el('strong', {}, `${t(no === 'old' ? 'oldTag' : 'outTag')}.`), ' ', outWords(v, no)) : '',
    el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, t('analysisTitle', { name: c.name }), el('span', { class: 'muted' }, ` ${c.ticker}`)),
      locked ? '' : el('button', { class: 'btn', id: 'make-mine', onclick: () => makeMine(v) }, t(me ? 'updateMine' : 'makeMine')),
      me || v.given ? '' : followWorkBtn(v),
      locked ? '' : el('button', { class: 'btn small ghost', id: 'export-csv', title: t('csvTip', { file: csvFile(v) }), onclick: () => exportCsv(v) }, t('exportCsv')),
      me && v.shared !== false && r.ok ? shareOnX(v) : '',
      me && (latest.id === v.id || myVersions(c.id).find((y) => seenBy(y) !== 'me')?.id === v.id) ? [linkBtn(v), el('button', { class: 'btn small ghost', id: 'who-sees-it', onclick: () => openAudience(v) }, t('shareButton'))] : ''),
    el('div', { class: 'card' },
      el('div', { class: 'person' }, faceLink(p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, analystLink(p), ' ', aiTag(p), me ? seenTag(v) : v.given ? el('span', { class: 'tag' }, t('givenTag')) : null), swarmLine(p), el('div', { class: 'small muted' }, t('updated', { date: shortDate(v.date) }), p.ai && v.model ? ` ${t('madeBy', { model: v.model })}` : '', ' ', startedFrom(v.from))),
        followBtn(p.id, () => renderAnalysis())),
      me || v.given ? null : stars(v),
      v.summary ? el('p', { class: 'quote', style: 'margin-top:10px' }, v.summary) : null,
      me || (p.ai && (!/^sw-/.test(v.id) || managesHere(p))) ? null : el('div', { class: 'acts' }, careActs('work', v.id, p))),
    me ? el('div', { class: 'card', id: 'my-work-facts' }, el('div', { class: 'card-head' }, el('h2', {}, t('workFactsTitle')), el('button', { class: 'link-btn', onclick: toMyWorks }, t('allMyWorks'))), help(t('xNote')), workFacts(c.id)) : '',
    el('div', { class: 'card value-card' }, el('h2', {}, t('priceValueTitle')), el('div', { class: 'res-cols' }, marketCol(c, shares),
      el('div', { class: 'res-col yours' },
        el('div', { class: 'label' }, t('valueBy', { name: p.name })),
        el('div', { class: 'res-line' }, el('div', { class: 'res-big num' }, x.value == null ? t('noValue') : money(x.value)), gapBeside(x.gap)),
        // Each scenario with its weight: the two extremes alone say nothing of how likely they are (decision 247). Of a locked analysis, the range only.
        !x.range || x.range.single ? null : locked ? el('div', { class: 'res-sub num' }, t('rangeLine', { range: rangeText(x.range) }))
          : el('div', { class: 'res-sub num', id: 'scenario-chances' }, t('scenarioChances', { list: m.scenarios.map((s, i) => ({ w: s.weight, it: r.items[i] })).filter((y) => y.w > 0 && y.it?.ok).sort((a, b) => a.it.perShare - b.it.perShare).map((y) => `${money(y.it.perShare)} (${y.w}%)`).join(', ') })),
        latest.id === v.id ? writtenWords(v) : null)),
      !locked && c.marketPrice ? el('div', { class: 'res-growth' }, impliedWords(c, m)) : null),
    owesCard(c),
    ...(locked ? [el('div', { class: 'locked', id: 'locked' }, el('p', {}, el('strong', {}, t('lockedTitle', { name: p.name }))), el('p', { class: 'small muted' }, t('lockedText')), followBtn(p.id, () => renderAnalysis()))] : [
      coursesCard(v, r),
      // How the value is made: each scenario's value times its weight, and their sum (decision 181).
      el('div', { class: 'card', id: 'scenario-sum' }, el('h2', {}, t('scenariosTitle')), help(t('scenariosWide'), [curveWords(m.scenarios), ' ', sharesWords(c, v), ' ', t(v.cash?.n > 0 ? 'cashCounted' : 'cashNotCounted', { v: money((v.cash?.n ?? 0) / shares) }), v.other?.length ? ` ${t('otherCounted', { list: v.other.map((x) => `${otherName(x)} ${signedMoney(x.n / shares)}`).join(', ') })}` : '']),
        el('div', { class: 'calc-wrap' }, el('table', { class: 'calc' }, el('thead', {}, el('tr', {}, el('th', {}, t('sumScenario')), el('th', {}, t('sumValue')), el('th', {}, t('sumWeight')), el('th', {}, t('sumPart')))),
          el('tbody', {}, m.scenarios.map((s, i) => { const it = r.ok ? r.items[i] : null; return el('tr', {}, el('td', {}, s.name), el('td', { class: 'num' }, it?.ok ? money(it.perShare) : t('noValue')), el('td', { class: 'num' }, `${s.weight}%`), el('td', { class: 'num' }, it?.ok ? money(it.share * it.perShare) : '–')); }),
            r.ok ? el('tr', { class: 'total' }, el('td', {}, t('valueBy', { name: p.name })), el('td', {}), el('td', { class: 'num' }, `${sum(m.scenarios.map((s) => s.weight))}%`), el('td', { class: 'num' }, money(r.perShare))) : null))),
        el('div', { class: 'small share-basis', id: 'debt-basis' }, debtLine(c, r))),
      graphs.node,
      group('why-group', t('whyGroup'), {}, v.steps ? stepsCard(v, p.name) : '',
      reasons.length ? el('div', { class: 'card' }, el('h2', {}, t('hypotheses')), reasons.map((k) => el('div', { class: 'hyp' }, el('div', { class: 'k' }, reasonName(k)), el('div', {}, v.why[k])))) : '',
      v.market ? el('div', { class: 'card' }, disagreeView(v.market, summaryOf(evenScenarios(m.scenarios, baseOf(c, m).recent), curveOf))) : ''),
      group('beside-group', t('besideGroup'), {}, compare), versionsCard(v) ?? '']), me ? logCard(c.id) : '', v.shared === false ? '' : talkCard({ kind: 'analysis', id: rootOf(v) }));
  graphs?.draw();
  if (!locked) { renderCompare(c, m, compare, t('compareThis')); compare.after(historyCard(c, () => ({ head: t('compareThis'), five: firstFive(evenScenarios(m.scenarios, baseOf(c, m).recent)) }))); }
}

// ---------- One person ----------
/** What the table side by side is made of: { c, scenarios, r, open, draft }. On one's own page a draft that is not saved yet stands for its stock. */
function sideWorks(p, lines) {
  const of = (v) => ({ c: state.companies[v.company], scenarios: scenariosOf(yearly(v)), r: valuationOf(v), open: () => openValuation(v) });
  const xs = p.id !== 'me' ? lines.map((x) => of(x.v)) : myWorkIds().map((id) => {
    const c = state.companies[id], v = myVersions(id)[0]; if (v && !unsaved(id)) return of(v);
    const m = modelOn(id); return { c, scenarios: m.scenarios, r: weightedOf(c, m), open: () => go('value', { id }), draft: true };
  });
  return xs.filter((x) => x.r.ok).sort((a, b) => a.c.name.localeCompare(b.c.name));
}
/** The analyses of one analyst side by side: a column for each stock, a row for each quarter, for growth, margin and discount rate; the scenario of each stock is the reader's choice. */
function sideView(p, works) {
  const kept = ((state.side ??= {})[p.id] ??= { pick: {}, out: new Set(), by: 'quarter' }), box = el('div', { id: 'side-by-side' });
  // All the scenarios together by weight, as the value itself, until the reader picks one (founder, decision 291).
  const picked = (x) => { const i = kept.pick[x.c.id]; return i < x.scenarios.length ? i : 'all'; };
  const pathsOf = (x) => { const i = picked(x), full = x.scenarios.map((s) => ({ weight: s.weight, path: eff(s) })), extra = x.r.extra ?? 0; return Object.fromEntries(KEYS.map((k) => { const y = i === 'all' ? averagePath(full.map((s) => ({ weight: s.weight, path: s.path[k] })), MAX_QUARTERS) : full[i].path[k]; return [k, k === 'ret' ? y.map((r) => r + extra) : y]; })); };
  const worth = (x) => { const i = picked(x), it = i === 'all' ? x.r : x.r.items[i]; return it?.ok ? it.perShare : null; }, figure = (v) => signedPct(Math.round(v * 1000) / 1000);
  const span = (r) => { if (r.ever) return t('side.ever'); if (kept.by === 'year') return r.from === r.to ? t('side.year', { y: r.from + 1 }) : t('side.years', { a: r.from + 1, b: r.to + 1 }); const one = (q) => t('side.quarter', { y: Math.floor(q / 4) + 1, q: (q % 4) + 1 }); return r.from === r.to ? one(r.from) : r.from % 4 === 0 && r.to % 4 === 3 ? (r.to - r.from === 3 ? t('side.year', { y: r.from / 4 + 1 }) : t('side.years', { a: r.from / 4 + 1, b: (r.to + 1) / 4 })) : t('side.span', { a: one(r.from), b: one(r.to) }); };
  const save = (shown, blocks) => {
    const rows = [['', ...shown.map((x) => x.c.name)], [t('side.scenario'), ...shown.map((x) => (picked(x) === 'all' ? t('side.all') : x.scenarios[picked(x)].name))], [t('scenarioValue'), ...shown.map((x) => { const v = worth(x); return v == null ? '' : Math.round(v * 100) / 100; })], [t('side.first'), ...shown.map((x) => forecastQ(x.c, 0))], ...blocks.flatMap(({ k, rows: rs }) => [[t(`side.rows.${k}`)], ...rs.map((r) => [span(r), ...r.cells.map((v) => Math.round(v * 10000) / 100)])])];
    const url = URL.createObjectURL(new Blob([csvOf(rows)], { type: 'text/csv;charset=utf-8' })), a = el('a', { href: url, download: csvName(p.name, 'side-by-side', today()) }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const draw = (focus) => {
    const old = box.querySelector('.side-wrap'), left = old?.scrollLeft ?? 0, top = old?.scrollTop ?? 0, chosen = box.querySelector('details')?.open, shown = works.filter((x) => !kept.out.has(x.c.id)), paths = shown.map(pathsOf);
    const blocks = shown.length ? KEYS.map((k) => { const rows = sideRows(paths.map((y) => y[k]), kept.by, figure); return { k, rows, tints: sideTints(rows) }; }) : [];
    const count = new Map(); for (const x of works) for (const n of new Set(x.scenarios.map((s) => s.name))) count.set(n, (count.get(n) ?? 0) + 1);
    const everywhere = el('select', { id: 'side-everywhere', onchange: (e) => { const n = e.target.value; for (const x of works) { const i = n === '*' ? 'all' : x.scenarios.findIndex((s) => `=${s.name}` === n); if (i !== -1) kept.pick[x.c.id] = i; } draw('#side-everywhere'); } },
      el('option', { value: '', disabled: true, selected: !works.every((x) => picked(x) === 'all') }, t('side.choose')), el('option', { value: '*', selected: works.every((x) => picked(x) === 'all') }, t('side.all')), [...count].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([n, m]) => el('option', { value: `=${n}` }, `${n} (${m})`)));
    const by = el('div', { class: 'tabs mode-tabs', role: 'tablist', 'aria-label': t('side.by') }, ['quarter', 'year'].map((k) => el('button', { role: 'tab', id: `side-${k}`, 'aria-selected': String(kept.by === k), onclick: () => { kept.by = k; draw(`#side-${k}`); } }, t(`side.bys.${k}`))));
    const stocks = el('details', { id: 'side-stocks', open: chosen || null }, el('summary', {}, t('side.stocks', { n: shown.length, all: works.length })),
      el('div', { class: 'row' }, el('button', { class: 'btn small ghost', id: 'side-every', onclick: () => { kept.out.clear(); draw('#side-every'); } }, t('side.every')), el('button', { class: 'btn small ghost', id: 'side-none', onclick: () => { for (const x of works) kept.out.add(x.c.id); draw('#side-none'); } }, t('side.none'))),
      el('div', { class: 'side-list' }, works.map((x) => el('label', {}, el('input', { type: 'checkbox', id: `side-in-${x.c.id}`, checked: !kept.out.has(x.c.id), onchange: (e) => { if (e.target.checked) kept.out.delete(x.c.id); else kept.out.add(x.c.id); draw(`#side-in-${x.c.id}`); } }), ` ${x.c.name}`))));
    const head = (x) => { const i = picked(x), v = worth(x); return el('th', { scope: 'col' }, el('button', { class: 'link-btn plain', onclick: x.open }, x.c.name), x.draft ? el('span', { class: 'tag' }, t('workState.draft')) : null,
      el('select', { id: `side-of-${x.c.id}`, 'aria-label': t('side.of', { stock: x.c.name }), onchange: (e) => { kept.pick[x.c.id] = e.target.value === 'all' ? 'all' : Number(e.target.value); draw(`#side-of-${x.c.id}`); } }, el('option', { value: 'all', selected: i === 'all' }, t('side.all')), x.scenarios.map((s, j) => el('option', { value: j, selected: i === j }, `${s.name}, ${s.weight}%`))),
      el('div', { class: 'num' }, v == null ? t('noValue') : money(v)), el('div', { class: 'small muted' }, t('side.from', { q: forecastQ(x.c, 0) }))); };
    const nameAt = (x, r) => (r.ever ? '' : `, ${forecastQ(x.c, kept.by === 'year' ? r.from * 4 : r.from)}`);
    box.replaceChildren(
      el('div', { class: 'card-head' }, el('h2', {}, t('side.title')), help(t('side.help'), t('side.helpRate'), t('side.helpColour'))),
      el('div', { class: 'row side-tools' }, el('label', {}, t('side.everywhere'), ' ', everywhere), by, el('button', { class: 'btn small ghost', id: 'side-csv', disabled: !shown.length, onclick: () => save(shown, blocks) }, t('exportCsv'))), stocks,
      shown.length ? el('div', { class: 'calc-wrap side-wrap', tabindex: '0', role: 'region', 'aria-label': t('side.title') }, el('table', { class: 'calc side num' }, el('thead', {}, el('tr', {}, el('th', {}, ''), shown.map(head))),
        blocks.map(({ k, rows, tints }) => el('tbody', {}, el('tr', { class: 'side-block' }, el('th', { scope: 'rowgroup' }, t(`side.rows.${k}`)), el('td', { colspan: shown.length })),
          rows.map((r, i) => el('tr', {}, el('th', { scope: 'row' }, span(r)), r.cells.map((v, j) => { const a = tints[i][j]; return el('td', { title: `${shown[j].c.name}${nameAt(shown[j], r)}`, style: Math.abs(a) < 0.08 ? null : `background:color-mix(in srgb, var(--${a > 0 ? 'up' : 'down'}) ${Math.round(Math.abs(a) * 38)}%, transparent)` }, figure(v)); }))))))) : el('p', { class: 'muted' }, t('side.empty')));
    const now = box.querySelector('.side-wrap'); if (now) { now.scrollLeft = left; now.scrollTop = top; }
    if (focus) box.querySelector(focus)?.focus({ preventScroll: true });
  };
  draw();
  return box;
}
/** A person's page, as on a social network: who they are, their posts, their answers, their analyses (decision 058). */
function renderAnalyst() {
  const views0 = {}, p = analyst(state.pageId), me = p.id === 'me', reader = isReader(p), r = ratingsOf(p);
  const lines = sharedAnalyses().filter((v) => v.analyst === p.id).map(lineOf), gs = talks(), own = (x) => x.who === p.id;
  const posts = [...gs.filter((g) => own(g.root)).map((g) => g.root), ...analysisPosts().map((g) => g.root).filter(own)].sort((a, b) => b.at.localeCompare(a.at));
  const answers = gs.flatMap((g) => g.replies.filter(own).map((a) => ({ a, root: g.replies.find((x) => x.id === a.to) ?? g.root }))).sort((x, y) => y.a.at.localeCompare(x.a.at));
  // How an AI analyst thinks is open to everyone.
  if (p.guided) views0.how = () => ownWay(p);
  else if (p.how) views0.how = () => [el('p', {}, t('aiHow', { name: p.name, model: p.model, swarm: swarmFor(p)?.name ?? '' }), ' ', el('button', { class: 'link-btn', onclick: () => toAbout('about-retire') }, t('whyAi'))), ...(p.howNote ? [el('p', { class: 'muted' }, p.howNote)] : []), el('dl', { class: 'how' }, p.how.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))];
  if (state.personAt !== p.id) { state.personAt = p.id; state.personTab = p.ai || me ? 'works' : 'posts'; }
  const views = {
    // On one's own page, the box to write in comes first: it is the way to the first post.
    posts: () => [...(me ? [writeBox(t(posts.length ? 'talkWrite.all' : 'firstPost'), { re: null }, () => renderAnalyst())] : []),
      ...(posts.length ? posts.map((x) => postView(x)) : me ? [] : [el('p', { class: 'muted' }, t('noPosts'))])],
    answers: () => (answers.length ? answers.map(({ a, root }) => postView(a, { context: el('div', { class: 'answered small' }, el('span', { class: 'muted' }, t('answerTo')), ' ', root.gone ? t('postGone') : [analystLink(analyst(root.who)), ': ', root.text]) })) : el('p', { class: 'muted' }, t('noAnswers'))),
    works: () => (me ? [givenCard(), ...[myWorkIds().length ? [priceCall() ?? '', el('div', { class: 'help-row' }, help(t('xNote'))), ...myWorkIds().map(myWorkCard)] : [el('p', { class: 'muted' }, t('noWorks'))]].flat()] : lines.length ? [priceCall() ?? '', el('div', { class: 'help-row' }, help(fromWords('works'))), sortTable('analyst-stocks', [{ key: 'name', label: t('rankStock'), text: true, by: (x) => x.c.name, cell: (x) => [el('strong', {}, x.c.name), el('div', { class: 'small muted' }, x.c.ticker)] }, { key: 'popular', label: t('colPopular'), wide: true, by: (x) => analystWeight(votesOn(x.v)), cell: (x) => starsText(votesOn(x.v)) }, ...viewCols()], lines, { sort: { key: 'date', dir: -1 }, open: (x) => openValuation(x.v) })] : el('p', { class: 'muted' }, t('noValuations'))),
  };
  const follows = (me ? [...state.follows] : p.follows ?? []).map(analyst).filter(Boolean);
  views.follows = () => (follows.length ? follows.map((x) => el('div', { class: 'post' }, faceLink(x), el('div', { class: 'post-body' }, el('div', { class: 'post-head' }, el('strong', {}, analystLink(x)), aiTag(x), isReader(x) || x.ai ? null : el('span', { class: 'tag' }, t('colAnalyst')), el('span', { class: 'small muted num' }, t('followers', { n: x.followers.toLocaleString('en-US') }))), el('p', { class: 'small' }, x.bio)), followBtn(x.id))) : el('p', { class: 'muted' }, t('noFollows')));
  if (me && followedWorks().length) { const them = views.follows; views.follows = () => [el('h3', {}, t('followedWorks')), ...followedWorks().map((v) => el('p', {}, el('button', { class: 'link-btn', onclick: () => openValuation(v) }, `${state.companies[v.company].name}, ${analyst(v.analyst).name}`), el('span', { class: 'small muted' }, ` ${t('updated', { date: shortDate(v.date) })}`))), ...(follows.length ? them() : [])]; }
  // On one's own page, the stars given, which nobody else sees.
  const rated = state.social.valuations.filter((v) => state.ratings[v.id] && state.companies[v.company]);
  if (me) {
    views.stars = () => [el('p', { class: 'small muted' }, t('starsPrivate')), rated.length ? rated.map((v) => el('div', { class: 'hyp' }, el('button', { class: 'link-btn', onclick: () => openValuation(v) }, `${state.companies[v.company].name}, ${analyst(v.analyst).name}`), el('span', { class: 'gold' }, ` ${'★'.repeat(state.ratings[v.id])}`))) : el('p', { class: 'muted' }, t('starsNone'))];
  }
  if (me) Object.assign(views, { mine: () => myStocksView(), alerts: () => alertsCards(), settings: () => settingsCards() });
  if (!me) delete views.follows;
  // Side by side: what the reader may read in full, from two stocks on (decision 262).
  const beside = me || p.ai || state.follows.has(p.id) ? sideWorks(p, lines) : [];
  if (beside.length > 1) views.side = () => sideView(p, beside);
  const manages = managesHere(p) && state.asOthers !== p.id;
  if (manages) views0.manage = () => manageView(p);
  if (p.ai) Object.assign(views, views0);
  if (!views[state.personTab]) state.personTab = 'works';
  // Of an AI analyst: its analyses first, how it thinks, then what it writes (decision 254).
  const order = me ? ['works', 'side', 'mine'] : p.ai ? ['works', 'side', 'how', 'manage'] : ['posts', 'answers', 'works', 'side'], shown = [...order.filter((k) => views[k]), ...Object.keys(views).filter((k) => !order.includes(k))];
  const count = { posts: posts.length, answers: answers.length, works: me ? myWorkIds().length : lines.length, follows: follows.length + (me ? followedWorks().length : 0), mine: mineIds().length, stars: rated.length }, body = el('div', { class: 'person-list', id: 'person-body' }), frame = el('div', {}, body);
  const draw = () => { const x = views[state.personTab](); body.replaceChildren(...[x].flat().filter(Boolean)); frame.className = MY_TABS.includes(state.personTab) && state.personTab !== 'mine' ? 'settings' : 'card'; for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.person === state.personTab)); if (state.personTab === 'mine') drawMyStocks(); showTab(); };
  // On a phone the row of tabs is wider than the screen: the open one is brought into sight.
  const showTab = () => { const on = [...tabs.children].find((b) => b.dataset.person === state.personTab); if (on && tabs.isConnected) tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2; };
  const tabs = el('div', { class: 'under-tabs', role: 'tablist' }, shown.map((k) => el('button', { role: 'tab', 'data-person': k, onclick: () => { state.personTab = k; draw(); if (me) history.replaceState(null, '', `${addressOf('analyst', 'me')}${MY_TABS.includes(k) ? `/${k}` : ''}`); } }, t(me && k === 'works' ? 'myWorks' : `personTabs.${k}`), el('span', { class: 'muted num' }, (me && k === 'alerts' && state.care?.reviews?.list.length) ? ` ${state.care.reviews.list.length}` : count[k] == null ? '' : ` ${count[k]}`))));
  // Of an analyst of one's own swarm, the head is open to changes at once (decision 253).
  if (state.analystDraft && state.analystDraft.id !== p.id) state.analystDraft = null;
  const mineToo = p.ai && signedIn() && ownsSwarm(swarmOf(p), state.x.handle) && state.shared?.can?.includes('swarm') && (!p.made || managesHere(p)), open = mineToo && state.asOthers !== p.id ? analystHead(p) : null;
  const stat = (n, words) => (n == null ? null : el('span', {}, el('strong', { class: 'num' }, typeof n === 'number' ? n.toLocaleString('en-US') : n), ` ${words}`));
  $('#screen-analyst').replaceChildren(
    el('button', { class: 'link-btn back', onclick: () => go('home') }, `‹ ${t('nav.home')}`),
    el('div', { class: 'card profile' },
      open?.top ?? [el('div', { class: 'banner', style: `--own:${p.colour}`, 'aria-hidden': 'true' }),
      el('div', { class: 'profile-top' }, avatar(p), el('div', { class: 'row' }, mineToo ? el('button', { class: 'btn small ghost', id: 'edit-again', onclick: () => { state.asOthers = null; renderAnalyst(); } }, t('analystEdit.back')) : null, me ? (state.x ? el('button', { class: 'btn small ghost', id: 'sign-out', onclick: () => setX(null) }, t('signOut')) : null) : [followBtn(p.id)]))],
      open?.name ?? el('h1', {}, p.name, ' ', aiTag(p), stateTag(p), reader || me || p.ai ? null : el('span', { class: 'tag' }, t('colAnalyst'))),
      p.handle ? el('div', { class: 'muted small' }, el('a', { href: `https://x.com/${encodeURIComponent(p.handle)}`, target: '_blank', rel: 'noopener noreferrer' }, t('onX', { name: p.realName || `@${p.handle}` })), p.since ? ` · ${t('memberSince', { when: monthYear(p.since) })}` : '') : null,
      swarmLine(p),
      me && signedIn() ? SWARMS.filter((s) => ownsSwarm(s, state.x.handle)).map((s) => el('div', { class: 'small', 'data-own-swarm': s.id }, swarmLink(swarmNow(s), t('ownSwarm', { name: swarmNow(s).name })))) : null,
      me && signedIn() ? el('div', { class: 'small' }, toNewSwarm()) : null,
      open ? open.bio : p.bio ? el('p', {}, p.bio) : null,
      el('div', { class: 'stats' }, stat(p.followers, t('statFollowers', { n: p.followers })), r.count ? stat(`★ ${r.average.toFixed(1)}`, t('ratingsCount', { n: r.count.toLocaleString('en-US') })) : null),
      p.track ? el('p', { class: 'small muted' }, p.track) : null,
      tabs),
    frame);
  draw();
}

// ---------- The page of a swarm, changed by its owner (decision 252) ----------
/** The analysts of a swarm, in the order its owner chose. */
function swarmAnalysts(s) {
  const its = state.social.analysts.filter((p) => swarmOf(p) === s), order = (state.swarms?.[s.id]?.name ? state.swarms[s.id].analysts : []).map((a) => a.id), at = (p) => { const i = order.indexOf(p.id); return i < 0 ? order.length : i; };
  return its.map((p, i) => [p, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(([p]) => p);
}
/** What the owner changed of one analyst: its name, short line and picture. */
function swarmDress(p) {
  const a = state.swarms?.[swarmOf(p)?.id]?.analysts.find((x) => x.id === p.id);
  return a ? { ...(a.name ? { name: a.name, initials: a.name.slice(0, 2).toUpperCase() } : {}), ...(a.bio ? { bio: a.bio } : {}), ...(a.face ? { face: a.face } : {}), ...(a.colour ? { colour: a.colour } : {}) } : null;
}
/** An analyst as it came, before its owner changed it; one created by its owner, as it is. */
const firstOfAnalyst = (id) => aiOnly.analysts.find((x) => x.id === id) ?? state.social.analysts.find((x) => x.id === id);
let swarmsHere = Promise.resolve();
const readSwarms = (which) => (swarmsHere = askSwarms(which));
async function askSwarms(which) {
  // Only the swarms that changed are asked for; the others stay as they are (decision 269).
  const read = (state.swarmsRead = JSON.stringify(which)), ids = Object.keys(which).filter((id) => state.swarmStamps?.[id] !== which[id]);
  const got = ids.length ? await fetch(`${API}/api/shared/swarms?light${ids.length > 60 ? '' : `&ids=${ids.join(',')}`}`).then((r) => (r.ok ? r.json() : null), () => null) : {};
  if (state.swarmsRead !== read) return; // a later reading took its place
  if (!got) { state.swarmsRead = null; return; }
  const asked = new Set(ids), here = (s) => (s.startsWith('/api/') ? API + s : s), now = Object.keys(which).map((id) => [id, asked.has(id) ? got[id] && withPictures(got[id], here) : state.swarms?.[id]]).filter(([, x]) => x);
  state.swarms = Object.fromEntries(now);
  state.swarmStamps = Object.fromEntries(now.map(([id]) => [id, which[id]]));
  applyShared();
  drawShared();
}
const swarmBanner = (s) => el('div', { class: 'banner', style: `--own:${s.colour}`, 'aria-hidden': 'true' }, s.banner ? el('img', { src: s.banner, alt: '', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null);
/** The owner may; on the local copy the button also shows to someone not signed in yet, and leads to the sign-in. */
const mayEditSwarm = (s) => Boolean(state.shared?.can?.includes('swarm')) && (signedIn() ? ownsSwarm(s, state.x.handle) : !API && !s.guest);
/** Goes to X to sign in, and remembers to come back here: with `fill`, to fill the page from the profile. What was typed waits. */
function swarmToX(s, fill) { store.set('swarmBack', { id: s.id, fill, draft: state.swarmDraft }); openSignIn({ again: true }); }
function editSwarm(s) {
  if (!signedIn()) { toast(t('swarmEdit.signIn', { owner: s.owner })); swarmToX(s, false); return; }
  const now = swarmNow(s);
  state.swarmDraft = { id: s.id, name: now.name, bio: now.bio, site: now.site ?? '', colour: now.colour, face: state.swarms?.[s.id]?.face ?? null, banner: now.banner, about: now.about.join('\n\n'),
    analysts: swarmAnalysts(s).map((p) => ({ id: p.id, name: p.name, bio: p.bio, face: (p.made ? p.face : state.swarms?.[s.id]?.analysts.find((a) => a.id === p.id)?.face) ?? null, colour: state.swarms?.[s.id]?.analysts.find((a) => a.id === p.id)?.colour ?? null })) };
  renderPage(); window.scrollTo({ top: 0 });
}
/** Back from X, signed in: the page one was editing opens again. */
function backToSwarm() {
  const b = store.get('swarmBack', null), s = swarmAt(b?.id);
  store.set('swarmBack', null);
  if (b?.id === 'new') { go('swarm', { id: 'new' }); return; }
  if (!s) return;
  go('swarm', { id: s.id });
  if (!ownsSwarm(s, state.x?.handle)) { toast(t('swarmEdit.errors.owner', { owner: s.owner })); return; }
  if (b.draft?.id === s.id) { state.swarmDraft = b.draft; renderPage(); } else editSwarm(s);
  if (b.fill) fillSwarmFromX(s);
}
function fillSwarmFromX(s) {
  const x = state.x?.page, d = state.swarmDraft;
  if (!x) { swarmToX(s, true); return; }
  Object.assign(d, { name: (x.name || d.name).slice(0, SWARM_MOST.name) }, x.bio ? { bio: x.bio.replace(/\s+/g, ' ').slice(0, SWARM_MOST.bio) } : {}, x.site ? { site: x.site } : {}, x.banner ? { banner: x.banner } : {}, state.x.picture ? { face: state.x.picture } : {});
  renderPage();
  toast(t(x.bio || x.banner || x.site ? 'swarmEdit.filled' : 'swarmEdit.xNothing', { handle: state.x.handle }));
}
/** A picture file cut to a shape from its middle, and made small enough to send. Drawn in the browser: what the file says of place and camera is dropped. */
async function cutPicture(file, w, h, most) {
  const img = await createImageBitmap(file), k = Math.min(img.width / w, img.height / h), cv = el('canvas', { width: w, height: h }), g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high';
  g.drawImage(img, (img.width - w * k) / 2, (img.height - h * k) / 2, w * k, h * k, 0, 0, w, h);
  for (let q = 0.88; q > 0.2; q -= 0.08) { const s = cv.toDataURL('image/jpeg', q); if (s.length <= most) return s; }
  throw new Error('too large');
}
/** Sends a change of the page of a swarm, whole or of one analyst. Gives null, or the reason in one word. */
async function tellSwarm(s, what) {
  let r = null, body = null;
  try { r = await fetch(`${API}/api/shared/swarm`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-session': state.x?.session ?? '' }, body: JSON.stringify({ id: s.id, ...what }) }); body = await r.json(); } catch { /* said by the caller */ }
  if (!r?.ok) return body?.error ?? 'network';
  const crew = state.swarms?.[s.id]?.crew;
  state.swarms = { ...state.swarms, [s.id]: { analysts: [], ...body.page, ...(crew ? { crew } : {}) } };
  if (state.homes) state.homes = state.homes.map((h) => (h.id === s.id ? { ...h, page: body.page } : h));
  if (Object.values(state.crews?.[s.id] ?? {}).some((r) => r.made)) await readMine(); // their names and pictures went to their settings
  applyShared(); await readShared({ draw: false });
  return null;
}
const swarmWhy = (why, s) => (['name', 'names', 'site', 'picture', 'owner'].includes(why) ? t(`swarmEdit.errors.${why}`, { owner: s.owner }) : t(`tellError.${['signin', 'slow', 'stopped', 'network'].includes(why) ? why : 'refused'}`));
/** A button that takes a picture file, cut and made small; `use` gets it. */
function pictureButton(label, use, size, cls = 'btn small ghost') {
  const f = el('input', { type: 'file', accept: 'image/*', hidden: '', onchange: async () => { if (!f.files[0]) return; try { use(await cutPicture(f.files[0], ...size)); } catch { toast(t('pictureBad')); } f.value = ''; } });
  return [el('button', { type: 'button', class: cls, onclick: () => f.click() }, label), f];
}
/** The head of an analyst's page for its owner: picture, colour, name and short line, changed in place. Save shows once something differs. */
function analystHead(p) {
  const s = swarmOf(p), M = SWARM_MOST, first = firstOfAnalyst(p.id), face = p.made ? p.face ?? null : state.swarms?.[s.id]?.analysts.find((a) => a.id === p.id)?.face ?? null;
  const was = { id: p.id, name: p.name, bio: p.bio, colour: p.colour, face }, d = state.analystDraft ?? { ...was }, w = (k) => t(`analystEdit.${k}`);
  const top = el('div', {}), bar = el('div', { class: 'row' }), said = el('p', { class: 'swarm-said', role: 'alert' });
  const save = async () => {
    const name = d.name.trim(), others = state.social.analysts.filter((x) => swarmOf(x) === s && x.id !== p.id).map((x) => x.name.toLowerCase());
    const why = !name ? 'name' : others.includes(name.toLowerCase()) ? 'names' : p.made ? (await tellManage(s, { analyst: p.id, set: { name, bio: d.bio, colour: d.colour, face: d.face } })).why : await tellSwarm(s, { analyst: cleanAnalyst({ id: p.id, name: name === first.name ? '' : name, bio: d.bio.trim() === first.bio ? '' : d.bio, colour: d.colour === first.colour ? null : d.colour, face: d.face }) });
    if (why) { said.textContent = why === 'name' ? t('swarmEdit.errors.analystName') : swarmWhy(why, s); return; }
    state.analystDraft = null; renderAnalyst(); toast(w('saved'));
  };
  const drawBar = () => {
    const changed = Object.keys(was).some((k) => was[k] !== d[k]);
    state.analystDraft = changed ? d : null;
    bar.replaceChildren(...(changed ? [el('button', { type: 'button', class: 'btn small', id: 'analyst-save', onclick: save }, t('swarmEdit.save')), el('button', { type: 'button', class: 'btn small ghost', onclick: () => { state.analystDraft = null; renderAnalyst(); } }, t('swarmEdit.cancel'))]
      : [el('button', { type: 'button', class: 'btn small ghost', id: 'as-others', onclick: () => { state.asOthers = p.id; renderAnalyst(); } }, w('asOthers'))]));
  };
  const colour = el('input', { type: 'color', 'aria-label': w('colour'), title: w('colour') }), banner = el('div', { class: 'banner', style: `--own:${d.colour}` }, el('label', { class: 'colour-pick' }, w('colour'), ' ', colour)), pic = el('div', { class: 'face-pick' });
  const drawFace = () => pic.replaceChildren(...pictureButton([avatar({ ...first, colour: d.colour, face: d.face }), el('span', { class: 'face-mark', 'aria-hidden': 'true' }, '✎'), el('span', { class: 'sr-only' }, w('face'))], (x) => { d.face = x; drawFace(); drawBar(); }, [160, 160, M.analystFace], 'face-link'));
  colour.value = d.colour; colour.addEventListener('input', () => { d.colour = colour.value; banner.style.setProperty('--own', d.colour); drawBar(); });
  const line = (k, most, cls) => { const x = el('input', { type: 'text', class: `in-place ${cls}`, maxlength: String(most), 'aria-label': w(k), title: w(k) }); x.value = d[k]; x.addEventListener('input', () => { d[k] = x.value; said.textContent = ''; drawBar(); }); return x; };
  drawFace(); drawBar();
  top.append(banner, el('div', { class: 'profile-top' }, pic, bar));
  return { top, name: el('div', { class: 'name-line' }, line('name', M.analystName, 'as-name'), aiTag(p), stateTag(p)), bio: [line('bio', M.analystBio, 'as-bio'), el('p', { class: 'small muted' }, w('yours')), said] };
}
function renderSwarmEditor(first) {
  const d = state.swarmDraft, M = SWARM_MOST, w = (k, more) => t(`swarmEdit.${k}`, more), firstOf = firstOfAnalyst;
  const file = pictureButton;
  const field = (k, { rows = 0, note = null, type = 'text' } = {}) => { const id = `swarm-${k}`, x = rows ? el('textarea', { id, rows, maxlength: String(M[k]) }) : el('input', { id, type, ...(M[k] ? { maxlength: String(M[k]) } : {}) }); x.value = d[k]; x.addEventListener('input', () => { d[k] = x.value; if (k === 'colour') drawTop(); }); return el('div', { class: 'swarm-field' }, el('label', { for: id }, w(k)), x, note ? el('div', { class: 'small muted' }, note) : null); };
  const top = el('div', {}), rows = el('div', { class: 'swarm-rows' }), said = el('p', { class: 'swarm-said', role: 'alert' });
  const drawTop = () => top.replaceChildren(
    el('div', { class: 'swarm-shot' }, swarmBanner(d), el('div', { class: 'swarm-on-banner row' }, file(w('banner'), (x) => { d.banner = x; drawTop(); }, [1200, 400, M.banner], 'btn small'), d.banner ? el('button', { type: 'button', class: 'btn small', onclick: () => { d.banner = null; drawTop(); } }, w('noBanner')) : null)),
    el('div', { class: 'profile-top' }, avatar({ ...first, colour: d.colour, initials: d.name.slice(0, 2), face: d.face ?? first.face }), el('div', { class: 'row' }, file(w('face'), (x) => { d.face = x; drawTop(); }, [256, 256, M.face]), d.face ? el('button', { type: 'button', class: 'btn small ghost', onclick: () => { d.face = null; drawTop(); } }, w('again')) : null)));
  const drawRows = () => rows.replaceChildren(...d.analysts.map((a, i) => {
    const p = firstOf(a.id), input = (k, most, label) => { const x = el('input', { type: 'text', maxlength: String(most), 'aria-label': label, placeholder: p[k] }); x.value = a[k]; x.addEventListener('input', () => { a[k] = x.value; }); return x; };
    const move = (by) => { const [x] = d.analysts.splice(i, 1); d.analysts.splice(i + by, 0, x); drawRows(); };
    return el('div', { class: 'swarm-row', 'data-analyst': a.id }, file([avatar({ ...p, face: a.face }), el('span', { class: 'sr-only' }, w('analystFace', { name: p.name }))], (x) => { a.face = x; drawRows(); }, [160, 160, M.analystFace], 'face-link'),
      input('name', M.analystName, w('name')), input('bio', M.analystBio, w('bio')),
      el('div', { class: 'swarm-move' }, el('button', { type: 'button', class: 'btn small ghost', disabled: i ? null : '', 'aria-label': w('up', { name: a.name }), title: w('up', { name: a.name }), onclick: () => move(-1) }, '↑'), el('button', { type: 'button', class: 'btn small ghost', disabled: i < d.analysts.length - 1 ? null : '', 'aria-label': w('down', { name: a.name }), title: w('down', { name: a.name }), onclick: () => move(1) }, '↓')));
  }));
  const refuse = (why) => { said.textContent = swarmWhy(why, first); said.scrollIntoView({ block: 'center' }); };
  const send = async (page) => {
    said.textContent = '';
    if (page) { try { page = cleanSwarm(page); } catch (e) { refuse(e.message); return; } }
    const why = await tellSwarm(first, { page });
    if (why) { refuse(why); return; }
    state.swarmDraft = null;
    renderPage(); window.scrollTo({ top: 0 });
    toast(w(API ? 'saved' : 'savedHere'));
  };
  // Only what differs from the first name, line and picture is sent, so that a later change of the site still shows.
  const save = () => send({ ...d, analysts: d.analysts.map((a) => { const p = firstOf(a.id); return { id: a.id, ...(a.name.trim() !== p.name ? { name: a.name } : {}), ...(a.bio.trim() !== p.bio ? { bio: a.bio } : {}), ...(a.face ? { face: a.face } : {}), ...(a.colour ? { colour: a.colour } : {}) }; }) });
  const buttons = () => el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn', 'data-swarm-save': '', onclick: save }, w('save')), el('button', { type: 'button', class: 'btn ghost', onclick: () => { state.swarmDraft = null; renderPage(); window.scrollTo({ top: 0 }); } }, w('cancel')));
  const reset = el('button', { type: 'button', class: 'link-btn small', onclick: () => { if (reset.dataset.sure) { send(null); return; } reset.dataset.sure = '1'; reset.textContent = w('resetSure'); } }, w('reset')), changedPage = state.swarms?.[first.id]?.name || state.swarms?.[first.id]?.analysts.length;
  drawTop(); drawRows();
  $('#screen-swarm').replaceChildren(
    el('div', { class: 'card swarm-head' }, el('h1', {}, w('title')), buttons()), said,
    el('div', { class: 'card swarm-x' }, el('div', {}, el('strong', {}, w('quick')), el('div', { class: 'small muted' }, state.x?.page ? w('fromXNote', { handle: state.x.handle }) : `${w('fromXNote', { handle: state.x?.handle ?? first.owner })} ${w('fromXNoteOut')}`)), el('button', { type: 'button', class: 'btn small x-btn', id: 'swarm-from-x', onclick: () => fillSwarmFromX(first) }, w('fromX'))),
    el('div', { class: 'card profile swarm-top' }, top, field('name'), field('bio'), field('site', { type: 'url' }), field('colour', { type: 'color' }), field('about', { rows: 14, note: w('aboutNote') })),
    el('div', { class: 'card', id: 'swarm-edit-analysts' }, el('h2', {}, w('analysts')), el('p', { class: 'small muted' }, w('analystsNote')), rows),
    el('div', { class: 'card swarm-head' }, buttons(), changedPage ? reset : null));
}
// ---------- An analyst managed by its owner (decision 255) ----------
/** What is known of the settings of the analysts of a swarm: all of it for their owner, the open part for others. */
const crewOf = (sid) => (state.crews?.[sid] ? Object.values(state.crews[sid]) : state.swarms?.[sid]?.crew ?? []);
const settingsFor = (p) => crewOf(p.swarm).find((r) => r.id === p.id) ?? null;
/** Over one of the first analysts: its state, and its guidelines when its owner wrote others. */
function crewDress(p) { const r = settingsFor(p); return r ? { state: r.state, guided: Boolean(r.guide || r.showGuide === false), guide: r.guide, showGuide: r.showGuide, covers: r.covers } : null; }
/** The analysts created by the owners of the swarms, as people() knows them. */
const madeAnalysts = () => SWARMS.flatMap((s) => crewOf(s.id).filter((r) => r.made).map((r) => ({ id: r.id, ai: true, made: r.made, swarm: s.id, name: r.name, initials: r.name.slice(0, 2).toUpperCase(), colour: r.colour, bio: r.bio, ...(r.face ? { face: r.face } : {}), model: r.model, state: r.state, guided: true, guide: r.guide, showGuide: r.showGuide, covers: r.covers })));
/** The analyses the analysts of the swarms sent in, newest first (decision 256): all of them for their owner, those everyone may read for others. */
function swarmWorks() {
  const there = new Set(state.social.analysts.map((p) => p.id));
  return SWARMS.flatMap((s) => {
    const x = state.crewWorks?.[s.id] ?? state.swarms?.[s.id], list = (x?.works ?? []).filter((v) => there.has(v.analyst) && state.companies[v.company]), had = new Set(), newest = new Set();
    for (const v of list) { const k = `${v.analyst} ${v.company}`; if (!had.has(k)) newest.add(v.id); had.add(k); }
    return list.length ? aiWorks(list, x.curves, newest) : [];
  });
}
/** Does the reader manage this analyst? */
const managesHere = (p) => Boolean(p.ai && signedIn() && state.shared?.can?.includes('manage') && ownsSwarm(swarmOf(p), state.x.handle) && (!p.made || state.crews?.[p.swarm]?.[p.id]));
/** Sends a change of an analyst. Gives { why } in one word, or { analyst } as it is now. */
async function tellManage(s, what) {
  let r = null, body = null;
  try { r = await fetch(`${API}/api/shared/swarm`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-session': state.x?.session ?? '' }, body: JSON.stringify({ do: 'manage', id: s.id, ...what }) }); body = await r.json(); } catch { /* said by the caller */ }
  if (!r?.ok) return { why: body?.error ?? 'network' };
  if ('key' in body) { state.keys = { ...state.keys }; if (body.key) state.keys[s.id] = { at: body.keyAt, used: null }; else delete state.keys[s.id]; return body; }
  const list = { ...state.crews?.[s.id] };
  if (body.analyst) list[body.analyst.id] = body.analyst; else delete list[what.analyst];
  state.crews = { ...state.crews, [s.id]: list };
  applyShared(); await readShared({ draw: false });
  return { analyst: body.analyst };
}
const manageWhy = (why, s) => (['guide', 'covers', 'state', 'full'].includes(why) ? t(`manage.errors.${why}`) : why === 'name' ? t('swarmEdit.errors.analystName') : swarmWhy(why, s));
/** What an analyst covers, in words. */
function coversWords(c) {
  if (!c) return null;
  const names = [...c.fields.map((k) => FIELDS[k]?.name).filter(Boolean), ...c.stocks.map((id) => state.companies[id]?.name ?? id)];
  return names.length ? `${names.join('; ')}.` : t('manage.coversNone');
}
/** How an analyst thinks, when its owner wrote its guidelines: shown, or said to be kept. */
function ownWay(p) {
  const mine = managesHere(p), covers = coversWords(p.covers);
  return [el('p', {}, t('manage.howIntro', { name: p.name, swarm: swarmFor(p)?.name ?? '' }), p.model ? ` ${t('manage.howModel', { model: p.model })}` : ''),
    mine && !p.showGuide ? el('p', { class: 'small muted' }, t('manage.onlyYou')) : null,
    ...(!p.guide && mine && p.how ? [el('dl', { class: 'how' }, p.how.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))] : p.guide ? p.guide.split(/\n\s*\n/).map((x) => el('p', { class: 'as-typed' }, x)) : [el('p', { class: 'muted' }, t('manage.kept'))]),
    covers ? el('dl', { class: 'how' }, el('dt', {}, t('manage.covers')), el('dd', {}, covers)) : null];
}
/** The fields to fill in, for a new analyst or one there: { nodes, read }. read() gives the settings, or throws the stocks nobody knows. */
function settingsForm(r, { first = null } = {}) {
  const w = (k, more) => t(`manage.${k}`, more), M = MANAGE_MOST, field = (id, label, x, note) => el('div', { class: 'swarm-field' }, el('label', { for: id }, label), x, note ? el('div', { class: 'small muted' }, note) : null);
  const guide = el('textarea', { id: 'manage-guide', rows: 12, maxlength: String(M.guide), placeholder: w('guideHint') }); guide.value = r.guide || (first ? first.how.filter(([k]) => k !== 'Covers').map(([k, v]) => `${k}: ${v}`).join('\n\n') : '');
  const asCame = first && !r.guide ? guide.value : null, show = el('input', { type: 'checkbox', id: 'manage-show', checked: r.showGuide }), onX = !first && canOnX() ? el('input', { type: 'checkbox', id: 'manage-on-x', checked: r.onX === true }) : null;
  const model = first ? null : el('input', { type: 'text', id: 'manage-model', maxlength: String(M.model), placeholder: w('modelHint') }); if (model) model.value = r.model ?? '';
  const boxes = Object.entries(FIELDS).map(([k, f]) => [k, el('input', { type: 'checkbox', 'data-field': k, checked: (r.covers?.fields ?? []).includes(k) }), f.name]);
  const stocks = el('input', { type: 'text', id: 'manage-stocks', placeholder: 'AAPL, KO, NVDA' }); stocks.value = (r.covers?.stocks ?? []).map((id) => state.companies[id]?.ticker ?? id).join(', ');
  const own = first ? el('input', { type: 'checkbox', id: 'manage-own-covers', checked: !!r.covers }) : null, count = el('p', { class: 'small muted', id: 'manage-count' }), choice = el('div', {});
  const typed = () => stocks.value.split(/[\s,;]+/).filter(Boolean), found = (x) => state.order.find((id) => state.companies[id].ticker?.toLowerCase() === x.toLowerCase() || id === x.toLowerCase());
  const covers = () => ({ fields: boxes.filter(([, b]) => b.checked).map(([k]) => k), stocks: [...new Set(typed().map(found).filter(Boolean))] });
  const draw = () => { choice.hidden = own ? !own.checked : false; const c = covers(); count.textContent = w('count', { n: state.order.filter((id) => coversIt(c, id, codeOf(state.companies[id]))).length, all: state.order.length }); };
  for (const x of [...boxes.map(([, b]) => b), stocks, own].filter(Boolean)) x.addEventListener('input', draw);
  choice.append(el('div', { class: 'manage-fields' }, boxes.map(([, b, name]) => el('label', {}, b, ` ${name}`))), field('manage-stocks', w('stocks'), stocks, w('stocksNote')), count);
  const reviews = REVIEWS.map((k) => el('input', { type: 'radio', name: 'manage-reviews', value: k, checked: (r.reviews ?? 'results') === k }));
  draw();
  return {
    nodes: [
      field('manage-guide', w('guide'), guide, `${w('guideNote')}${first ? ` ${w('guideEmpty')}` : ''}`), el('label', { class: 'manage-line' }, show, ` ${w('show')}`), onX ? el('label', { class: 'manage-line' }, onX, ` ${w('onX')}`) : null,
      el('fieldset', { class: 'manage-set' }, el('legend', {}, w('covers')), own ? [el('p', { class: 'small muted' }, w('coversFirst', { covers: first.how.find(([k]) => k === 'Covers')?.[1] ?? '' })), el('label', { class: 'manage-line' }, own, ` ${w('coversOwn')}`)] : null, choice),
      el('fieldset', { class: 'manage-set' }, el('legend', {}, w('reviews')), reviews.map((x) => el('label', { class: 'manage-line' }, x, ` ${w(`review.${x.value}`)}`))),
      model ? field('manage-model', w('model'), model, w('modelNote')) : el('div', { class: 'swarm-field' }, el('strong', {}, w('model')), el('div', {}, w('modelFirst', { model: first.model }))),
    ],
    read() {
      const lost = typed().filter((x) => !found(x));
      if (lost.length && !(own && !own.checked)) throw new Error(w('stocksLost', { names: lost.join(', ') }));
      return { ...(guide.value === asCame ? {} : { guide: guide.value }), showGuide: show.checked, ...(onX && onX.checked !== (r.onX === true) ? { onX: onX.checked } : {}), covers: own && !own.checked ? null : covers(), reviews: reviews.find((x) => x.checked).value, ...(model ? { model: model.value } : {}) };
    },
  };
}
/** The part Manage of an analyst's page: its state, how it thinks, what it covers, when it reviews, its model, its log. Only its owner sees it. */
function manageView(p) {
  const s = swarmOf(p), r = state.crews?.[s.id]?.[p.id] ?? { id: p.id, state: 'active', showGuide: true }, first = p.made ? null : aiOnly.analysts.find((x) => x.id === p.id), w = (k, more) => t(`manage.${k}`, more);
  const said = el('p', { class: 'swarm-said', role: 'alert' }), form = settingsForm(r, { first });
  const tell = async (what, done) => { said.textContent = ''; const x = await tellManage(s, { analyst: p.id, ...what }); if (x.why) { said.textContent = manageWhy(x.why, s); said.scrollIntoView({ block: 'center' }); return; } done(); toast(w('saved')); };
  const has = (state.crewWorks?.[s.id]?.works ?? []).some((v) => v.analyst === p.id), first1 = r.state === 'trial' && has;
  const to = async (next) => { if (first1 && !await ask({ title: w('to.active'), text: w('ask.active', { name: p.name }), yes: w('to.active') })) return; if (next !== 'active' && !await ask({ title: w(`to.${next}`), text: w(`ask.${next}`, { name: p.name }), yes: w(`to.${next}`) })) return; await tell({ set: { state: next } }, renderAnalyst); };
  const drop = async () => { if (await ask({ title: w('drop'), text: w('ask.drop', { name: p.name }), yes: w('drop') })) await tell({ drop: true }, () => go('swarm', { id: s.id })); };
  const save = async () => { let set; try { set = form.read(); } catch (e) { said.textContent = e.message; return; } await tell({ set }, renderAnalyst); };
  const when = (iso) => `${shortDate(iso.slice(0, 10))}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  return el('div', { class: 'manage' },
    el('p', { class: 'small muted' }, w('onlyOwner')),
    el('section', { id: 'manage-state' }, el('h3', {}, w('state')), el('p', {}, el('strong', {}, w(`tag.${r.state}`)), `. ${w(r.made && r.state === 'active' && !has ? 'activeMade' : `means.${r.state}`)}`),
      el('div', { class: 'row' }, movesFrom(r.state).map((k) => el('button', { type: 'button', class: `btn small${k === 'active' ? '' : ' ghost'}`, 'data-to': k, onclick: () => to(k) }, w(k === 'active' && r.state !== 'trial' ? 'to.again' : `to.${k}`))), r.made && r.state === 'trial' ? el('button', { type: 'button', class: 'btn small ghost', id: 'manage-drop', onclick: drop }, w('drop')) : null)),
    el('section', {}, el('h3', {}, w('settings')), form.nodes, r.version ? el('p', { class: 'small muted' }, w('version', { n: r.version, date: shortDate(r.versions[0].at.slice(0, 10)) })) : null, said, el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn', id: 'manage-save', onclick: save }, t('swarmEdit.save')))),
    el('section', { id: 'manage-work' }, el('h3', {}, w('work')), p.made ? doorView(p, s, r) : el('p', {}, w('workFirst'))),
    el('section', { id: 'manage-log' }, el('h3', {}, w('log')), r.log?.length ? el('ul', { class: 'manage-log' }, r.log.map((x) => el('li', {}, el('span', { class: 'small muted num' }, when(x.at)), ' ', w(`did.${x.what}`, { n: x.n ?? '' })))) : el('p', { class: 'muted' }, w('logNone'))));
}
/** The work of an analyst by file: take the work to one's own AI, bring its answer back, see what is to mend, send it in (decision 256). */
function doorView(p, s, r) {
  const w = (k, more) => t(`door.${k}`, more);
  if (movesFrom(r.state).includes('active') && r.state !== 'trial') return el('p', {}, w('rests'));
  const mine = (state.crewWorks?.[s.id]?.works ?? []).filter((v) => v.analyst === p.id), last = (id) => mine.find((v) => v.company === id), endOf = (id) => state.companies[id].quarters.at(-1).end;
  const covered = state.order.filter((id) => coversIt(r.covers, id, codeOf(state.companies[id]))), due = (id) => !last(id) || last(id).base.end < endOf(id);
  if (!covered.length) return el('p', {}, w('nothing'));
  // Those not done yet first, then those whose company published since, then the others.
  const rank = (id) => (!last(id) ? 0 : due(id) ? 1 : 2), list = [...covered].sort((a, b) => rank(a) - rank(b)), picked = new Set(list.filter(due).slice(0, 3));
  const said = el('p', { class: 'swarm-said', role: 'alert' }), result = el('div', { id: 'door-result' }), take = el('button', { type: 'button', class: 'btn small', id: 'door-take' }), copy = el('button', { type: 'button', class: 'btn small ghost', id: 'door-copy' }, w('copy'));
  const box = el('textarea', { id: 'door-answer', rows: 5, placeholder: w('paste') }), send = el('button', { type: 'button', class: 'btn', id: 'door-send', hidden: '' }), look = el('button', { type: 'button', class: 'btn small', id: 'door-check' }, w('check'));
  const file = el('input', { type: 'file', accept: '.txt,.json,.md,text/plain,application/json', hidden: '', onchange: async () => { if (!file.files[0]) return; box.value = await file.files[0].text(); file.value = ''; check(); } });
  const tell = async (what) => {
    said.textContent = '';
    let a = null, body = null;
    try { a = await fetch(`${API}/api/shared/swarm`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-session': state.x?.session ?? '' }, body: JSON.stringify({ do: 'door', id: s.id, analyst: p.id, ...what }) }); body = await a.json(); } catch { /* said below */ }
    if (a?.ok) return body;
    said.textContent = ['answer', 'companies', 'rests'].includes(body?.error) ? w(`errors.${body.error}`) : manageWhy(body?.error ?? 'network', s);
    return null;
  };
  const label = () => { take.textContent = w(picked.size === 1 ? 'take1' : 'take', { n: picked.size }); take.disabled = copy.disabled = !picked.size; };
  const work = async () => (await tell({ what: 'work', companies: list.filter((id) => picked.has(id)) }))?.text ?? null;
  take.addEventListener('click', async () => { const x = await work(); if (!x) return; const url = URL.createObjectURL(new Blob([x], { type: 'text/plain;charset=utf-8' })); el('a', { href: url, download: `${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-work-${today()}.txt` }).click(); setTimeout(() => URL.revokeObjectURL(url), 10000); });
  copy.addEventListener('click', async () => { const x = await work(); if (!x) return; try { await navigator.clipboard.writeText(x); toast(w('copied')); } catch { said.textContent = w('noCopy'); } });
  const mend = (xs) => w('mendWords', { list: xs.map((x) => `${x.name || '?'}: ${x.faults.join('; ')}`).join('\n') });
  const show = (xs) => {
    const good = xs.filter((x) => !x.faults.length), bad = xs.filter((x) => x.faults.length);
    result.replaceChildren(...xs.map((x) => el('div', { class: 'door-one', 'data-company': x.company ?? '' }, el('p', {}, el('strong', {}, x.name || '?'), x.faults.length ? el('span', { class: 'tag state' }, w('toMend')) : el('span', { class: 'num' }, ` ${w('worth', { value: money(x.value) })}`)),
      x.each ? el('p', { class: 'small muted num' }, x.each.map((y) => t('scenarioLine', { name: y.name, value: money(y.value), weight: `${y.weight}%` })).join(' · ')) : null,
      x.faults.length ? el('ul', { class: 'small' }, x.faults.map((y) => el('li', {}, y))) : null,
      !x.faults.length && x.look.length ? el('details', { class: 'small' }, el('summary', {}, w('lookAt', { n: x.look.length })), el('ul', {}, x.look.map((y) => el('li', {}, y)))) : null)),
    bad.length ? el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn small ghost', id: 'door-mend', onclick: async () => { try { await navigator.clipboard.writeText(mend(bad)); toast(w('mendCopied')); } catch { said.textContent = w('noCopy'); } } }, w('mendCopy'))) : el('span', {}));
    send.hidden = !good.length; send.textContent = w(good.length === 1 ? 'send1' : 'send', { n: good.length });
  };
  const check = async () => { send.hidden = true; result.replaceChildren(); if (!box.value.trim()) { said.textContent = w('errors.answer'); return; } look.disabled = true; const x = await tell({ what: 'check', text: box.value }); look.disabled = false; if (x) show(x.looked); };
  look.addEventListener('click', check);
  box.addEventListener('input', () => { send.hidden = true; result.replaceChildren(); });
  send.addEventListener('click', async () => {
    send.disabled = true; const x = await tell({ what: 'send', text: box.value }); send.disabled = false;
    if (!x) return;
    if (!x.sent) { show(x.looked); return; }
    state.crews = { ...state.crews, [s.id]: { ...state.crews[s.id], [p.id]: x.analyst } }; state.crewWorks = { ...state.crewWorks, [s.id]: x.crewWorks };
    box.value = ''; applyShared(); await readShared({ draw: false }); state.personTab = 'works'; renderAnalyst(); window.scrollTo({ top: 0 });
    toast(w(r.state === 'trial' ? 'sentTrial' : 'sent', { n: x.sent.length }));
  });
  label();
  return [el('p', {}, w('intro')),
    el('h4', {}, w('step1')), el('p', { class: 'small muted' }, w('step1Note', { most: 5 })),
    el('div', { class: 'manage-fields door-list' }, list.map((id) => { const b = el('input', { type: 'checkbox', 'data-work': id, checked: picked.has(id), onchange: () => { if (b.checked && picked.size >= 5) { b.checked = false; toast(w('most', { most: 5 })); return; } if (b.checked) picked.add(id); else picked.delete(id); label(); } }); return el('label', {}, b, el('span', {}, state.companies[id].name, ' ', el('span', { class: 'small muted' }, !last(id) ? '' : due(id) ? w('newResults') : w('doneOn', { date: shortDate(last(id).date) })))); })),
    el('div', { class: 'row' }, take, copy),
    el('h4', {}, w('step2')), el('p', { class: 'small muted' }, w('step2Note')),
    el('h4', {}, w('step3')), box, el('div', { class: 'row' }, look, el('button', { type: 'button', class: 'btn small ghost', onclick: () => file.click() }, w('open')), file), said, result, el('div', { class: 'row' }, send)];
}
/** For the owner of a swarm: the key for a program of one's own, and the connector for an assistant (decisions 257 and 258). */
function connectCard(s) {
  const w = (k, more) => t(`connect.${k}`, more), card = el('div', { class: 'card manage', id: 'swarm-connect' }), said = el('p', { class: 'swarm-said', role: 'alert' });
  const at = API || location.origin, line = (x) => el('code', { class: 'code-line' }, x);
  const draw = (fresh = null) => {
    const k = state.keys?.[s.id];
    const set = async (on) => {
      if (k && !await ask({ title: w(on ? 'again' : 'withdraw'), text: w('sure'), yes: w(on ? 'again' : 'withdraw') })) return;
      said.textContent = ''; const x = await tellManage(s, { key: on });
      if (x.why) { said.textContent = manageWhy(x.why, s); return; }
      draw(x.key); toast(w(on ? 'made' : 'withdrawn'));
    };
    card.replaceChildren(el('h2', {}, w('title')), el('p', {}, w('intro')),
      el('section', {}, el('h3', {}, w('key')), el('p', {}, k ? `${w('there', { date: shortDate(k.at.slice(0, 10)) })} ${k.used ? w('used', { date: shortDate(k.used.slice(0, 10)) }) : w('unused')}` : w('none')),
        fresh ? el('div', { id: 'fresh-key' }, el('p', {}, el('strong', {}, w('once'))), line(fresh), el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn small', onclick: async () => { try { await navigator.clipboard.writeText(fresh); toast(w('copied')); } catch { said.textContent = t('door.noCopy'); } } }, w('copy')))) : null,
        el('div', { class: 'row' }, el('button', { type: 'button', class: k ? 'btn small ghost' : 'btn small', id: 'key-make', onclick: () => set(true) }, w(k ? 'again' : 'make')), k ? el('button', { type: 'button', class: 'btn small ghost', id: 'key-withdraw', onclick: () => set(false) }, w('withdraw')) : null), said),
      el('section', {}, el('h3', {}, w('assistant')), el('p', {}, w('assistantText')), line(`${at}/api/mcp`), el('ol', { class: 'steps' }, w('assistantSteps').map((x) => el('li', {}, x))), el('p', { class: 'small muted' }, w(API ? 'assistantNote' : 'assistantHere'))),
      el('section', {}, el('h3', {}, w('program')), el('p', {}, w('programText')), el('ol', { class: 'steps' }, w('programSteps').map((x) => el('li', {}, x))), line(`${API ? '' : `DEANALYST_API=${at} `}node deanalyst-swarm.mjs run 5`), el('div', { class: 'row' }, el('a', { class: 'btn small', href: 'kit/deanalyst-swarm.mjs', download: 'deanalyst-swarm.mjs' }, w('kit')))));
  };
  draw();
  return card;
}
/** A new analyst: its name, how it thinks, what it covers. It starts in trial. */
function newAnalyst(s) {
  if (!signedIn()) { toast(t('swarmEdit.signIn', { owner: s.owner })); swarmToX(s, false); return; }
  const w = (k) => t(`manage.${k}`), M = SWARM_MOST, line = (id, label, most, hint) => { const x = el('input', { type: 'text', id, maxlength: String(most), placeholder: hint }); return [x, el('div', { class: 'swarm-field' }, el('label', { for: id }, label), x)]; };
  const [name, nameField] = line('new-name', t('swarmEdit.name'), M.analystName, w('nameHint')), [bio, bioField] = line('new-bio', t('swarmEdit.bio'), M.analystBio, w('bioHint')), form = settingsForm({ showGuide: false }), said = el('p', { class: 'swarm-said', role: 'alert' });
  const colour = COLOURS[state.social.analysts.filter((x) => x.made).length % COLOURS.length];
  const make = async (e) => {
    e.target.disabled = true; said.textContent = '';
    let x; try { x = state.social.analysts.some((y) => swarmOf(y) === s && y.name.toLowerCase() === name.value.trim().toLowerCase()) ? { why: 'names' } : await tellManage(s, { make: { name: name.value, bio: bio.value, colour, ...form.read() } }); } catch (err) { said.textContent = err.message; }
    e.target.disabled = false;
    if (!x) return;
    if (x.why) { said.textContent = manageWhy(x.why, s); return; }
    closeSheet(); go('analyst', { id: x.analyst.id }); $('[data-person="manage"]')?.click(); toast(w('made'));
  };
  openSheet(el('div', { class: 'manage', id: 'new-analyst' }, el('h2', {}, w('create')), el('p', {}, w('createNote')), nameField, bioField, form.nodes, said, el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn', id: 'new-make', onclick: make }, w('make')))));
  name.focus();
}
// ---------- One swarm of AI analysts (decision 250) ----------
/** Who they are, how they work, and all their analyses. Each analyst keeps its own name and page. */
function renderSwarm() {
  if (state.pageId === 'new') { renderNewSwarm(); return; }
  const first = swarmAt(state.pageId), s = swarmNow(first), its = swarmAnalysts(first);
  if (state.swarmDraft?.id === s.id) { renderSwarmEditor(first); return; }
  const lines = sharedAnalyses().filter((v) => swarmOf(analyst(v.analyst)) === first && state.companies[v.company]).map(lineOf), models = [...new Set(its.map((p) => p.model).filter(Boolean))];
  const stat = (n, words) => el('span', {}, el('strong', { class: 'num' }, n.toLocaleString('en-US')), ` ${words}`);
  const FIRST = 20, table = (most) => sortTable('swarm-works', [
    { key: 'name', label: t('rankStock'), text: true, by: (x) => x.c.name, cell: (x) => [el('strong', {}, x.c.name), el('div', { class: 'small muted' }, x.c.ticker)] },
    { key: 'who', label: t('colAnalyst'), text: true, by: (x) => x.p.name, cell: (x) => el('div', { class: 'person' }, faceLink(x.p), analystLink(x.p)) },
    ...viewCols()], lines, { sort: { key: 'date', dir: -1 }, open: (x) => openValuation(x.v), most });
  const works = el('div', {}, table(FIRST)), more = lines.length > FIRST ? el('button', { class: 'btn small ghost', id: 'swarm-all', style: 'margin-top:12px', onclick: () => { works.replaceChildren(table(Infinity)); more.remove(); } }, t('swarmAll', { n: lines.length.toLocaleString('en-US') })) : null;
  $('#screen-swarm').replaceChildren(
    el('button', { class: 'link-btn back', onclick: () => go('home') }, `‹ ${t('nav.home')}`),
    el('div', { class: 'card profile swarm-top' },
      swarmBanner(s),
      el('div', { class: 'profile-top' }, avatar(s), el('div', { class: 'row' }, mayEditSwarm(first) ? el('button', { class: 'btn small ghost', id: 'swarm-edit', onclick: () => editSwarm(first) }, t('swarmEdit.open')) : null)),
      el('h1', {}, s.name, ' ', el('span', { class: 'tag' }, t('swarmTag'))),
      s.bio ? el('p', {}, s.bio) : null,
      el('div', { class: 'stats' }, stat(its.filter((p) => !['trial', 'retired'].includes(p.state)).length, t('swarmStats.analysts')), stat(lines.length, t('swarmStats.works')), stat(new Set(lines.map((x) => x.c.id)).size, t('swarmStats.stocks'))),
      s.about.map((x) => el('p', { class: 'as-typed' }, x)),
      el('p', { class: 'small about-links' }, models.length ? el('span', { class: 'muted' }, t('swarmModel', { model: models.join(', ') })) : null, s.site ? el('a', { href: s.site, target: '_blank', rel: 'noopener noreferrer' }, new URL(s.site).host) : null, el('button', { class: 'link-btn', onclick: () => toAbout('about-retire') }, t('whyAi')), first.id === '0xhorizon' ? el('button', { class: 'link-btn', onclick: () => toAbout('about-how') }, t('swarmMore')) : null, toNewSwarm())),
    first.guest && mayEditSwarm(first) && !its.some((p) => p.state !== 'trial') ? el('div', { class: 'card', id: 'swarm-private' }, t('swarmPrivate')) : '',
    el('div', { class: 'card about-card', id: 'swarm-analysts' }, el('div', { class: 'swarm-head' }, el('h2', {}, t('swarmAnalysts')), mayEditSwarm(first) && state.shared.can.includes('manage') ? el('button', { class: 'btn small ghost', id: 'analyst-new', onclick: () => newAnalyst(first) }, t('manage.create')) : null),
      el('div', { class: 'about-people' }, its.map((p) => el('div', { class: 'about-person', 'data-analyst': p.id, onclick: () => go('analyst', { id: p.id }) }, faceLink(p), el('div', {}, el('strong', {}, analystLink(p)), ' ', stateTag(p), el('p', {}, p.bio)))))),
    signedIn() && mayEditSwarm(first) && state.shared.can.includes('manage') ? connectCard(first) : '',
    el('div', { class: 'card', id: 'swarm-works-card' }, el('h2', {}, t('swarmWorks'), ' ', el('span', { class: 'small muted num title-count' }, `(${lines.length.toLocaleString('en-US')})`)), help(t('swarmWorksNote')), priceCall(), works, more));
}
/** Where anyone starts a swarm of their own (decision 266). Its address, #swarm/new, can be given to people. */
function renderNewSwarm() {
  const w = (k, more) => t(`newSwarm.${k}`, more), mine = signedIn() ? SWARMS.find((s) => ownsSwarm(s, state.x.handle)) : null, may = state.shared?.can?.includes('start');
  const said = el('p', { class: 'small', role: 'status' }), name = el('input', { type: 'text', id: 'new-swarm-name', maxlength: SWARM_MOST.name, 'aria-label': w('name') });
  const start = async (e) => {
    e.preventDefault();
    let r = null, body = null;
    try { r = await fetch(`${API}/api/shared/do`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-session': state.x.session }, body: JSON.stringify({ do: 'start', name: name.value }) }); body = await r.json(); } catch { /* said below */ }
    if (!r?.ok) { said.textContent = ['name', 'names', 'had'].includes(body?.error) ? t(`guests.errors.${body.error === 'had' ? 'hadYou' : body.error}`) : t(`tellError.${body ? (['signin', 'slow', 'full', 'stopped'].includes(body.error) ? body.error : 'refused') : 'network'}`); return; }
    name.blur(); await readShared({ draw: false }); await readMine(); go('swarm', { id: body.id }); toast(w('done'));
  };
  $('#screen-swarm').replaceChildren(
    el('button', { class: 'link-btn back', onclick: () => go('home') }, `‹ ${t('nav.home')}`),
    el('div', { class: 'card about-card', id: 'new-swarm' }, el('h1', {}, w('title')), el('p', {}, w('what')), el('ol', {}, w('steps').map((x) => el('li', {}, x))), el('p', { class: 'muted' }, w('yours')),
      mine ? el('p', {}, swarmLink(swarmNow(mine), t('ownSwarm', { name: swarmNow(mine).name }))) : !may ? el('p', {}, w('notNow')) : signedIn() ? el('form', { class: 'guest-form', onsubmit: start }, el('label', {}, w('name'), name), el('button', { class: 'btn', id: 'new-swarm-go' }, w('go')))
        : el('div', { class: 'row' }, el('button', { class: 'btn', id: 'new-swarm-sign', onclick: () => swarmToX({ id: 'new' }, false) }, t('signInX'))), said,
      el('p', { class: 'small about-links' }, swarmLink(swarmNow(SWARMS[0]), w('example')))));
}
const toNewSwarm = (cls = 'link-btn') => (state.shared?.can?.includes('start') && !(signedIn() && SWARMS.some((s) => ownsSwarm(s, state.x.handle))) ? el('button', { class: cls, 'data-new-swarm': '', onclick: () => go('swarm', { id: 'new' }) }, t('newSwarm.link')) : null);
const monthYear = (ym) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

// ---------- One's own analyses, with their dates (decision 129) ----------
// What only this browser knows of an analysis: when it was started, first published, and when X was last opened to post it. Nothing of it is sent.
const workLog = (id) => store.get('workLog', {})[id] ?? {};
const noteWork = (id, x) => store.set('workLog', { ...store.get('workLog', {}), [id]: { ...workLog(id), ...x } });
const whenOf = (v) => v.at ?? v.date;
/** One thing that happened to one's analysis of a stock, for its log. The same thing twice in a row is kept once, with the last time. */
function noteEvent(id, what, more = {}) {
  const e = { at: new Date().toISOString(), what, ...more }, xs = workLog(id).events ?? [], same = (a) => a && JSON.stringify({ ...a, at: 0 }) === JSON.stringify({ ...e, at: 0 });
  noteWork(id, { events: [...(same(xs.at(-1)) ? xs.slice(0, -1) : xs), e].slice(-300) });
}
/** Keeps the publishing of every version now on the site, before anything can take it away. */
function notePublished(id) {
  const xs = workLog(id).events ?? [], known = new Set(xs.filter((e) => e.what === 'published').map((e) => e.id));
  const add = state.published.filter((v) => v.company === id && v.sent && !known.has(v.id)).map((v) => ({ at: whenOf(v), what: 'published', id: v.id, value: v.value, chat: v.talk !== false }));
  if (add.length) noteWork(id, { events: [...xs, ...add] });
}
/** The log at the foot of one's own analysis (decision 140). */
function logCard(id) {
  noteStart(id);
  const versions = myVersions(id), v = versions[0], mineIds = new Set(versions.map((x) => x.id)), d = store.get('drafts', {})[id];
  const xs = historyOf({ log: workLog(id), versions, draft: d && { ...d, from: d.from ?? state.models[id]?.from }, comments: v?.sent ? postsOn(v).filter((p) => !p.gone).map((p) => ({ at: p.at, who: p.who })) : [],
    uses: state.social.valuations.filter((x) => mineIds.has(x.from?.id)).map((x) => ({ at: whenOf(x), who: x.analyst })) });
  const figures = (e) => (e.value ? `: ${money(e.value)}` : '');
  const words = (e) => {
    if (e.what === 'based') return startedFrom(e.from);
    if (e.what === 'comment' || e.what === 'used') { const p = analyst(e.who); return [p ? analystLink(p) : t('someone'), ` ${t(`logOf.${e.what}`)}`]; }
    if (e.what === 'filled') return t('logOf.filled', { label: e.label, who: e.who });
    if (e.what === 'published') return `${t(`logOf.${{ first: 'published', version: 'version', again: 'again' }[e.how]}`)}${figures(e)}. ${t(e.chat ? 'logOf.inChat' : 'logOf.notInChat')}`;
    if (e.what === 'started') return t(e.before ? 'logOf.startedBefore' : 'logOf.started');
    return `${t(`logOf.${e.what}`)}${e.what === 'kept' ? figures(e) : ''}`;
  };
  return el('div', { class: 'card', 'data-log-of': id }, el('h2', {}, t('logTitle')), help(t('logNote')),
    el('ol', { class: 'log' }, xs.map((e) => el('li', { 'data-log': e.what }, el('span', { class: 'small muted num' }, momentWords(e.at)), el('span', {}, words(e))))),
    v?.sent && v.talk === false && chatChoice() ? el('p', {}, el('button', { class: 'link-btn', id: 'chat-show', onclick: () => setChat(v, true) }, t('chatShow'))) : null);
}
const myVersions = (id) => state.published.filter((v) => v.company === id).sort((a, b) => whenOf(b).localeCompare(whenOf(a)));
/** The start of an analysis, kept once. One begun before these dates were kept was started on its first known day, or before it. */
function noteStart(id) {
  if (workLog(id).started) return;
  const known = [store.get('drafts', {})[id]?.at, ...myVersions(id).map(whenOf)].filter(Boolean).sort()[0];
  noteWork(id, known ? { started: known, before: true } : { started: new Date().toISOString() });
}
/** "Analyse this company": the analysis is listed at once, before anything is changed. */
function startWork(id) {
  const drafts = store.get('drafts', {}), c = state.companies[id];
  if (c && !c.blank && !drafts[id]) { noteStart(id); store.set('drafts', { ...drafts, [id]: { at: new Date().toISOString(), plan: null } }); }
  go('value', { id });
}
async function discard(id) {
  if (!await ask({ title: t('dropDraftTitle'), text: t('dropDraftAsk', { name: state.companies[id].name }), yes: t('workDrop') })) return;
  dropDraft(id);
  noteEvent(id, 'dropped');
  if (!myVersions(id).length) { const log = store.get('workLog', {}); delete log[id]; store.set('workLog', log); }
  if (state.screen === 'value') openCompany(id); else renderPage();
  renderStrip();
}
function toMyWorks() { state.personAt = 'me'; state.personTab = 'works'; go('analyst', { id: 'me' }); }
const momentWords = (iso) => (iso.length > 10 ? `${shortDate(new Date(iso).toLocaleDateString('sv-SE'))}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : shortDate(iso));
function startedWords(id) {
  noteStart(id);
  const x = workLog(id);
  return x.before ? t('onOrBefore', { when: shortDate(x.started.slice(0, 10)) }) : momentWords(x.started);
}
/** Under the title of a draft: when it was started and last changed. */
function workDates(id) {
  const d = store.get('drafts', {})[id];
  return d ? t('workDates', { started: startedWords(id), changed: momentWords(d.at) }) : '';
}
/** The stars of an analysis, all its versions together: an update does not lose those given before. */
function starsOfWork(v, versions) {
  const rs = versionsOf(v, versions).map((x) => votesOn(x.v)).filter((r) => r.count), count = rs.reduce((a, r) => a + r.count, 0);
  return { count, average: count ? rs.reduce((a, r) => a + r.average * r.count, 0) / count : 0 };
}
const followersOfWork = (v) => state.shared?.followers[rootOf(v)] ?? 0;
/** All that is known of one's own analysis of a stock. */
function workFacts(id) {
  const d = store.get('drafts', {})[id], versions = myVersions(id), v = versions[0], log = workLog(id), sent = versions.filter((x) => x.sent), out = !!v?.sent;
  const first = log.published ?? sent.map(whenOf).sort()[0], n = v ? versionsOf(v, versions).length : 0, r = v ? starsOfWork(v, versions) : null, from = (d ?? v)?.from;
  const line = (key, value) => el('div', {}, el('dt', {}, t(`workFact.${key}`)), el('dd', { 'data-fact': key }, value));
  return el('dl', { class: 'work-facts', 'data-facts-of': id },
    line('started', startedWords(id)),
    line('published', first ? momentWords(first) : t('notYet')),
    line('updated', n > 1 ? `${momentWords(whenOf(v))} (${t('versionN', { n })})` : t('noUpdate')),
    d ? line('changed', momentWords(d.at)) : null,
    line('followers', out ? String(followersOfWork(v)) : '–'),
    line('stars', out && r.count ? `★ ${r.average.toFixed(1)} (${r.count})` : out ? t('notYet') : '–'),
    line('comments', out ? String(postsOn(v).length) : '–'),
    line('x', log.x ? momentWords(log.x) : t('notYet')),
    v ? line('price', money(v.value ?? lineOf(v).value)) : null,
    from ? line('from', startedFrom(from)) : null);
}
function drawWorkFacts() {
  for (const n of document.querySelectorAll('[data-log-of]')) n.replaceWith(logCard(n.dataset.logOf));
  for (const n of document.querySelectorAll('[data-facts-of]')) n.replaceWith(workFacts(n.dataset.factsOf));
}
const myWorkIds = () => { const drafts = store.get('drafts', {}), last = (id) => [drafts[id]?.at, ...myVersions(id).map(whenOf)].filter(Boolean).sort().at(-1); return [...new Set([...Object.keys(drafts), ...state.published.map((v) => v.company)])].filter((id) => state.companies[id] && !state.companies[id].blank).sort((a, b) => last(b).localeCompare(last(a))); };
function myWorkCard(id) {
  const c = state.companies[id], d = store.get('drafts', {})[id], v = myVersions(id)[0], x = v && lineOf(v), now = d ? weightedOf(c, modelOn(id)) : null, value = x ? x.value : now?.ok ? now.perShare : null;
  return el('div', { class: 'my-work', 'data-work': id },
    el('div', { class: 'my-work-head' }, el('div', {}, el('strong', {}, stockLink(c)), el('span', { class: 'small muted' }, ` ${c.ticker} `), v ? seenTag(v) : null, ' ', d && unsaved(id) ? el('span', { class: 'tag' }, t(v ? 'workState.next' : 'workState.draft')) : null),
      el('div', { class: 'num' }, el('strong', {}, value == null ? t('noValue') : money(value)), value != null && c.marketPrice ? el('span', { class: 'small muted' }, ` ${gapTextOf(marketGap(c.marketPrice, value))}`) : null,
        v && now?.ok ? el('div', { class: 'small muted' }, t('valueNext', { v: money(now.perShare) })) : null)),
    workFacts(id),
    el('div', { class: 'row' }, d ? el('button', { class: 'btn small', onclick: () => go('value', { id }) }, t('continueDraft')) : null, v ? el('button', { class: d ? 'btn small ghost' : 'btn small', onclick: () => openValuation(v) }, t('open')) : null,
      v?.sent && x.value != null ? shareOnX(v) : null, el('button', { class: 'link-btn small', 'data-make-model': id, onclick: () => keepAsModel(c, d ? modelOn(id) : modelOf(v)) }, t('makeModel')), d ? el('button', { class: 'link-btn small', 'data-discard': id, onclick: () => discard(id) }, t('workDrop')) : null));
}
// Following one analysis: a new version of it is said in Alerts. The place shared by everyone keeps it as it keeps the people one follows.
const seenWork = (v) => store.set('seenAnalyses', { ...store.get('seenAnalyses', {}), [rootOf(v)]: workKey(v) });
function followedWorks() {
  const latest = new Map();
  for (const v of allValuations()) if (v.analyst !== 'me' && state.follows.has(rootOf(v)) && !(latest.has(rootOf(v)) && whenOf(latest.get(rootOf(v))) >= whenOf(v))) latest.set(rootOf(v), v);
  return [...latest.values()];
}
const freshFollowed = () => followedWorks().filter((v) => { const was = store.get('seenAnalyses', {})[rootOf(v)]; if (!was) seenWork(v); return was && was !== workKey(v); });
function followWorkBtn(v) {
  const root = rootOf(v), on = state.follows.has(root), n = followersOfWork(v);
  return el('button', { class: 'btn small ghost', id: 'follow-work', 'aria-pressed': String(on), onclick: async () => {
    if (on) state.follows.delete(root); else { state.follows.add(root); seenWork(v); toast(t('followWorkDone')); }
    store.set('follows', [...state.follows]);
    const draw = () => { if ($('#follow-work') && state.screen === 'analysis' && state.pageId === v.id) { const next = followWorkBtn(v); $('#follow-work').replaceWith(next); return next; } };
    draw()?.focus();
    if (signedIn() && await tell({ do: 'follow', id: root, on: !on })) { await readShared({ draw: false }); draw(); }
  } }, t(on ? 'followWorkOn' : 'followWork'), n ? el('span', { class: 'muted num' }, ` ${n}`) : null);
}

// ---------- Shared with me (decision 217) ----------
/** The analyses people shared with the reader, the latest of each: of one stock, or all. */
function givenCard(id = null) {
  const seen = new Set(), xs = givenWorks().filter((v) => state.companies[v.company] && analyst(v.analyst) && (!id || v.company === id)).sort((a, b) => whenOf(b).localeCompare(whenOf(a))).filter((v) => !seen.has(rootOf(v)) && seen.add(rootOf(v)));
  return xs.length ? el('div', { class: 'card', id: 'given-works' }, el('h2', {}, t('givenTitle')), help(t('givenNote')), xs.map((v) => el('div', {}, el('p', { class: 'small muted', style: 'margin:8px 0 0' }, t('byLine', { name: analyst(v.analyst).name, date: shortDate(v.date) })), valuationCard(v, { compact: true })))) : '';
}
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
// its place and what is being typed.
function showPrices({ quiet = false } = {}) {
  const restarted = applyQuotes();
  renderStrip();
  renderPriceState();
  // A chat in which something is being written stays as it is, with the cursor in it.
  const at = document.activeElement;
  state.keepTalk = [...document.querySelectorAll('#talk textarea')].some((x) => x.value || x === at);
  const writingPost = [...document.querySelectorAll('#person-body textarea')].some((x) => x.value || x === at);
  // The settings are left alone: a key may be being typed there, and its box follows by itself. So is a post being written.
  if ((['home', 'stock', 'analyst'].includes(state.screen) && !myTab() && !writingPost) || (!quiet && ['analysis', 'about'].includes(state.screen))) renderPage();
  if (state.screen === 'stocks') drawStocks?.();
  drawMyStocks();
  if (state.screen === 'sectors') drawSectors?.();
  // The graphs of a sector and of an industry do not follow prices: only what does is drawn again.
  if (state.screen === 'sector') { redrawResults(); $('#sector-stocks')?.replaceWith(sectorStocks(state.pageId)); }
  if (state.screen === 'industry') $('#industry-stocks')?.replaceWith(industryStocks(state.pageId));
  if (state.keepTalk && at?.closest?.('#talk')) at.focus({ preventScroll: true });
  state.keepTalk = false;
  if (state.screen === 'value') { if (quiet && $('#value-card') && !restarted.has(state.companyId)) update(); else renderValue(); }
}
/** Whose price to read now: what the reader looks at and their own stocks each time, the others in turn (decision 151). `only`: one stock just opened. */
const askedAt = {};
const stockShown = () => (STOCK_PAGES.includes(state.screen) ? state.companyId : state.screen === 'analysis' ? allValuations().find((v) => v.id === state.pageId)?.company : null);
/** However its page was reached, a stock that has no price yet gets one at once, without waiting for the next refresh. */
function priceAtOnce() {
  const tk = state.companies[stockShown()]?.ticker;
  if (priced() && tk && !state.quotes.bySymbol[tk]) refreshQuotes({ quiet: state.screen !== 'analysis', only: tk });
}
function symbolsNow(only, whole) {
  if (only) return [only];
  const tk = (id) => state.companies[id]?.ticker, shown = [stockShown()];
  const first = [...FUNDS.map((f) => f.symbol), ...[...shown, ...mineIds(), ...seenIds()].map(tk)], all = [...first, ...state.order.map(tk)].filter(Boolean);
  // The server on this computer keeps its own turns: it is given all of them, the most wanted first.
  return whole ? [...new Set(all)] : inTurns(all, (s) => Math.max(askedAt[s] ?? 0, state.quotes.bySymbol[s]?.at ?? 0), { first: Math.min(new Set(first.filter(Boolean)).size, 20), most: 45 });
}
async function refreshQuotes({ quiet = false, only = null } = {}) {
  const own = await serverQuotes(symbolsNow(only, true)), symbols = symbolsNow(only);
  state.feed = own?.ready === true;
  state.feedKey = own?.hasKey === true;
  store.set('feed', state.feed); store.set('feedKey', state.feedKey);
  if (!priced()) { state.quoteError = null; showPrices({ quiet }); return null; }
  const r = state.feed ? own : await fetchQuotes(symbols, state.dataKey);
  state.quoteError = r.error;
  if (!state.feed) for (const s of symbols) askedAt[s] = Date.now();
  if (Object.keys(r.quotes).length) {
    const read = Object.fromEntries(Object.entries(r.quotes).map(([s, q]) => [s, { at: Date.now(), ...q }]));
    state.quotes = { at: new Date().toISOString(), bySymbol: { ...state.quotes.bySymbol, ...read } };
    store.set('quotes', state.quotes);
  }
  showPrices({ quiet });
  refreshCalendar();
  return r;
}
// ---------- Results: when they come, and how they compare (decision 123) ----------
// Everyone sees days worked out from the past releases; with the reader's own key, the provider's calendar takes their place. It is
// for that reader only, like the prices.
let calendarAsked = 0;
async function refreshCalendar() {
  if (!priced() || Date.now() - (state.calendar.at ?? 0) < 6 * 3600000 || Date.now() - calendarAsked < 10 * 60000) return;
  calendarAsked = Date.now();
  const r = state.feed ? await fetch('/api/prices/calendar').then((x) => (x.ok ? x.json() : null), () => null) : await fetchCalendar(state.dataKey).then((x) => (x.error ? null : { ready: true, at: Date.now(), calendar: x.calendar }));
  if (!r?.ready) return;
  state.calendar = { at: r.at, by: r.calendar }; store.set('calendar', state.calendar);
  redrawResults();
}
const datesOf = (ticker) => (priced() ? state.calendar.by[ticker] ?? state.calendar.by[ticker.replace('-', '.')] : null) ?? [];
/** The next results of a company: { date, sure, due, expected }, or null. The hour the provider gives is not shown: it says "after the close" for nearly all. */
function nextResults({ id, ticker }) {
  // The day the company itself announced wins over the provider's, which is a day or two off at times; it lapses by itself once past.
  const now = today(), x = datesOf(ticker).find((d) => d.date >= now && d.actual == null), said = state.covered?.[id]?.said;
  if (said >= now && (!x || Math.abs(daysBetween(x.date, said)) < 15)) return { ...x, date: said, sure: true };
  return x ? { ...x, sure: true } : expectedRelease(state.covered?.[id]?.released, now);
}
/** Its latest results: { date, actual, expected }, or null. */
function lastResults({ id, ticker }) {
  const now = today(), x = datesOf(ticker).findLast((d) => d.date < now || d.actual != null), date = state.covered?.[id]?.released?.[0];
  return x && !(date > x.date) ? x : date ? { ...(x && daysBetween(x.date, date) < 5 ? x : {}), date } : null;
}
/** Are the figures here those of the latest results? */
const figuresOf = (c, last) => !last || (daysBetween(c.quarters.at(-1).end, last.date) < 80 && c.quarters.at(-1).end < last.date);
/** What the analysts forecast for a quarter's sales: the k-th after the last one each of them knew, from their latest analysis up to a day. */
function salesForecast(c, before, back = 0) {
  // Done again since that day: what was forecast before it is in the earlier versions.
  if (before && latestOfEach(state.social.valuations, c.id).some((v) => v.began < before && v.date >= before && analyst(v.analyst)?.ai)) needEarlier();
  const xs = latestOfEach(state.social.valuations.filter((v) => v.analyst !== 'me' && (!before || v.date < before)), c.id).filter((v) => !whyOut(v, before || today()))
    .map((v) => ({ v, value: v.base?.recent ? salesAhead(v.base.recent, scenariosOf(v), c.quarters.filter((q) => q.end > v.base.end).length - back) : null })).filter((x) => x.value > 0);
  return xs.length ? { value: analystsMiddle(xs.map((x) => ({ id: x.v.analyst, swarm: voiceOf(x.v), value: x.value, ratings: votesOn(x.v) }))).value, xs } : null;
}
const resultsDay = (x) => (x.due ? t('resultsDue') : t(x.sure ? 'resultsOn' : 'resultsAround', { date: dayMonth(x.date) }));
const against = (v, base) => { const d = v / base - 1; return Math.abs(d) < 0.0005 ? t('asForecast') : t(d > 0 ? 'aboveForecast' : 'belowForecast', { d: pct(Math.abs(d), 1) }); };
/** What the reader's own analysis of a stock is dated, or null. */
const myWorkDate = (id) => store.get('drafts', {})[id]?.at.slice(0, 10) ?? state.published.find((v) => v.company === id)?.date ?? null;
const toMyWork = (id) => { const done = state.published.find((v) => v.company === id); if (!store.get('drafts', {})[id] && done) openValuation(done); else startWork(id); };
/** News of results on a stock the reader follows: they come within a week, or they are out. Null when there is none, or when it is switched off. */
function resultsNews(id) {
  const c = state.companies[id];
  if (!state.prefs.results || c.blank) return null;
  const last = lastResults(c), next = nextResults(c), mineAt = myWorkDate(id), ago = last ? daysBetween(last.date, today()) : 99;
  if (mineAt && last && mineAt < last.date && ago <= 60) return { words: t('resultsOutMine', { date: dayMonth(last.date) }), act: () => toMyWork(id) };
  if (last && ago <= 7) return { words: t('resultsOut', { date: dayMonth(last.date) }), act: () => openCompany(id) };
  return next && daysBetween(today(), next.date) <= 7 ? { words: t('resultsSoon', { day: resultsDay(next) }), act: () => openCompany(id) } : null;
}
/** How far each list of results was scrolled: drawn again, it stays there (decision 312). */
const resultsAt = { coming: { n: 20, top: 0 }, past: { n: 20, top: 0 }, today: { top: 0 }, general: { top: 0 }, own: { top: 0 } };
// "Know this today" (decisions 316, 325): only news that could make an analyst revise: of companies on one side, of government rates on the other.
let todayAll = null;
function readToday() {
  if (todayAll) return todayAll;
  todayAll = { news: [], general: [], dates: [], days: {} };
  const get = (f) => fetch(f).then((r) => (r.ok ? r.json() : Promise.reject()));
  Promise.all([get('data/today.json'), get('data/curves.json').catch(() => ({ days: {} }))]).then(([x, { days }]) => { todayAll = { ...x, days }; if (state.screen === 'home') redrawResults(); }).catch(() => {});
  return todayAll;
}
const MOVES = { growth: '1', margin: '2', ret: '3' };
/** One piece of news: what happened, which line of an analysis it touches, and what it could do there. */
function newsLine(n) {
  const ids = n.companies.filter((id) => state.companies[id]), open = (id, words, cls) => el('button', { class: cls, title: state.companies[id].name, onclick: () => openCompany(id) }, words);
  return el('article', { class: 'news-line' },
    el('div', { class: 'news-head' }, el('span', { class: 'small muted news-day' }, dayMonth(n.date)), ids.length === 1 ? open(ids[0], state.companies[ids[0]].name, 'today-name') : ids.map((id) => open(id, state.companies[id].ticker, 'today-tag'))),
    el('p', {}, n.text, ' ', el('a', { class: 'small muted', href: n.url, target: '_blank', rel: 'noopener noreferrer' }, n.from)),
    el('p', { class: 'news-effect small' }, n.moves.map((k) => [el('span', { class: 'news-move' }, el('span', { class: 'line-mark' }, MOVES[k]), t(`inputs.${k}.label`)), ' ']), n.effect));
}
/** Three lists side by side; on a phone they slide. Each scrolls in its box, which keeps its height. News of the reader's stocks stands in their own list, first, and not again among the rest (decision 326). */
function todayCard() {
  const all = readToday(), day = today(), on = (xs) => newsOn(xs, day), follows = new Set(mineIds()), { mine: own, rest: news } = partsFor(on(all.news).filter((n) => n.companies.some((id) => state.companies[id])), follows), general = on(all.general), next = aheadOn(all.dates, day), r = rateMove(all.days);
  const list = (key, xs, title, none) => {
    const at = resultsAt[key], box = el('div', { class: 'news-list', role: 'group', tabindex: '0', 'aria-label': title }, xs.length ? xs.map(newsLine) : none ?? el('p', { class: 'muted small' }, t('todayNone')));
    box.addEventListener('scroll', () => { if (box.isConnected) at.top = box.scrollTop; }, { passive: true });
    requestAnimationFrame(() => { box.scrollTop = at.top; });
    return box;
  };
  const part = el('section', { id: 'today-mine' }, el('h3', {}, t('todayMine')), list('own', own, t('todayMine'), follows.size ? el('p', { class: 'muted small' }, t(follows.size === 1 ? 'todayMineNone1' : 'todayMineNone', { n: follows.size }))
    : el('div', {}, el('p', { class: 'muted small' }, t('todayMineEmpty')), el('button', { class: 'btn small ghost', onclick: openMine }, t('addToMyStocks')))));
  return el('div', { class: 'card', id: 'today' }, el('h2', {}, t('todayTitle')), help(t('todayNote')),
    el('div', { class: 'today-two' }, follows.size ? part : null,
      el('section', { id: 'today-company' }, el('h3', {}, t('todayCompany')), list('today', news, t('todayCompany'))),
      el('section', { id: 'today-general' }, el('h3', {}, t('todayGeneral')),
        r ? el('p', { class: 'today-rate' }, t('todayRate'), ' ', el('strong', { class: 'num' }, pct(r.rate, 2)), r.move == null ? '' : el('span', { class: 'small muted' }, ` ${t('todayRateMove', { d: `${r.move < 0 ? '−' : '+'}${Math.abs(r.move * 100).toFixed(2)}`, since: dayMonth(r.since) })}`)) : '',
        list('general', general, t('todayGeneral')),
        next.length ? el('p', { class: 'small muted today-next' }, t('todayNext'), ' ', next.map((d, i) => [i ? ', ' : '', el('a', { href: d.url, target: '_blank', rel: 'noopener noreferrer' }, `${d.what} ${dayMonth(d.date)}`)])) : ''), follows.size ? null : part));
}
/** Home and the page of a sector hold the same boxes: only those of the page on screen are drawn again, with what is said of the next results. */
function redrawResults() {
  if (whenAtRest('results', redrawResults)) return;
  const here = (id) => $(`#screen-${state.screen} #${id}`), sector = state.screen === 'sector' ? state.pageId : null;
  here('results')?.replaceWith(resultsCards(sector));
  here('today')?.replaceWith(todayCard());
  here('home-sectors')?.replaceWith(sectorsCard());
  if (state.screen === 'stock') here('results-line')?.replaceWith(resultsCol(state.companies[state.companyId]));
  if (sector) here('sector-facts')?.replaceWith(sectorFacts(sectorView(sector)));
}
/** The results coming up and those just out. The reader's stocks first, then the largest companies. On the page of a sector, its companies only. */
function resultsCards(sector = null) {
  const now = today(), ids = new Set(mineIds()), here = state.order.map((id) => state.companies[id]).filter((c) => !c.blank && (!sector || sectorOfStock(c) === sector)), known = new Set(state.order.map((id) => state.companies[id].ticker));
  // Companies of the provider's calendar that are not here yet: their names are in the list of all stocks.
  const others = [];
  if (priced() && Object.keys(state.calendar.by).length) {
    if (!state.listed) readDirectory().then((d) => { if (d && !state.listed) { state.listed = new Map(d.rows.map((r) => [r[1], r])); redrawResults(); } });
    else for (const s of Object.keys(state.calendar.by)) { const r = state.listed.get(s.replace('.', '-')); if (r && !known.has(r[1]) && (!sector || sectorOf(r[3], r[0]) === sector)) others.push({ cik: r[0], ticker: r[1], name: r[2], sales: r[4], float: r[5] }); }
  }
  const rowOf = (c, when) => { const x = when(c), big = c.quarters ? bigOf(c) : c.float || null; return x && { c, x, date: x.date, mine: ids.has(c.id), followers: state.shared?.stockFollowers?.[c.id] ?? 0, big: big ?? c.sales / 1e3, size: sizeOf(big) }; };
  const coming = orderResults([...here, ...others].map((c) => rowOf(c, nextResults)).filter((r) => r && daysBetween(now, r.date) <= 35));
  const past = orderResults([...here, ...others].map((c) => rowOf(c, lastResults)).filter((r) => r && daysBetween(r.date, now) <= 45), { past: true });
  // One line a company (decision 197): the day, the name, how the sales compare, the sales. The rest is said on hover, and on the page of the stock.
  const lineOfResults = (r, day, { sales, note, more = [] }) => el('div', { class: 'result-line', 'data-results': r.c.ticker },
    el('button', { class: 'result-open', title: [`${r.c.name} (${r.c.ticker})`, sizeName(r.size), ...more].filter(Boolean).join(' · '), onclick: () => (r.c.id ? openCompany(r.c.id) : openListed(r.c)) },
      el('span', { class: 'small muted result-when' }, day),
      el('span', { class: 'result-name' }, r.mine ? el('span', { class: 'gold', title: t('myStocksTitle') }, '✓ ') : null, el('strong', {}, r.c.name), ' ', el('span', { class: 'small muted' }, r.c.ticker)),
      note ? el('span', { class: 'small muted num' }, note) : null, sales ? el('strong', { class: 'num' }, bigMoney(sales)) : null));
  const ahead = (r) => {
    const c = r.c, f = c.quarters && figuresOf(c, lastResults(c)) ? salesForecast(c) : null, market = r.x.expected;
    if (!f) return market ? { sales: market, note: t('byMarket'), more: [t('marketForecast')] } : { note: t('noForecast') };
    return { sales: f.value, more: [t('ourForecast'), market ? t('marketForecastOf', { v: bigMoney(market) }) : null] };
  };
  const out = (r) => {
    const c = r.c, q = c.quarters?.at(-1), read = c.quarters && figuresOf(c, r.x), actual = read ? q.revenue : r.x.actual, f = c.quarters ? salesForecast(c, r.date, read ? 1 : 0) : null;
    if (!actual) return { note: t('resultsNotRead') };
    const best = f?.xs.reduce((a, b) => (Math.abs(b.value - actual) < Math.abs(a.value - actual) ? b : a)), before = read ? c.quarters.at(-5)?.revenue : null, since = c.id ? latestOfEach(state.social.valuations, c.id).filter((v) => v.date >= r.date).length : 0;
    return { sales: actual, note: f ? t('vsForecast', { d: against(actual, f.value) }) : before > 0 ? t('inAYear', { d: pctSigned(actual / before - 1, 1) }) : null,
      more: [f ? t('vsOurs', { d: against(actual, f.value) }) : before > 0 ? t('vsYear', { d: pctSigned(actual / before - 1, 1) }) : null, f?.xs.length > 1 ? t('closest', { name: analyst(best.v.analyst).name }) : null, r.x.expected ? t('vsMarket', { d: against(actual, r.x.expected) }) : null, since ? t('analysesSince', { n: since }) : null] };
  };
  // The list scrolls in its box, which keeps its height (founder, decision 312). Lines further down are drawn as one comes near them.
  const listOf = (rows, line, key) => {
    const at = resultsAt[key], list = el('div', { class: 'result-list', role: 'group' }, rows.slice(0, at.n).map(line));
    list.addEventListener('scroll', () => {
      if (!list.isConnected) return;
      at.top = list.scrollTop;
      if (at.n < rows.length && list.scrollHeight - list.scrollTop - list.clientHeight < 200) { list.append(...rows.slice(at.n, at.n + 20).map(line)); at.n += 20; }
    }, { passive: true });
    requestAnimationFrame(() => { list.scrollTop = at.top; });
    return list;
  };
  const card = (id, title, note, rows, line, key) => el('div', { class: 'card short-box', id }, el('h2', {}, title), help(note),
    rows.length ? listOf(rows, line, key) : el('p', { class: 'muted small' }, t('resultsNone')));
  const exact = priced() && state.calendar.at;
  return el('div', { class: 'home-boxes', id: 'results' },
    card('results-coming', t('resultsComing'), t(exact ? 'resultsComingExact' : 'resultsComingNote'), coming, (r) => lineOfResults(r, resultsDay(r.x), ahead(r)), 'coming'),
    card('results-past', t('resultsPast'), t(past.some((r) => r.c.quarters && salesForecast(r.c, r.date, figuresOf(r.c, r.x) ? 1 : 0)) ? 'resultsPastNote' : 'resultsPastFirst'), past, (r) => lineOfResults(r, dayMonth(r.date), out(r)), 'past'));
}
// ---------- Sectors (decision 124) ----------
const followsSector = (k) => state.sectors.includes(k);
function sectorBtn(k) {
  const on = followsSector(k);
  return el('button', { class: 'btn small ghost', id: 'follow-sector', 'aria-pressed': String(on), onclick: () => { state.sectors = on ? state.sectors.filter((x) => x !== k) : [...state.sectors, k]; store.set('sectors', state.sectors); renderMine(); const next = sectorBtn(k); $('#follow-sector').replaceWith(next); next.focus(); } }, t(on ? 'sectorFollowed' : 'sectorFollow'));
}
/** What the covered stocks of a sector say together: the typical one of them, by the day's change and by the analysts' value against the price. */
function sectorView(k, every = state.order.map(stockRow)) {
  const rows = every.filter((x) => x.covered && (!k || x.sector === k)), changes = rows.map((x) => changeOf(x.c)).filter((x) => x != null), gaps = rows.map((x) => x.gap).filter((x) => x != null);
  const next = rows.map((x) => ({ x, r: nextResults(x.c) })).filter((x) => x.r).sort((a, b) => a.r.date.localeCompare(b.r.date))[0] ?? null;
  return { k, rows, change: changes.length ? median(changes) : null, gap: gaps.length ? median(gaps) : null, next };
}
const changeWords = (d) => (d == null ? '–' : el('span', { class: `chg num ${d > 0 ? 'up' : d < 0 ? 'down' : ''}` }, pctSigned(d, 2)));
/** Home: a tile for each sector with a stock covered; those the reader follows first, then those with the most stocks. */
function sectorsCard() {
  const every = state.order.map(stockRow), all = SECTORS.map((k) => sectorView(k, every)).filter((x) => x.rows.length).sort((a, b) => followsSector(b.k) - followsSector(a.k) || b.rows.length - a.rows.length), some = priced();
  return el('div', { class: 'card', id: 'home-sectors' }, el('div', { class: 'card-head' }, el('h2', {}, t('sectorsTitle')), el('button', { class: 'link-btn small', id: 'to-sectors', onclick: () => go('sectors') }, t('allSectors'))), help(t(some ? 'sectorsNote' : 'sectorsNoteNoPrice')),
    el('div', { class: 'sector-tiles' }, all.map((x) => el('button', { class: 'sector-tile', 'data-sector': x.k, onclick: () => go('sector', { id: x.k }) },
      el('span', { class: 'sector-head' }, el('strong', {}, followsSector(x.k) ? el('span', { class: 'gold' }, '✓ ') : null, sectorName(x.k)), some ? changeWords(x.change) : null),
      x.gap == null ? null : el('span', { class: 'small' }, t('sectorGap', { d: gapWords(x.gap) })),
      el('span', { class: 'small muted' }, t('sectorStocks', { n: x.rows.length })),
      x.next ? el('span', { class: 'small muted' }, t('sectorNext', { name: x.next.x.name, day: resultsDay(x.next.r) })) : null))));
}
const sectorFacts = (x) => el('div', { class: 'card key-facts', id: 'sector-facts' }, help(fromWords('sector')), figure(t('sectorDay'), changeWords(x.change)), figure(t('sectorGapTitle'), x.gap == null ? noPrice() : gapWords(x.gap)), figure(t('sectorCovered'), String(x.rows.length)), x.next ? figure(t('nextResultsShort'), `${x.next.x.name}, ${resultsDay(x.next.r)}`) : null);
const sectorStocks = (k) => stocksHere('sector-stocks', sectorView(k).rows, () => listStocks({ sector: k }), t('seeAllSector'));
/** Level 2: a sector. Where it stands, its history, its industries, its stocks, then its results and analyses (decision 175). */
function renderSector() {
  const k = state.pageId, x = sectorView(k), past = el('div', { class: 'card', id: 'sector-history' }, el('p', { class: 'muted' }, t('stocksLoading'))), inside = el('div', { class: 'card', id: 'sector-industries', hidden: true });
  $('#screen-sector').replaceChildren(
    crumbs(sectorsStep(), [sectorName(k)]),
    el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, sectorName(k)), sectorBtn(k)),
    x.rows.length ? sectorFacts(x) : '',
    past, inside, sectorStocks(k), resultsCards(k),
    x.rows.length ? topAnalysesCard(k) : '');
  readHistories().then((data) => {
    if (!past.isConnected) return;
    const h = data?.levels[levelKey(k)];
    if (!h) { past.replaceChildren(el('p', { class: 'muted' }, t('stocksFailed'))); return; }
    const [key, charts, ...more] = historyBody(h, data);
    past.replaceChildren(el('h2', {}, t('historyTitlePage', { from: data.from, to: data.to })), help(t('historyCompanies', { n: h.n.at(-1).toLocaleString('en-US'), to: data.to }), t('historyNote')), key, charts,
      el('details', { class: 'years-table' }, el('summary', {}, t('sectorMore')), ...more.flat().filter(Boolean)));
    const rows = [...industriesHere(data).values()].filter((i) => i.sectors.includes(k)).map((i) => ({ ...industryLine(i), here: i.stocks.filter((s) => s.sector === k).length }));
    inside.hidden = !rows.length;
    inside.replaceChildren(el('h2', {}, t('industriesTitle')), help(t('industriesNote'), t('industriesHere')), industriesTable('industries-table', rows, (r) => openIndustry(r.id, k)));
  });
}
/** On the page of a stock, third part of the blue area: the latest results with the document at the SEC, and when the next ones come (decision 134). */
function resultsCol(c) {
  if (c.blank || c.entered) return null;
  const g = state.guidance?.[c.id], next = nextResults(c), last = lastResults(c) ?? (g?.filed ? { date: g.filed } : null), known = c.quarters.at(-1).end, end = last ? quarterBehind(known, last.date) : known, read = end === known, now = c.quarters.at(-1), before = c.quarters.at(-5)?.revenue;
  // A quarter has the name its company gives it, as in the release (decision 136); the month says which one it is.
  const nameOf = (e) => ownQuarterName(e, c.latest.fiscalYearEnd, state.covered?.[c.id]?.named), about = (e) => t('quarterTo', { month: monthOf(e) });
  const release = g?.url && (!last || Math.abs(daysBetween(g.filed, last.date)) < 5) ? g.url : null;
  const link = release || c.cik ? el('a', { class: 'on-dark-link', id: 'results-link', href: release ?? `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${encodeURIComponent(c.cik)}&type=8-K`, target: '_blank', rel: 'noopener' }, t(release ? 'readRelease' : 'secReleases'), ' ↗') : null;
  return el('div', { class: 'res-col results-col', id: 'results-line' },
    el('div', { class: 'label' }, t('latestResults')),
    el('div', { class: 'res-big num' }, nameOf(end)),
    el('div', { class: 'res-sub' }, about(end), last ? `, ${t('publishedOn', { date: dayMonth(last.date).replace(' ', '\u00a0') })}` : ''),
    el('div', { class: 'res-sub num' }, read ? [t('salesOf', { v: bigMoney(now.revenue) }), before > 0 ? `, ${t('salesYear', { d: pctSigned(now.revenue / before - 1, 1) })}` : ''] : t('resultsNotReadYet')),
    link ? el('div', { class: 'res-sub' }, link) : null,
    next ? el('div', { class: 'res-sub next-results' }, el('strong', {}, t('nextResults')), ` ${resultsDay(next)}, ${t('forQuarter', { q: nameOf(quarterBehind(end, next.date)) })}`, el('div', { class: 'small' }, about(quarterBehind(end, next.date)))) : null);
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
};
const lineTo = (id) => ({ class: 'go', tabindex: '0', 'data-open': id, onclick: () => openCompany(id), onkeydown: (e) => { if (e.key === 'Enter') openCompany(id); } });
const gapWords = (g) => (g == null ? '–' : Math.abs(g) < 0.005 ? t('rankEqual') : t(g < 0 ? 'rankBelow' : 'rankAbove', { pct: pct(Math.abs(g), 0) }));
/** A short box over the list: a title and a few lines, each leading somewhere. */
/** Where the figures of a list or a table come from (decision 241). */
const fromWords = (k, more = {}) => t(`from.${k}`, { provider: provider.name, ...more });
function shortBox(id, title, rows, note = null) {
  return el('div', { class: 'card short-box', id }, el('h2', {}, title), note ? help(...[note].flat()) : null,
    rows.length ? rows.map((r) => el('button', { class: 'short-line', title: [r.name, r.note].filter(Boolean).join(', '), onclick: r.open }, el('span', {}, el('strong', {}, r.name), r.note ? el('span', { class: 'small muted' }, ` ${r.note}`) : null), el('span', { class: 'num' }, r.value))) : el('p', { class: 'muted small' }, t('rankNone')));
}
/** Why no price shows, and the way to have one (decision 110): no key yet, prices switched off, or a key that does not answer. Null when prices come, or are on their way. */
const whyNoPrice = () => (!priced() ? (state.feedKey ? 'paused' : 'none') : state.quoteError ? 'problem' : null);
/** In a table, in place of a price or of a distance to it: the way to have it, or a dash while prices are on their way (decisions 111 and 113). */
const noPrice = () => (whyNoPrice() ? el('button', { class: 'link-btn no-price', onclick: (e) => { e.stopPropagation(); toPrices(); } }, t(`priceCallDo.${whyNoPrice()}`)) : '–');
/** The invitation to set the prices, where a table or a figure needs them. Nothing when there are prices. */
function priceCall() {
  const why = state.order.some((id) => state.companies[id].marketPrice) ? null : whyNoPrice();
  return why && el('div', { class: 'price-call', 'data-why': why }, el('div', {}, el('strong', {}, t(`priceCall.${why}`)), ' ', el('span', {}, why === 'problem' ? keyStatus() : t(`priceCallText.${why}`))),
    el('button', { class: 'btn small', onclick: toPrices }, t(`priceCallDo.${why}`)));
}
function marketsCard() {
  const tiles = FUNDS.map((f) => {
    const q = state.quotes.bySymbol[f.symbol];
    const ch = dayChange(q);
    return el('div', { class: 'tile', 'data-fund': f.symbol },
      el('span', { class: 'k' }, f.follows),
      el('span', { class: `v num ${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}` }, ch == null ? t('noValue') : pctSigned(ch, 2)),
      el('span', { class: 'small muted num' }, q ? `${f.symbol} ${money(q.price)}` : f.symbol));
  });
  // One slim bar: the title and the three indices side by side.
  return el('div', { class: 'card market-bar', id: 'markets' },
    el('h2', {}, t('marketsTitle')), help(fromWords('markets')),
    el('div', { class: 'tiles' }, tiles));
}
// What the latest review of a stock did to the analysts' middle value: that value now against the one without it.
function reviewChange(k) {
  if (k.value == null) return null;
  const last = [...k.xs].sort((a, b) => a.v.date.localeCompare(b.v.date)).at(-1);
  const before = analystsMiddle(k.xs.filter((x) => x !== last).map((x) => ({ id: x.v.analyst, swarm: voiceOf(x.v), value: x.r.perShare, ratings: votesOn(x.v) })));
  return { who: analyst(last.v.analyst), date: last.v.date, change: before ? k.value / before.value - 1 : null };
}
function addStock(id) { if (!state.myStocks.includes(id)) { state.myStocks.push(id); store.set('myStocks', state.myStocks); sendStock(id, true); } refreshStocks(); }
function removeStock(id) { state.myStocks = state.myStocks.filter((x) => x !== id); store.set('myStocks', state.myStocks); sendStock(id, false); refreshStocks(); }
// Signed in, My stocks is kept with the account too (decision 144): the same on every device, and counted. Others see how many follow a stock, never who.
const stocksShared = () => signedIn() && !!state.shared?.can?.includes('stocks');
const ordersShared = () => stocksShared() && state.shared.can.includes('order');
/** The order one gave the list, by dragging: it becomes the order shown, here and with the account. ids: every stock listed. */
function keepOrder(ids) {
  mine.own = ids; store.set('mineOwn', ids); mine.order = 'own'; store.set('mineOrder', 'own'); sorts['mine-table'] = { key: 'place', dir: 1 };
  state.myStocks = placed(state.myStocks, ids); store.set('myStocks', state.myStocks);
  if (ordersShared()) tell({ do: 'order', stocks: state.myStocks });
  renderMine(); drawMyStocks();
}
async function sendStock(id, on) {
  if (!stocksShared()) { if (signedIn()) store.set('stocksWith', null); return; }
  // When it does not get through, the list here stays, and the next visit puts the two together again.
  if (!await tell({ do: 'stock', id, on }, { quiet: true })) { store.set('stocksWith', null); return; }
  await showFollowers();
}
async function showFollowers() {
  await readShared({ draw: false });
  for (const b of document.querySelectorAll('[data-followers]')) b.replaceWith(stockFollowers(b.dataset.followers));
}
/** Puts the account's list and this browser's together: the first time both, afterwards the account's. theirs: null when the account has none yet. */
async function joinStocks(theirs) {
  if (theirs === undefined) return; // a server of before decision 144
  // A stock the site covers since: the account follows it under its new id (decision 157).
  for (const id of theirs ?? []) if (nowId(id) !== id) { await tell({ do: 'stock', id: nowId(id), on: true }, { quiet: true }); await tell({ do: 'stock', id, on: false }, { quiet: true }); }
  let ids = movedList(theirs ?? [], nowId);
  if (theirs === null || store.get('stocksWith', null) !== state.x.id) {
    const extra = state.myStocks.filter((id) => !ids.includes(id));
    if (extra.length) { if (!await tell({ do: 'marks', stocks: extra }, { quiet: true })) return; ids = [...ids, ...extra]; await showFollowers(); }
    store.set('stocksWith', state.x.id);
  }
  if (!ordersShared()) ids = placed(ids, state.myStocks); // a server of before decision 215 keeps no order: the one here stays
  if (ids.join() === state.myStocks.join()) return;
  mine.own = [...ids, ...mine.own.filter((id) => !ids.includes(id))]; store.set('mineOwn', mine.own);
  state.myStocks = [...ids]; store.set('myStocks', state.myStocks); refreshStocks(); renderMine();
}
/** "3 people follow it", or nothing while nobody does. */
const stockFollowers = (id) => { const n = state.shared?.stockFollowers?.[id] ?? 0; return el('span', { class: 'small muted', 'data-followers': id, hidden: !n }, n ? t('stockFollowers', { n }) : ''); };
function refreshStocks() {
  renderStrip();
  if (state.screen === 'home') renderHome();
  drawMyStocks();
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
/** The latest shared analysis of each analyst on each stock, newest first; not those of an analyst who no longer follows the stock. */
function sharedAnalyses() {
  const seen = new Set();
  return allValuations().filter((v) => v.shared !== false && !v.left && !seen.has(`${v.analyst} ${v.company}`) && seen.add(`${v.analyst} ${v.company}`));
}
/** What an analysis did to its analyst's value: raised, lowered, confirmed when it moved by less than half a percent, or a first one. */
function moveOf(v, value) {
  if (!v.was || value == null) return { key: 'new' };
  const change = value / v.was - 1;
  return Math.abs(change) < 0.005 ? { key: 'kept' } : { key: change > 0 ? 'raised' : 'lowered', change };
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
/** Every analyst, one line each, with what moved; a press opens their page. */
function analystsTable() {
  const shared = sharedAnalyses();
  const rows = state.social.analysts.map((p) => { const vs = shared.filter((v) => v.analyst === p.id); return { p, stocks: vs.length, last: vs[0] ?? null, near: closerToday(p.id) }; });
  return sortTable('analysts-table', [
    { key: 'name', label: t('colAnalyst'), text: true, by: (x) => x.p.name, cell: (x) => el('div', { class: 'person' }, avatar(x.p), el('div', {}, el('strong', {}, x.p.name), ' ', aiTag(x.p), swarmLine(x.p), el('div', { class: 'small muted' }, x.p.bio))) },
    { key: 'popular', label: t('colPopular'), by: (x) => analystWeight(ratingsOf(x.p)), cell: (x) => starsText(ratingsOf(x.p)) },
    { key: 'near', label: t('colCloser'), wide: true, by: (x) => (x.near.of ? x.near.n / x.near.of : null), cell: (x) => (x.near.of ? t('nOf', x.near) : '–') },
    { key: 'stocks', label: t('colStocks'), wide: true, by: (x) => x.stocks, cell: (x) => String(x.stocks) },
    { key: 'date', label: t('colLatest'), wide: true, by: (x) => x.last?.date, cell: (x) => { if (!x.last) return '–'; const l = lineOf(x.last); return [`${t(`did.${moveOf(x.last, l.value).key}`)} ${l.c.name}`, el('div', { class: 'small muted' }, agoWords(x.last.date))]; } },
  ], rows, { sort: { key: 'stocks', dir: -1 }, open: (x) => go('analyst', { id: x.p.id }) });
}
function toAllAnalysts() { state.allAnalysts = true; go('home'); $('#all-analysts')?.scrollIntoView({ block: 'start' }); }
/** Votes received this week, yours included. */
const weekVotes = (v) => (v.weekVotes ?? 0) + (state.ratings[v.id] ? 1 : 0);
/** The analyses readers turn to this week (votes, and comments counted three times), the best rated, or the latest. An order nobody has voted for is not offered. */
function topAnalysesCard(sector = null) {
  const rows = sharedAnalyses().filter((v) => !sector || sectorOfStock(lineOf(v).c) === sector);
  const heat = (v) => weekVotes(v) + 3 * postsOn(v).filter((m) => daysAgo(m.at.slice(0, 10)) < 7).length;
  const orders = [rows.some((v) => heat(v)) && 'week', 'latest', rows.some((v) => votesOn(v).count) && 'top'].filter(Boolean), by = orders.includes(state.analysesBy) ? state.analysesBy : orders[0];
  if (by === 'week') rows.sort((a, b) => heat(b) - heat(a));
  if (by === 'top') rows.sort((a, b) => analystWeight(votesOn(b)) - analystWeight(votesOn(a)));
  const tab = (key) => el('button', { role: 'tab', 'data-by': key, 'aria-selected': String(by === key), onclick: () => { state.analysesBy = key; const next = topAnalysesCard(sector); card.replaceWith(next); next.querySelector(`[data-by="${key}"]`).focus(); } }, t(`analysesBy.${key}`));
  const card = el('div', { class: 'card', id: 'top-analyses' },
    el('div', { class: 'card-head' }, el('h2', {}, t(orders.length > 1 ? 'analysesTitle' : 'analysesLatest')), orders.length > 1 ? el('div', { class: 'tabs mode-tabs', role: 'tablist' }, orders.map(tab)) : null,
      sector ? null : el('button', { class: 'link-btn small', id: 'see-analysts', onclick: () => { if (state.allAnalysts) { state.allAnalysts = false; $('#all-analysts')?.remove(); } else toAllAnalysts(); } }, t('seeAnalysts'))), help(fromWords('analyses'), orders.length > 1 ? fromWords('analysesBy') : null),
    el('div', { class: 'works' }, (by === 'latest' ? varied(rows, 6) : rows.slice(0, 6)).map((v) => {
      const x = lineOf(v), r = votesOn(v), mv = moveOf(v, x.value);
      return el('div', { class: 'work-card', 'data-analysis': v.id },
        // The stock first; who wrote it stands small under the summary (founder, decision 198).
        el('div', { class: 'vrow' }, el('div', { class: 'work-stock' }, el('strong', {}, stockLink(x.c)), el('div', { class: 'small muted' }, [x.c.ticker, sectorName(sectorOfStock(x.c))].filter(Boolean).join(' · '))), el('span', { class: 'v num' }, x.value == null ? t('noValue') : money(x.value))),
        x.gap == null ? null : el('div', { class: 'work-gap' }, el('span', { class: 'small muted' }, t('rankGap')), gapMeter(x.gap, x.c, x.value)),
        v.summary ? el('p', { class: 'quote' }, v.summary) : null,
        el('div', { class: 'work-by small muted' }, faceLink(x.p), el('div', {}, analystLink(x.p), ' ', aiTag(x.p), r.count ? ` ★ ${r.average.toFixed(1)}` : null,
          el('div', { class: 'num' }, mv.change == null ? t(mv.key === 'kept' ? 'keptOn' : 'firstOn', { when: agoWords(v.date) }) : t('changedFrom', { did: t(`did.${mv.key}`), was: money(v.was), when: agoWords(v.date) })))),
        el('div', { class: 'row' }, el('button', { class: 'btn small', onclick: () => openValuation(v) }, t('readIt')), el('button', { class: 'btn small ghost', onclick: () => openValuation(v, true) }, `${t('discuss')} (${postsOn(v).length})`)));
    })));
  return card;
}
/** Under the latest analyses: short lists of the stocks covered, on real figures (decision 095). A list with nothing to show is left out. */
function sideBoxes() {
  const SIDE_LINES = 5;
  const all = state.order.map((id) => ({ id, c: state.companies[id], k: consensus(id) })).filter((x) => x.k.value != null);
  const box = (id, title, from, by, show) => {
    const rows = all.map((x) => ({ ...x, by: by(x) })).filter((x) => Number.isFinite(x.by)).sort((a, b) => b.by - a.by).slice(0, SIDE_LINES);
    return rows.length ? shortBox(id, t(title), rows.map((x) => ({ name: x.c.name, note: x.c.ticker, value: show(x), open: () => openCompany(x.id) })), [fromWords(from), fromWords('five', { n: all.length })]) : null;
  };
  const strong = (v) => el('strong', {}, v), values = (x) => x.k.xs.map((y) => y.r.perShare), expected = new Map(all.map((x) => [x.id, viewsMiddle(x.k.xs.map((y) => y.v)).growth]));
  return [
    box('side-moves', 'sideMoves', 'moves', (x) => { const ch = x.c.marketPrice ? changeOf(x.c) : null; return ch == null ? NaN : Math.abs(ch); }, (x) => changeTag(x.c)),
    box('side-apart', 'sideApart', 'apart', (x) => (x.k.n > 1 ? (Math.max(...values(x)) - Math.min(...values(x))) / x.k.value : NaN), (x) => strong(t('to', { a: money(Math.min(...values(x))), b: money(Math.max(...values(x))) }))),
    box('side-expected', 'sideExpected', 'expected', (x) => expected.get(x.id), (x) => strong(signedPct(x.by))),
    box('side-growth', 'sideGrowth', 'growth', (x) => (x.c.entered ? NaN : facts(x.c).ttmGrowth), (x) => strong(signedPct(x.by))),
    box('side-cash', 'sideCash', 'cash', (x) => facts(x.c).cashMargin ?? NaN, (x) => strong(signedPct(x.by))),
  ].filter(Boolean);
}
/** Prices are set: a key is there, switched on, and the provider takes it. */
const pricesSet = () => priced() && state.quoteError !== 'key';
/** What is typed in the key field of the welcome, why the last try failed, and whether the provider was opened: kept while Home is drawn again. */
const setup = { typed: '', error: null, opened: false, asked: false };
/** The welcome (decision 112): the two steps to be fully set up, each done here. First the X name, then the free key. Null once all is done, or when hidden. */
function startCard() {
  const inX = signedIn(), set = pricesSet();
  if ((inX && set) || store.get('setupHidden', false)) return null;
  const name = provider.name, paused = state.feedKey && !state.feed, pasting = setup.opened || !!state.dataKey, at = !inX && (set || !(setup.asked || pasting)) ? 1 : 2;
  const step = (n, done, title, ...body) => el('li', { class: `start-step${done ? ' done' : n === at ? ' now' : ''}`, id: `start-${n}`, 'aria-current': !done && n === at ? 'step' : null },
    el('h3', {}, el('span', { class: 'num', 'aria-hidden': 'true' }, done ? '✓' : String(n)), title, done ? el('span', { class: 'sr-only' }, ` ${t('setupDone')}`) : null), ...body);
  const input = el('input', { type: 'password', id: 'start-key', autocomplete: 'off', spellcheck: 'false', value: setup.typed, placeholder: t('keyPlaceholder'), 'aria-label': t('keyPlaceholder'), oninput: (e) => { setup.typed = e.target.value; } });
  const save = async (e) => {
    e.preventDefault();
    if (!input.value.trim()) { input.focus(); return; }
    // The browser asks for the prices one after the other: a few seconds, said on the button.
    const btn = e.target.querySelector('button');
    btn.disabled = true; btn.textContent = t('keyWaiting', { provider: name }); $('.setup-error')?.remove();
    setup.error = await saveKey(input.value.trim());
    if (!setup.error) setup.typed = '';
    if (state.screen === 'home') renderHome();
  };
  const error = setup.error ?? (state.quoteError === 'key' ? 'key' : null);
  return el('div', { class: 'card', id: 'start-here' },
    el('button', { class: 'setup-hide', id: 'setup-hide', title: t('setupHide'), 'aria-label': t('setupHide'), onclick: () => { store.set('setupHidden', true); renderHome(); } }, '×'),
    el('h1', {}, t('startTitle'), el('span', { class: 'small muted num setup-count' }, t('setupCount', { n: (inX ? 1 : 0) + (set ? 1 : 0) }))), el('p', {}, t('startText')),
    el('ol', { class: 'start-steps' },
      step(1, inX, t('signInX'), el('p', {}, inX ? t('signedInAs', { handle: state.x.handle }) : t('setupXText')),
        inX ? null : el('button', { class: `btn small${at === 1 ? '' : ' ghost'} x-btn`, onclick: openSignIn }, xWords('signInX'))),
      // The whole way to the key in one step: the account, the key on the dashboard, the field.
      step(2, set, t('setupKeyTitle', { provider: name }),
        set ? el('p', {}, t('setupPricesOn'))
          : paused ? [el('p', {}, t('feedPaused')), el('button', { class: 'btn small', onclick: () => tellPrices({ on: true }, 'feedStarted') }, t('priceCallDo.paused'))]
            : [el('ol', { class: 'key-way' },
              el('li', {}, t('setupWay1', { provider: name }), ' ', el('a', { class: `btn small${at === 2 && !pasting ? '' : ' ghost'}`, href: provider.signUp, target: '_blank', rel: 'noopener noreferrer', onclick: () => { setup.opened = true; setTimeout(() => state.screen === 'home' && renderHome(), 0); } }, t('keyOpen', { provider: name }))),
              el('li', {}, t('setupWay2')),
              el('li', {}, t('setupWay3'), el('form', { class: 'row', onsubmit: save }, input, el('button', { class: `btn small${pasting ? '' : ' ghost'}`, type: 'submit' }, t('keySave'))),
                error ? el('p', { class: 'small setup-error', role: 'alert' }, t(`keyError.${error}`, { provider: name })) : null)),
            el('p', { class: 'small muted' }, t(API ? 'setupKept' : 'setupKeptLocal', { provider: name }), ' ', t('startWhy', { provider: name }))])));
}
// ---------- The first thing one meets: the calculation itself (founder, decision 306) ----------
/** Well-known companies for a first try, and the three figures as one moved them, in points of a hundred. */
const FIRST = ['coca-cola', 'apple', 'mcdonalds', 'microsoft', 'nvidia', 'walmart', 'netflix', 'nike'];
const first = { open: false, id: null, by: { growth: 0, margin: 0, ret: 0 } };
/** The start of a stock with one's three figures: the growth of the first 10 years, the cash margin and the return of all years. */
function firstModel(c) {
  const m = newModel(c), { growth, margin, ret } = first.by;
  for (const s of m.scenarios) s.path = { growth: s.path.growth.map((x, q) => (q < 40 ? x + growth : x)), margin: s.path.margin.map((x) => x + margin), ret: s.path.ret.map((x) => x + ret) };
  return m;
}
/** Into one's own analysis with them: the whole calculation. What stood there stays one Undo away. */
function openFirst(c) {
  if (Object.values(first.by).some(Boolean)) {
    const old = modelOn(c.id), m = firstModel(c), before = weightedOf(c, old), after = weightedOf(c, m);
    Object.assign(m, { shares: old.shares, cash: old.cash, other: old.other, start: old.start });
    m.past = { key: planKey(m), value: after.ok ? after.perShare : null, stack: [...(old.past?.stack ?? []), planKey(old)] };
    m.move = after.ok && before.ok ? after.perShare - before.perShare : null;
    state.models[c.id] = m;
    keepDraft(c, m);
  }
  startWork(c.id);
  toast(t('firstOpened'));
}
function firstCard() {
  const ids = FIRST.filter((id) => state.companies[id] && !state.companies[id].blank);
  if (!ids.length) return '';
  // One lands on the question and one button; the calculator opens for this visit (founder, decision 308).
  const head = el('h1', {}, t('firstTitle'));
  const fold = (open) => () => { first.open = open; slidAt = 0; renderHome(); $(open ? '#first-stock' : '#first-show')?.focus({ preventScroll: true }); };
  if (!first.open) return el('section', { class: 'first closed', id: 'first' }, head, el('button', { class: 'btn small', id: 'first-show', 'aria-expanded': 'false', onclick: fold(true) }, t('firstShow')));
  if (!ids.includes(first.id)) first.id = ids[0];
  const bill = el('div', { class: 'first-bill num' }), says = {}, sliders = {}, c = () => state.companies[first.id];
  const draw = () => {
    const m = firstModel(c()), s = m.scenarios[0], res = weightedOf(c(), m), e = eff(s), split = splitParts(c(), m, res), price = c().marketPrice > 0 ? c().marketPrice : null;
    const shown = { growth: first10(s.path.growth), margin: first10(s.path.margin), ret: first10(e.ret) };
    for (const k of KEYS) { says[k].textContent = signedPct(shown[k]); sliders[k].setAttribute('aria-valuetext', signedPct(shown[k])); }
    const part = (a, b) => sum((split?.parts ?? []).filter((x) => x.from >= a && x.from < b).map((x) => x.v)), rest = sum((split?.parts ?? []).filter((x) => x.from == null).map((x) => x.v));
    const line = (k, v, cls) => el('div', { class: `first-line${cls ? ` ${cls}` : ''}` }, el('span', {}, k), el('strong', {}, v));
    const same = !Object.values(first.by).some(Boolean), gap = price && res.ok ? marketGap(price, res.perShare) : null;
    bill.replaceChildren(...(res.ok ? [line(t('firstNear'), money(part(0, 40))), line(t('firstMid'), `+ ${money(part(40, 120))}`), line(t('firstFar'), `+ ${money(part(120, Infinity))}`), ...(Math.abs(rest) > 0.005 ? [line(t('firstCash'), `+ ${money(rest)}`)] : []),
      line(t('firstSum', { name: c().name }), `= ${money(res.perShare)}`, 'total')] : [el('p', {}, t('noValue'))]),
      el('p', { class: 'small first-says' }, !res.ok ? '' : !price ? t('firstNoPrice') : same ? t('firstSame', { price: money(price) }) : t('firstGap', { price: money(price), gap: gapWords(gap) })));
  };
  const slide = (k) => {
    says[k] = el('output', { class: 'num', for: `first-${k}` });
    sliders[k] = el('input', { type: 'range', id: `first-${k}`, step: 0.25, oninput: (e) => { first.by[k] = Number(e.target.value) / 100; draw(); } });
    return el('div', { class: 'first-slide' }, el('label', { for: `first-${k}` }, lineMark(k), t(`firstAsk.${k}`)), says[k], sliders[k]);
  };
  const rows = KEYS.map(slide);
  // How far each may go: some cash is left, and the return stays above the growth that goes on for ever.
  const limits = () => {
    const m = newModel(c()), s = m.scenarios[0], e = eff(s), low = Math.min(...s.path.margin), room = Math.min(...e.ret) - s.path.growth.at(-1) - 0.02;
    const ends = { growth: [-10, 15], margin: [Math.max(-20, -Math.floor((low - 0.01) * 100)), 20], ret: [Math.max(-3, -Math.floor(room * 400) / 4), 6] };
    for (const k of KEYS) { sliders[k].min = Math.min(0, ends[k][0]); sliders[k].max = ends[k][1]; first.by[k] = clamp(first.by[k], sliders[k].min / 100, sliders[k].max / 100); sliders[k].value = first.by[k] * 100; }
  };
  const pick = el('select', { id: 'first-stock', 'aria-label': t('firstStock'), onchange: (e) => { first.id = e.target.value; first.by = { growth: 0, margin: 0, ret: 0 }; limits(); draw(); } }, ids.map((id) => el('option', { value: id, selected: id === first.id }, state.companies[id].name)));
  limits(); draw();
  return el('section', { class: 'first', id: 'first', 'aria-label': t('firstTitle') },
    el('div', { class: 'first-words' }, head, el('p', {}, t('firstText')), el('p', {}, t('firstText2')),
      el('div', { class: 'first-ways' }, el('button', { class: 'btn', id: 'first-open', onclick: () => openFirst(c()) }, t('firstOpen')),
        el('button', { class: 'link-btn', id: 'first-why', onclick: () => { go('about'); setTimeout(() => $('#about-worth')?.scrollIntoView({ block: 'start' }), 60); } }, t('firstWhy')))),
    el('div', { class: 'first-try' }, el('div', { class: 'first-pick' }, el('label', { for: 'first-stock' }, t('firstTry')), pick), el('div', { class: 'first-two' }, el('div', {}, rows), bill)),
    el('button', { class: 'first-close', id: 'first-close', title: t('firstClose'), 'aria-label': t('firstClose'), onclick: fold(false) }, '×'));
}
/** A row of cards under the finger, or still gliding, is not drawn again: that would stop it halfway. What is to be drawn waits until it rests (founder, decision 304). */
const SLIDING = '.top-lists, #results, .result-list, #all-stocks .filters, #first input';
let slideHeld = false, slideMoved = false, slidAt = 0;
document.addEventListener('touchstart', (e) => { slideHeld = !!e.target.closest?.(SLIDING); slideMoved = false; }, { passive: true, capture: true });
document.addEventListener('touchmove', () => { slideMoved = slideHeld; }, { passive: true, capture: true });
// Let go after a move, the row has still to settle: the time counts from here, also when the phone was too busy to say that it moved.
for (const x of ['touchend', 'touchcancel']) document.addEventListener(x, (e) => { if (e.touches.length) return; if (slideHeld && slideMoved) slidAt = Date.now(); slideHeld = false; }, { passive: true, capture: true });
// The same for the mouse and the keys on the sliders at the top.
document.addEventListener('input', (e) => { if (e.target.closest?.('#first')) slidAt = Date.now(); }, true);
document.addEventListener('scroll', (e) => { if (e.target.matches?.(SLIDING)) slidAt = Date.now(); }, { passive: true, capture: true });
/** A row of cards that slides with the mouse as it does under a finger: dragged sideways, or by the arrow at the end that hides more (founder, decision 311). */
function slideRow(row) {
  const cards = () => [...row.children], room = () => row.scrollWidth - row.clientWidth;
  const step = (way) => { const [a, b] = cards(); row.scrollBy({ left: way * (b ? b.offsetLeft - a.offsetLeft : row.clientWidth), behavior: 'smooth' }); };
  const arrow = (way, name) => el('button', { class: `slide-go ${name}`, type: 'button', hidden: true, title: t(name === 'back' ? 'slideBack' : 'slideOn'), 'aria-label': t(name === 'back' ? 'slideBack' : 'slideOn'), onclick: () => step(way) }, way < 0 ? '‹' : '›');
  const back = arrow(-1, 'back'), on = arrow(1, 'on');
  const mark = () => { back.hidden = row.scrollLeft < 2; on.hidden = room() - row.scrollLeft < 2; row.classList.toggle('slides', room() > 1); };
  row.addEventListener('scroll', mark, { passive: true });
  new ResizeObserver(mark).observe(row);
  row.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || room() < 2) return;
    const from = e.clientX, left = row.scrollLeft, over = new AbortController(), listen = (type, f) => window.addEventListener(type, f, { signal: over.signal });
    let moved = false;
    const end = () => {
      over.abort(); if (!moved) return;
      slideHeld = false; slidAt = Date.now();
      // It comes to rest at the start of the nearest card, as on a phone. A drag is no press on the line it began on.
      const first = cards()[0].offsetLeft, at = Math.min(room(), cards().map((x) => x.offsetLeft - first).reduce((a, b) => (Math.abs(b - row.scrollLeft) < Math.abs(a - row.scrollLeft) ? b : a)));
      row.scrollTo({ left: at, behavior: 'smooth' });
      setTimeout(() => row.classList.remove('dragged'), 400);
      const stop = (x) => { x.preventDefault(); x.stopPropagation(); };
      window.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', stop, true), 0);
    };
    listen('pointermove', (x) => { if (!moved && Math.abs(x.clientX - from) < 6) return; if (!moved) { moved = slideHeld = true; row.classList.add('dragged'); } row.scrollLeft = left - (x.clientX - from); });
    listen('pointerup', end); listen('pointercancel', end); listen('blur', end);
  });
  return el('div', { class: 'slide-row' }, row, back, on);
}
const waiting = new Map();
function whenAtRest(name, draw) {
  if (!slideHeld && Date.now() - slidAt > 350) return false;
  clearTimeout(waiting.get(name));
  waiting.set(name, setTimeout(draw, 200));
  return true;
}
function renderHome() {
  if ($('#screen-home .top-lists') && !$('#screen-home').hidden && whenAtRest('home', () => { if (state.screen === 'home') renderHome(); })) return;
  if (!state.social) return;
  const rows = state.order.map((id) => { const c = state.companies[id]; const k = consensus(id); return { id, c, price: c.marketPrice, value: k.value, n: k.n }; }).filter((r) => r.value != null);
  const { under, over } = rankGaps(rows, 5), gapRow = (r) => ({ name: r.c.name, note: r.n > 2 ? r.c.ticker : `${r.c.ticker}, ${nAnalysts(r.n)}`, value: el('strong', {}, gapWords(r.gap)), open: () => openCompany(r.id) });
  const ranks = priced()
    ? [shortBox('rank-under', t('rankUnderTitle'), under.map(gapRow), t('rankNote', { provider: provider.name })), shortBox('rank-over', t('rankOverTitle'), over.map(gapRow), t('rankNote', { provider: provider.name }))]
    : [];
  // A key being typed in the welcome is not lost when the page is drawn again.
  const typing = document.activeElement?.id === 'start-key', start = startCard(), onFirst = document.activeElement?.closest?.('#first') ? document.activeElement.id : null;
  // The short lists: five over the stocks, in one row that slides on a small screen; the others lower down (founder, decision 289). A row stays where the hand left it.
  const lists = [...ranks, ...sideBoxes()], TOP = 5, slid = ['.top-lists', '#results', '.today-two', '#all-stocks .filters'].map((x) => [x, $(x)?.scrollLeft ?? 0]);
  $('#screen-home').replaceChildren(
    firstCard(),
    // The market of the day at the top, then the stocks the analysts cover (founder, decisions 196 and 197).
    priced() ? marketsCard() : '',
    slideRow(el('div', { class: 'home-lists top-lists' }, lists.slice(0, TOP))),
    resultsCards(), // what is due and what came out, still over the stocks (founder, decision 290)
    todayCard(), // the news that could move a forecast, in a box of its own (founder, decision 325)
    el('div', { class: 'home-stocks' }, stocksCard()),
    topAnalysesCard(),
    // The one way to the sectors (founder, decision 206): not in the header, nor in the menu.
    sectorsCard(),
    state.allAnalysts ? el('div', { class: 'card', id: 'all-analysts' }, el('h2', {}, t('allAnalystsTitle', { n: state.social.analysts.length })), help(fromWords('analysts')), analystsTable()) : '',
    lists.length > TOP ? el('div', { class: 'home-lists' }, lists.slice(TOP)) : '',
    start ?? '',
    talkCard({ kind: 'all' }));
  for (const [x, left] of slid) if (left && $(x)) $(x).scrollLeft = left;
  if (typing) $('#start-key')?.focus({ preventScroll: true });
  if (onFirst) $(`#${onFirst}`)?.focus({ preventScroll: true });
}

// ---------- X: sign in, share, follow ----------
// Sign in opens X's own sign-in page (decision 031), through the local server: nobody types a name here. Sharing
// and following open X's own pages too, where the person confirms.
// X's own logo, as X publishes it (a filled shape, not a drawn cross).
const X_LOGO = '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>';
const xIcon = () => { const s = svg('svg', { viewBox: '0 0 24 24', class: 'x-logo', 'aria-hidden': 'true' }); s.innerHTML = X_LOGO; return s; };
// "Sign in with", then the logo in place of the letter X. Screen readers get the whole sentence.
const xWords = (key) => [el('span', { 'aria-hidden': 'true' }, t(key).replace(/\s*X$/, '')), xIcon(), el('span', { class: 'sr-only' }, t(key))];
/** The right of the header: About, the way to sign in, and one button, with the picture and the X name, that opens all that is one's own: the panel My stocks, with My profile on top (decision 207). */
function renderAccount() {
  $('#account').replaceChildren(
    el('a', { class: 'icon-btn', id: 'our-x-btn', href: OUR_X, target: '_blank', rel: 'noopener noreferrer', title: t('ourX'), 'aria-label': t('ourX') }, xIcon()),
    el('a', { class: 'icon-btn', id: 'our-code-btn', href: OUR_CODE, target: '_blank', rel: 'noopener noreferrer', title: t('ourCode'), 'aria-label': t('ourCode') }, codeIcon()),
    el('button', { id: 'about-btn', onclick: () => go('about') }, t('nav.about')),
    state.x ? '' : el('button', { class: 'btn small x-btn', id: 'sign-in-btn', onclick: openSignIn }, el('span', { class: 'full' }, xWords('signInX')), el('span', { class: 'brief' }, t('signInShort'))),
      el('button', { id: 'account-btn', title: t('myMenu'), 'aria-label': state.x ? `${t('myMenu')}, @${state.x.handle}` : t('myMenu'), 'aria-expanded': String(mineShown()), 'aria-controls': 'mine-panel', onclick: pressMine, onpointerenter: hoverMine, onpointerleave: hoverMineOff },
        pictureFor(analyst('me')) ? avatar(analyst('me')) : icon('analyst'), state.x ? el('span', { class: 'handle' }, `@${state.x.handle}`) : null, el('span', { class: 'open-mark', 'aria-hidden': 'true' }, '▾')));
  markAccount();
  renderMine();
}
function setX(handle, pass, picture, session, id, page) {
  if (!handle && signedIn()) tell({ do: 'signout' }, { quiet: true });
  Object.assign(limited, { own: null, given: [], people: [] }); // what was shared with one person is not for the next one here
  if (!handle && state.x?.pass) fetch(`${API}/api/x/forget`, { headers: { 'x-pass': state.x.pass } }).catch(() => {});
  state.x = handle ? { handle, ...(pass ? { pass } : {}), ...(picture ? { picture } : {}), ...(session ? { session, id } : {}), ...(page ? { page } : {}) } : null;
  store.set('x', state.x);
  if (!state.x) { state.care = null; applyShared(); }
  renderAccount(); closeSheet(); go(myTab() ?? state.screen, { id: state.pageId, scroll: false });
}
async function openSignIn({ again = false } = {}) {
  if (signedIn() && again !== true) { go('settings'); return; }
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
  if (p?.handle) { setX(p.handle, p.pass, p.picture, p.session, p.id, p.page && { ...p.page, name: p.name }); toast(t('signedInAs', { handle: p.handle })); return true; } else toast(t('signInError.failed'));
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
  const go = el('a', { class: 'btn x-btn', id: 'x-open', target: '_blank', rel: 'noopener noreferrer', onclick: (e) => { if (box.value.trim()) { noteWork(v.company, { x: new Date().toISOString() }); noteEvent(v.company, 'x'); closeSheet(); drawWorkFacts(); } else e.preventDefault(); } }, xWords('postOpen'));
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

// DeAnalyst's own account on X: in the header (decision 160), at the foot of every page, and in About.
const OUR_X = 'https://x.com/deanalystorg';
const ourXLink = () => el('a', { class: 'our-x', href: OUR_X, target: '_blank', rel: 'noopener noreferrer' }, xWords('ourX'));
// The code of the site, on GitHub: the repository of the pages, which is public (decision 233). At the foot of every page and in About.
const OUR_CODE = 'https://github.com/Charles0xhorizonxyz/deanalyst-site';
const GITHUB_LOGO = '<path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>';
const codeIcon = () => { const s = svg('svg', { class: 'x-logo code-logo', viewBox: '0 0 16 16', 'aria-hidden': 'true' }); s.innerHTML = GITHUB_LOGO; return s; };
const ourCodeLink = () => el('a', { class: 'our-x our-code', href: OUR_CODE, target: '_blank', rel: 'noopener noreferrer' }, t('ourCode'), codeIcon());
const ourCodeLogo = () => el('a', { class: 'our-x our-code', href: OUR_CODE, target: '_blank', rel: 'noopener noreferrer', title: t('ourCode'), 'aria-label': t('ourCode') }, codeIcon());
/** At the foot of the page the logo is enough. */
const ourXLogo = () => el('a', { class: 'our-x', href: OUR_X, target: '_blank', rel: 'noopener noreferrer', title: t('ourX'), 'aria-label': t('ourX') }, xIcon());

// ---------- Who sees an analysis (decision 217) ----------
// Saved: in this browser only. Shared: on the server, with those chosen. Published: for everyone. limited: what the server says of the analyses not for everyone,
// one's own and those shared with one; own is null until it has been read.
const limited = { own: null, theirs: [], people: [] };
const canLimit = () => !!state.shared?.can?.includes('audience');
const canOnX = () => !!state.shared?.can?.includes('onx');
const givenWorks = () => limited.theirs.filter((v) => !limited.own?.some((x) => x.id === v.id));
/** 'me', 'all', 'link', 'followers' or 'people'. */
const seenBy = (v) => (v.sent ? 'all' : v.audience ? v.audience.to : 'me');
const seenWords = (v) => {
  const to = seenBy(v), out = to === 'me' ? myVersions(v.company).find((x) => x.id !== v.id && rootOf(x) === rootOf(v) && seenBy(x) !== 'me' && whenOf(x) < whenOf(v)) : null;
  if (out) return t(out.sent ? 'seenBy.next' : 'seenBy.nextShared');
  const n = v.audience?.people?.length ?? 0; return to === 'people' ? t(n === 1 ? 'seenBy.person' : 'seenBy.people', { n, name: `@${v.audience.people?.[0]?.handle}` }) : t(to === 'all' && v.onX ? 'seenBy.onX' : `seenBy.${to}`);
};
const seenTag = (v) => el('span', { class: `tag seen seen-${seenBy(v)}`, title: v.audience?.people ? v.audience.people.map((x) => `@${x.handle}`).join(', ') : null }, seenWords(v));
const linkOfWork = (v) => `${location.origin}${location.pathname}#shared/${encodeURIComponent(rootOf(v))}/${encodeURIComponent(v.audience.key)}`;
async function copyLink(v) {
  const link = linkOfWork(v);
  try { await navigator.clipboard.writeText(link); toast(t('linkCopied')); } catch { openSheet(el('div', {}, el('h2', {}, t('linkTitle')), el('p', { style: 'overflow-wrap:anywhere;user-select:all' }, link))); }
}
const linkBtn = (v) => (v.audience?.key ? el('button', { class: 'btn small ghost', 'data-copy-link': v.id, onclick: () => copyLink(v) }, t('linkCopy')) : null);
/** The choice of who sees an analysis, in three levels (decision 328): private, for those one names; public on the site; public, and our X account may show it.
 * v: the one it starts from, or null. asked(): { to, names, talk, onX }, or null after saying what is missing. */
function audiencePicker(v, { c, change = () => {} }) {
  const now = v ? seenBy(v) : 'all', kinds = canLimit() || (v && v.audience) ? ['people', 'followers', 'link', 'me'] : ['me'], first = kinds.includes(now) ? now : kinds[0], x = canOnX(), start = now !== 'all' ? 'private' : v?.onX && x ? 'x' : 'all';
  const names = el('input', { type: 'text', id: 'seen-names', autocomplete: 'off', spellcheck: 'false', placeholder: t('seenNamesHint'), 'aria-label': t('seenNames'), value: (v?.audience?.people ?? []).map((x) => `@${x.handle}`).join(', ') });
  const chat = chatChoice() ? el('label', { class: 'choice sub-choice', id: 'chat-choice' }, el('input', { type: 'checkbox', id: 'share-chat', checked: v?.talk !== false }), el('span', {}, el('strong', {}, t('shareChat')), el('span', { class: 'small muted' }, ` ${t('shareChatNote')}`))) : null;
  const level = () => node.querySelector('input[name=level]:checked').value, to = () => (level() === 'private' ? node.querySelector('input[name=share]:checked').value : 'all'), own = el('div', { class: 'sub-choice' }, names);
  const show = () => { if (chat) { chat.hidden = to() !== 'all'; if (!chat.hidden) node.querySelector(`#level-${level()}`).closest('label').after(chat); } some.hidden = level() !== 'private'; own.hidden = to() !== 'people'; change(to()); };
  const pick = (name, id, k, on, title, note) => el('label', { class: 'choice' }, el('input', { type: 'radio', name, id, value: k, checked: on }), el('span', {}, el('strong', {}, title), el('span', { class: 'small muted' }, ` ${note}`)));
  const some = el('div', { class: 'sub-choice', id: 'private-choice', role: 'radiogroup', 'aria-label': t('level.private') }, kinds.map((k) => [pick('share', `share-${k}`, k, k === first, t(`share.${k}`), t(`shareNote.${k}`)), k === 'people' ? own : null]));
  const node = el('div', { class: 'field', id: 'who-sees', role: 'radiogroup', 'aria-label': t('shareChoice'), onchange: show },
    el('div', { class: 'choice-head' }, t('shareChoice')),
    pick('level', 'level-private', 'private', start === 'private', t('level.private'), t(kinds.length > 1 ? 'levelNote.private' : 'levelNote.me')), some,
    pick('level', 'level-all', 'all', start === 'all', t('level.all'), `${t('levelNote.all')}${c.id.startsWith('cik-') ? ` ${t('shareFound')}` : ''}`),
    x ? pick('level', 'level-x', 'x', start === 'x', t('level.x'), t('levelNote.x')) : null, chat,
    signedIn() ? null : el('p', { class: 'small muted' }, t('shareNeedsX')));
  show();
  return { node, to, asked: () => {
    if (to() !== 'people') return { to: to(), talk: $('#share-chat')?.checked !== false, ...(level() === 'x' ? { onX: true } : {}) };
    const xs = names.value.split(/[\s,;]+/).map((x) => x.replace(/^(https?:\/\/)?(www\.)?(x|twitter)\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '')).filter(Boolean), bad = xs.find((x) => !/^[A-Za-z0-9_]{1,15}$/.test(x));
    if (!xs.length || bad || xs.length > 50) { toast(bad ? t('seenNameBad', { name: bad }) : t(xs.length ? 'seenNamesMany' : 'seenNamesNone')); names.focus(); return null; }
    return { to: 'people', names: xs };
  } };
}
const audienceFor = ({ to, names }) => (to === 'all' ? null : { to, ...(names ? { names } : {}) });
/** Changes who sees an analysis of one's own, wherever it is now. */
function openAudience(v) {
  const c = state.companies[v.company], pick = audiencePicker(v, { c });
  const done = el('button', { class: 'btn', id: 'audience-save', onclick: async () => {
    const a = pick.asked();
    if (!a) return;
    if (a.to === 'me') { if (seenBy(v) === 'me') closeSheet(); else await takeBack(v); return; }
    if (a.to === 'all' && !v.summary) { openSummary(v, a); return; }
    if (!signedIn()) { store.set('publishAfter', { id: v.id, a }); askSignIn('signInToPublish'); return; }
    done.disabled = true;
    const ok = await shareAs(v, a);
    done.disabled = false;
    if (ok) afterShare(ok, a);
  } }, t('audienceSave'));
  openSheet(el('div', { id: 'audience-sheet' }, el('h2', {}, t('shareChoice')), el('p', { class: 'small' }, t('seenNow'), ' ', seenTag(v)), pick.node, el('div', { class: 'row' }, done, el('button', { class: 'btn ghost', onclick: closeSheet }, t('cancelKey')))));
}
/** Sends an analysis kept here, or changes who sees the one already there. Gives it as it stands now, or null. */
async function shareAs(v, a) {
  v = { ...v, talk: a.to === 'all' && a.talk === false ? false : undefined, onX: a.to === 'all' && a.onX ? true : undefined };
  if (seenBy(v) === 'me') return sendWork(v, audienceFor(a));
  const r = await tell({ do: 'audience', id: v.id, audience: audienceFor(a), ...(a.to === 'all' ? { summary: v.summary } : {}), ...(v.talk === false ? { talk: false } : {}), ...(v.onX ? { onX: true } : {}) });
  if (!r) return null;
  if (v.sent && a.to !== 'all') { notePublished(v.company); noteEvent(v.company, 'takenBack'); }
  const done = placeWork(r.work);
  // To fewer people, every version follows; to everyone, this one alone.
  if (!done.sent) state.published = state.published.map((x) => (x.id !== done.id && rootOf(x) === rootOf(done) && (x.sent || x.audience) ? { ...x, sent: false, shared: false, audience: done.audience } : x));
  keepLimited(); keepPublished();
  return done;
}
function afterShare(done, a) {
  closeSheet(); toast(t(a.onX ? 'shareDone.x' : `shareDone.${a.to}`)); go('analysis', { id: done.id });
  if (a.to === 'all') openPost(done, true); else if (a.to === 'link') copyLink(done);
}
/** What the server gave back of one's own, as it is kept here. */
const ownWork = (w) => (w.audience ? { ...w, analyst: 'me', shared: false, sent: false } : { ...w, analyst: 'me', shared: true, sent: true, audience: undefined });
function placeWork(w) { const done = ownWork(w); state.published = state.published.map((x) => (x.id === done.id ? done : x)); return done; }
const keepLimited = () => { if (limited.own) limited.own = state.published.filter((v) => v.audience); };
/** An analysis opened by its link: read once, then shown as any other. */
async function openShared(id, key) {
  const x = await fetch(`${API}/api/shared/open`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, key }) }).then((r) => (r.ok ? r.json() : null), () => null);
  const mineToo = state.published.find((v) => rootOf(v) === id);
  if (mineToo) { go('analysis', { id: mineToo.id, replace: true }); return; }
  if (x && !state.shared) await readShared({ draw: false });
  if (!x || !state.companies[x.work.company]) { go('home', { replace: true }); toast(t(x ? 'linkCompany' : 'linkGone')); return; }
  limited.linked = [...(limited.linked ?? []).filter((y) => y.work.id !== x.work.id), { ...x, key }];
  applyShared();
  go('analysis', { id: x.work.id, replace: true });
}
// ---------- The shared place (decision 103) ----------
// Published analyses, chats, likes, stars and follows are on the server, under each person's X name. Anyone reads; writing asks for the
// session given at the sign-in. Private analyses and drafts stay in this browser and are never sent.
let aiOnly = { analysts: [], valuations: [] };
const signedIn = () => !!state.x?.session;
const keepPublished = () => store.set('published2', state.published);
const COLOURS = ['#2B3F73', '#2F6DB5', '#6B4E9B', '#1F7A6B', '#9C3B2E', '#8A5A1C', '#4B6B2F', '#7A3560'];
const likesOf = (id) => Math.max(0, (state.shared?.likes[id] ?? 0) - (signedIn() && state.likes.has(id) ? 1 : 0)); // one's own is added where it is shown
/** Puts what the server gave beside the AI analysts. One's own work there is one's own here, on every device. */
function applyShared(shared = state.shared) {
  if (!shared || !state.social) return;
  if (!signedIn()) Object.assign(limited, { own: null, given: [], people: [] });
  const d = state.shared = movedShared(shared, nowId);
  if (d.swarms && JSON.stringify(d.swarms) !== state.swarmsRead) readSwarms(d.swarms);
  const me = signedIn() ? state.x.id : null, here = new Set(state.published.filter((v) => v.sent).map((v) => v.id));
  const person = (p) => ({ id: p.id, name: `@${p.handle}`, realName: p.name, handle: p.handle, x: p.handle, initials: p.handle.slice(0, 2).toUpperCase(), colour: COLOURS[Number(p.id.slice(-3).replace(/\D/g, '')) % COLOURS.length], since: p.since, picture: p.picture, bio: '', followers: d.followers[p.id] ?? 0 }), persons = d.people.filter((p) => p.id !== me).map(person);
  const works = d.works.filter((v) => v.analyst !== me && !here.has(v.id)), writers = new Set(d.works.map((v) => v.analyst));
  const rated = (v) => { const [total, n] = d.stars[v.id] ?? [0, 0], own = signedIn() ? state.ratings[v.id] ?? 0 : 0, count = n - (own && n ? 1 : 0); return { ...v, ratings: { count, average: count ? (total - own) / count : 0 } }; };
  if (!signedIn()) state.crews = state.crewWorks = state.homes = null;
  // The swarms of guests: those open to everyone, and one's own (decision 265).
  const homes = state.homes ?? [];
  for (const h of homes) if (!state.swarms?.[h.id]) state.swarms = { ...state.swarms, [h.id]: { analysts: [], ...h.page } };
  setGuests([...homes, ...Object.entries(state.swarms ?? {}).filter(([id, x]) => x.guest && !homes.some((h) => h.id === id)).map(([id, x]) => ({ id, name: x.guest.name }))]);
  state.social.analysts = [...aiOnly.analysts.map((p) => ({ ...p, ...swarmDress(p), ...crewDress(p), followers: d.followers[p.id] ?? 0 })), ...madeAnalysts().map((p) => ({ ...p, followers: d.followers[p.id] ?? 0 })), ...persons.filter((p) => writers.has(p.id))];
  const linked = limited.linked ?? [], more = [...limited.people, ...linked.map((y) => y.person)].filter((p, i, xs) => p.id !== me && !persons.some((x) => x.id === p.id) && xs.findIndex((x) => x.id === p.id) === i).map(person);
  state.social.readers = [...persons.filter((p) => !writers.has(p.id)), ...more];
  limited.theirs = [...(limited.given ?? []), ...linked.map((y) => ({ ...y.work, key: y.key }))].filter((v, i, xs) => v.analyst !== me && xs.findIndex((x) => x.id === v.id) === i).map((v) => ({ ...v, shared: false, given: true }));
  state.social.valuations = [...aiOnly.valuations, ...swarmWorks(), ...works].map(rated);
  state.social.posts = d.posts.map((x) => ({ ...x, who: x.who === me && me ? 'me' : x.who, shared: true, likes: likesOf(x.id) }));
  // Stars given to an earlier version of an AI analyst's work count for it.
  const known = new Set(state.social.valuations.map((v) => v.id));
  if ([...Object.keys(d.stars), ...Object.keys(state.ratings)].some((id) => /^ai-/.test(id) && !known.has(id))) needEarlier();
  if (me) {
    const mine = d.works.filter((v) => v.analyst === me).map((v) => rated({ ...v, analyst: 'me', shared: true, sent: true })), ids = new Set(mine.map((v) => v.id));
    // Taken back on another device, or hidden: here it is one's own only.
    const closed = (limited.own ?? []).filter((v) => !ids.has(v.id)); closed.forEach((v) => ids.add(v.id));
    // Those shared with some only are told apart from those taken back once the server has said which are there.
    const rest = state.published.filter((v) => !ids.has(v.id)).map((v) => (limited.own && (v.sent || v.audience) ? { ...v, sent: false, shared: false, audience: undefined } : v));
    const when = (v) => v.at ?? `${v.date}T00:00:00.000Z`;
    state.published = [...mine, ...closed, ...rest].sort((a, b) => when(b).localeCompare(when(a)));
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
  if (!state.social || busy || myTab() || !$('#sheet').hidden || !['home', 'stock', 'analysis', 'analyst', 'swarm', 'about'].includes(state.screen) || (state.screen === 'swarm' && state.swarmDraft) || (state.screen === 'analyst' && state.analystDraft)) return;
  renderPage(); renderStrip();
}
const moveWork = (w) => ({ ...w, company: nowId(w.company) });
/** What only the person sees of their own: likes, stars, follows, and the analyses not for everyone. A session that has ended is said, and they are signed out here. */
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
  state.crews = m.crews ?? null; state.crewWorks = m.crewWorks ?? null; state.homes = m.homes ?? null; state.keys = m.keys ?? {};
  if (m.stopped) toast(t('tellError.stopped'));
  limited.own = (m.works ?? []).map((w) => ownWork(moveWork(w))); limited.given = (m.theirs?.works ?? []).map(moveWork); limited.people = m.theirs?.people ?? [];
  applyShared();
  await joinStocks(m.stocks);
}
/** Just signed in: what was marked in this browser before goes along, then everything is read again. */
async function firstSteps() {
  if (!signedIn()) return;
  if (Object.keys(state.ratings).some((id) => /^ai-/.test(id))) await readEarlier();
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
async function sendWork(v, audience = null) {
  if (audience && !canLimit()) { toast(t('tellError.refused')); return null; } // an older server would publish it for everyone
  const r = await tell({ do: 'work', work: v, ...(audience ? { audience } : {}) });
  if (!r) return null;
  const done = ownWork(r.work), old = rootOf(v), root = rootOf(done);
  state.published = [done, ...state.published.filter((x) => x.id !== v.id && x.id !== done.id).map((x) => (rootOf(x) === old && !x.sent && !x.audience ? { ...x, root } : x))];
  keepLimited(); keepPublished();
  if (audience) return done;
  noteWork(done.company, { published: workLog(done.company).published ?? done.at });
  notePublished(done.company);
  return done;
}
async function publishKept(v, a) {
  if (a.to === 'all' && !v.summary) { openSummary(v, a); return; }
  if (!signedIn()) { store.set('publishAfter', { id: v.id, a }); askSignIn('signInToPublish'); return; }
  const done = await shareAs(v, a);
  if (done) afterShare(done, a);
}
/** An analysis kept without a word about it gets one before it is published. */
function openSummary(v, a) {
  const box = el('textarea', { rows: 3, maxlength: '500', placeholder: t('summaryPlaceholder'), 'aria-label': t('summaryLabel') });
  openSheet(el('div', { id: 'add-summary' }, el('h2', {}, t('summaryLabel')), el('p', { class: 'small muted' }, t('summaryFirst')), box,
    el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => { v.summary = box.value.trim(); if (!v.summary) { box.focus(); return; } keepPublished(); closeSheet(); publishKept(v, a); } }, t('publishButton')))));
  box.focus();
}
/** The analysis one chose to publish before signing in, once back from X. */
async function publishWaiting() {
  const wait = store.get('publishAfter', null), id = wait?.id ?? wait, a = wait?.a ?? { to: 'all' }, v = id && state.published.find((x) => x.id === id);
  if (!id || !signedIn()) return;
  store.set('publishAfter', null);
  if (v && !v.sent) await publishKept(v, a);
}
/** Takes an analysis off the site, all versions of it; it stays in this browser. */
async function takeBack(v) {
  if (!signedIn()) { askSignIn('signInToMark'); return; }
  if (!await ask({ title: t('takeBackTitle'), text: t('takeBackAsk'), yes: t('takeBack') })) return;
  if (v.sent) notePublished(v.company);
  if (!await tell({ do: 'remove', kind: 'work', id: v.id })) return;
  if (v.sent) noteEvent(v.company, 'takenBack');
  state.published = state.published.map((x) => (rootOf(x) === rootOf(v) ? { ...x, sent: false, shared: false, audience: undefined } : x));
  keepLimited(); keepPublished(); toast(t('takenBack')); renderPage();
}
function askSignIn(why) {
  openSheet(el('div', { id: 'sign-in' }, el('h2', {}, t('signInX')), el('p', {}, t(why)), el('p', { class: 'small muted' }, t('signInKept')),
    el('button', { class: 'btn x-btn', onclick: openSignIn }, xWords('signInX'))));
}
/** Whether the server lets one choose if an analysis shows in the chats: one of before decision 139 does not. */
const chatChoice = () => signedIn() && !!state.shared?.can?.includes('talk');
/** Shows an analysis of one's own in the chats, or takes it out of them. It stays published. */
async function setChat(v, on) {
  if (!await tell({ do: 'talk', id: v.id, on })) return;
  state.published = state.published.map((x) => (x.id === v.id ? { ...x, talk: on ? undefined : false } : x)); keepPublished();
  noteEvent(v.company, on ? 'chatOn' : 'chatOff');
  await readShared({ draw: false }); toast(t(on ? 'chatShown' : 'chatLeft')); renderPage();
}
async function leaveChat(v) { if (await ask({ title: t('chatLeaveTitle'), text: t('chatLeaveAsk'), yes: t('remove') })) await setChat(v, false); }
/** Under a post or an analysis: take back one's own, report another's; a moderator may hide it. `local`: written before the shared place, here only. */
function careActs(kind, id, p, local = false) {
  if (p.id === 'me') return kind === 'post' ? el('button', { class: 'act', 'data-remove': id, onclick: async () => {
    if (!await ask({ title: t('removeTitle'), text: t('removeAsk'), yes: t('remove') })) return;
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
/** For the one who looks after the place: the AI analysts' reviews written on the server, which wait for a yes (decision 149). */
function reviewsCard() {
  const r = state.care?.reviews;
  if (!r) return null;
  const name = (id) => state.companies[id]?.name ?? id, mean = (xs) => (xs.length && xs.every((x) => x != null) ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const decide = async (x, on) => {
    if (!await ask({ title: name(x.company), text: t(on ? 'deskYesAsk' : 'deskNoAsk'), yes: t(on ? 'deskYes' : 'deskNo') }) || !await tell({ do: 'review', id: x.company, on })) return;
    if (on) toast(t('deskOnline'));
    await readMine(); renderPage();
  };
  return el('div', { class: 'card', id: 'desk' }, el('h2', {}, t('deskTitle')), el('p', { class: 'small muted' }, t(r.on ? 'deskSpent' : 'deskOff', { spent: r.spent.toFixed(2), limit: r.limit })),
    r.list.length ? null : el('p', { class: 'muted' }, t('deskNone')),
    r.list.map((x) => { const was = x.reviews.every((v) => v.was > 0) ? median(x.reviews.map((v) => v.was)) : null; return el('div', { class: 'hyp', 'data-desk': x.company }, el('strong', {}, name(x.company)), el('div', {}, t(was == null ? 'deskFirst' : 'deskAverage', { now: money(median(x.reviews.map((v) => v.value))), was: money(was ?? 0), price: money(x.price) })),
      x.reviews.map((v) => el('details', {}, el('summary', {}, t(v.was == null ? 'deskOneFirst' : 'deskOne', { name: analyst(v.analyst)?.name ?? v.analyst, now: money(v.value), was: money(v.was ?? 0) })), el('p', {}, v.summary),
        Object.entries(v.why).map(([k, s]) => el('p', { class: 'small' }, el('span', { class: 'muted' }, `${k === 'changed' ? t('whatChanged') : t(`reasonNames.${k}`)}: `), s)), v.look.length ? el('p', { class: 'small' }, t('deskLook', { list: v.look.join('; ') })) : null)),
      el('div', { class: 'row' }, el('button', { class: 'btn small', 'data-yes': x.company, onclick: () => decide(x, true) }, t('deskYes')), el('button', { class: 'btn small ghost', 'data-no': x.company, onclick: () => decide(x, false) }, t('deskNo')))); }),
    r.failed.map((x) => el('p', { class: 'small' }, t('deskFailed', { name: name(x.company), n: x.n, why: x.why }))),
    r.on && r.last ? el('p', { class: 'small muted' }, t('deskLast', { date: shortDate(r.last.at.slice(0, 10)), said: r.last.said.join('; ') })) : null);
}
/** For those who look after the place: what was reported, what is hidden, who is stopped. */
function careCard() {
  const m = state.care;
  if (!m) return null;
  const line = (words, ...acts) => el('div', { class: 'hyp' }, words, el('div', { class: 'acts' }, acts)), act = (words, what) => el('button', { class: 'act', onclick: () => careDo(what) }, t(words));
  return el('div', { class: 'card', id: 'care' }, el('h2', {}, t('careTitle')), m.reports.length ? null : el('p', { class: 'muted' }, t('careNone')),
    m.reports.map((r) => line([el('div', { class: 'small muted' }, t('careLine', { by: r.by, who: r.who ?? '–', why: t(`reportWhy.${r.why}`) })), el('div', {}, r.text || '–')],
      r.who ? [act('hide', { do: 'hide', kind: r.kind, id: r.id }), act('careStop', { do: 'ban', id: r.whoId })] : null, act('careSettled', { do: 'settled', id: r.id }))),
    m.hidden.length ? [el('h3', {}, t('careHidden')), m.hidden.map((id) => line(el('span', { class: 'small' }, m.hiddenWords?.[id] ?? id), act('careShow', { do: 'hide', kind: id.startsWith('p-') ? 'post' : 'work', id, on: false })))] : null,
    m.banned.length ? [el('h3', {}, t('careStopped')), m.banned.map((p) => line(`@${p.handle}`, act('careAllow', { do: 'ban', id: p.id, on: false })))] : null);
}
/** For those who look after the place: who is invited to bring a swarm (decision 265). */
function guestsCard() {
  const xs = state.care?.guests, g = (k, more) => t(`guests.${k}`, more);
  if (!xs) return null;
  const said = el('p', { class: 'small', role: 'status' }), handle = el('input', { type: 'text', id: 'guest-handle', maxlength: 16, placeholder: '@name', 'aria-label': g('handle') }), name = el('input', { type: 'text', id: 'guest-name', maxlength: 40, 'aria-label': g('name') });
  const send = async (what) => { let r = null, body = null; try { r = await fetch(`${API}/api/shared/do`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-session': state.x.session }, body: JSON.stringify(what) }); body = await r.json(); } catch { /* said below */ } if (!r?.ok) { said.textContent = ['handle', 'name', 'names', 'had', 'used'].includes(body?.error) ? g(`errors.${body.error}`) : t(`tellError.${body ? 'refused' : 'network'}`); return false; } await readShared({ draw: false }); await readMine(); renderPage(); return true; };
  return el('div', { class: 'card', id: 'guests' }, el('h2', {}, g('title')), help(g('help')),
    xs.map((x) => el('div', { class: 'hyp', 'data-guest': x.id }, el('strong', {}, x.name), el('div', { class: 'small muted' }, g(x.taken ? 'taken' : 'waits', { owner: x.owner, date: shortDate(x.at.slice(0, 10)), analysts: x.analysts, works: x.works })), el('div', { class: 'acts' }, x.analysts ? null : el('button', { class: 'act', onclick: async () => { if (await ask({ title: x.name, text: g('backAsk', { owner: x.owner }), yes: g('back') })) await send({ do: 'uninvite', id: x.id }); } }, g('back')),
      x.whoId && !state.care.banned.some((p) => p.id === x.whoId) ? el('button', { class: 'act', 'data-stop': x.id, onclick: async () => { if (await ask({ title: x.name, text: g('stopAsk', { owner: x.owner }), yes: t('careStop') })) await send({ do: 'ban', id: x.whoId }); } }, t('careStop')) : null))),
    el('form', { class: 'guest-form', onsubmit: async (e) => { e.preventDefault(); if (await send({ do: 'invite', handle: handle.value, name: name.value })) toast(g('done')); } }, el('label', {}, g('handle'), handle), el('label', {}, g('name'), name), el('button', { class: 'btn small', id: 'guest-invite' }, g('invite'))), said);
}
/** Settings: delete everything one has on the server. */
function leaveCard() {
  return el('div', { class: 'card', id: 'leave-card' }, el('h2', {}, t('leaveTitle')), el('p', { class: 'small muted' }, t('leaveText')),
    el('button', { class: 'btn small ghost', id: 'leave', onclick: async () => {
      if (!await ask({ title: t('leaveTitle'), text: t('leaveAsk'), yes: t('leaveDo') })) return;
      for (const id of new Set(state.published.map((v) => v.company))) notePublished(id);
      const out = [...new Set(state.published.filter((v) => v.sent).map((v) => v.company))];
      if (!await tell({ do: 'leave' })) return;
      for (const id of out) noteEvent(id, 'takenBack');
      state.published = state.published.map((v) => ({ ...v, sent: false, shared: false, audience: undefined })); keepLimited(); keepPublished();
      state.x = { ...state.x, session: undefined }; await readShared({ draw: false }); setX(null); go('home'); toast(t('leaveDone'));
    } }, t('leaveDo')));
}

// ---------- About ----------
// What the site is, who its analysts are and until when, then where every figure comes from: said once here, not under each box.
const toAbout = (id) => { go('about'); $(`#${id}`)?.scrollIntoView({ block: 'start' }); };
/** What a financial value is, for people who know nothing about finance (decision 231), and the same formula for a share (239). */
function worthPart(card) {
  const out = ([words, href]) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, words), said = ([head, text]) => [el('h3', {}, head), el('p', {}, text)];
  const legend = (xs) => el('p', { class: 'small muted worth-legend' }, xs.map(([k, x]) => el('span', {}, el('strong', {}, k), `: ${x}`)));
  return card('about-worth', t('about.worthTitle'),
    t('about.worth').map(([strong, text]) => el('p', {}, strong ? [el('strong', {}, strong), ' '] : null, text)),
    el('div', { class: 'formula' }, t('about.worthFormula')),
    legend(t('about.worthLegend')),
    el('p', {}, t('about.worthLater')),
    el('div', { class: 'about' },
      el('div', { class: 'about-part' }, el('h3', {}, t('about.worthWhere')), el('ul', {}, t('about.worthCases').map(([k, x]) => el('li', {}, el('strong', {}, `${k}: `), x))), el('p', {}, t('about.worthBeauty')), said(t('about.worthHuman'))),
      el('div', { class: 'about-part' }, said(t('about.worthRatios')), el('blockquote', { class: 'worth-quote' }, el('p', {}, t('about.worthQuote')), el('footer', { class: 'small muted' }, t('about.worthQuoteBy')))),
      el('div', { class: 'about-part' }, el('h3', {}, t('about.worthOld')), el('dl', { class: 'worth-history' }, t('about.worthHistory').map(([when, text, ...links]) => [el('dt', {}, when), el('dd', {}, text, ' ', el('span', { class: 'small' }, links.flatMap((x, i) => [i ? ' · ' : '', out(x)])))])))),
    el('div', { id: 'worth-share' }, el('h3', {}, t('about.worthShare')), el('p', {}, t('about.worthShareText')), el('div', { class: 'formula' }, t('about.worthShareFormula')), legend(t('about.worthShareLegend')), said(t('about.worthRule'))),
    el('p', {}, el('button', { class: 'link-btn', id: 'worth-method', onclick: () => go('method') }, t('about.worthMore'))));
}
function renderAbout() {
  const live = priced() && Object.keys(state.quotes.bySymbol).length > 0, ai = state.social?.analysts.filter((p) => p.ai && !['trial', 'retired'].includes(p.state)) ?? [];
  const works = state.social?.valuations.filter((v) => analyst(v.analyst).ai && !v.left && state.companies[v.company]) ?? [], paras = (xs) => xs.filter(Boolean).map((p) => el('p', {}, p));
  const house = ai.filter((p) => swarmOf(p) === SWARMS[0]), ours = works.filter((v) => swarmOf(analyst(v.analyst)) === SWARMS[0]);
  const list = (xs, tag = 'ul') => el(tag, {}, xs.map((x) => el('li', {}, x)));
  const card = (id, title, ...inside) => el('section', { class: 'card about-card', id }, el('h2', {}, title), inside);
  const part = (title, ...xs) => el('div', { class: 'about-part' }, el('h3', {}, title), paras(xs));
  const pair = (...xs) => el('div', { class: 'about-pair' }, xs);
  $('#screen-about').replaceChildren(
    pair(el('section', { class: 'card about-card', id: 'about' }, el('h1', {}, t('aboutTitle')), paras(t('about.what')),
      el('div', { class: 'about-jumps' }, ['worth', 'analysts', 'join', 'method', 'range', 'figures', 'rules', 'you'].map((k) => el('button', { class: 'link-btn', 'data-jump': k, onclick: () => (k === 'method' ? go('method') : $(`#about-${k}`)?.scrollIntoView({ block: 'start' })) }, t(`about.jumps.${k}`))))),
      card('about-retire', t('about.retireTitle'), paras(t('about.retire')))),
    worthPart(card),
    ai.length ? card('about-analysts', t('about.whoTitle'),
      paras([t('about.who'), t('about.whoToday', { swarm: swarmNow(SWARMS[0]).name, n: house.length, model: ai[0].model, works: new Set(ours.map((v) => `${v.analyst} ${v.company}`)).size, stocks: new Set(ours.map((v) => v.company)).size }), SWARMS.length > 1 ? t('about.whoGuests') : null]),
      el('div', { class: 'swarm-list' }, SWARMS.map(swarmNow).map((s) => el('div', { class: 'person', 'data-swarm': s.id }, el('button', { class: 'face-link', tabindex: '-1', title: t('seeSwarm', { name: s.name }), 'aria-label': t('seeSwarm', { name: s.name }), onclick: () => go('swarm', { id: s.id }) }, avatar(s)), el('div', {}, el('strong', {}, swarmLink(s, t('swarmName', { name: s.name }))), el('div', { class: 'small muted' }, s.bio))))),
      el('div', { class: 'about-names' }, ai.map((p) => el('span', {}, faceLink(p), analystLink(p)))),
      el('div', { class: 'about about-lists', id: 'about-how' }, el('div', {}, el('h3', {}, t('about.howTitle', { swarm: swarmNow(SWARMS[0]).name })), list(t('about.how'), 'ol')), el('div', {}, el('h3', {}, t('about.limitsTitle')), list(t('about.limits'))))) : '',
    pair(card('about-join', t('about.joinTitle'), paras([t('about.join')]), list(t('about.joinSteps'), 'ol'), paras([t('about.joinNow')]),
      el('div', { class: 'row' }, el('button', { class: 'btn small', onclick: () => { window.scrollTo({ top: 0 }); $('#company-search')?.focus(); } }, t('inviteButton')), toNewSwarm('btn small ghost'))),
      card('about-early', t('about.earlyTitle'), paras(t('about.early')), el('p', { class: 'about-links' }, ourXLink(), ourCodeLink()))),
    methodPart(),
    card('about-story', t('about.storyTitle'), paras(t('about.story'))),
    card('about-range', t('about.rangeTitle'), paras(t('about.range')),
      el('div', { class: 'about-pair', style: 'margin-top:12px' },
        el('div', {}, el('h3', {}, t('about.rangeWeighTitle')), el('dl', { class: 'vars' }, t('about.rangeWeigh').flatMap(([k, x]) => [el('dt', {}, k), el('dd', {}, x)]))),
        el('div', {}, el('h3', {}, t('about.rangeRulesTitle')), el('ol', { class: 'steps' }, t('about.rangeRules').map((x) => el('li', {}, x))))),
      paras([t('about.rangeRead')])),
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
// A panel at the right of the screen (decisions 120 and 121): one line for each stock one follows or works on, with its price, the day's
// change and what is new on it since one last looked. It opens over whatever page is there; pinned, it stays beside every page.
const wideForPin = window.matchMedia('(min-width: 1100px)'); // narrower, no page would have room beside it
const mine = { open: false, peek: false, held: false, pinned: store.get('minePinned', false), order: store.get('mineOrder', 'own'), own: store.get('mineOwn', []), from: null, width: 270, dragging: false };
const minePinned = () => mine.pinned && wideForPin.matches;
const mineShown = () => mine.open || mine.peek || minePinned();
function placeMine() {
  const pinned = minePinned(), was = document.body.classList.contains('pinned');
  $('#mine-panel').hidden = !mineShown();
  $('#account-btn')?.setAttribute('aria-expanded', String(mineShown()));
  document.body.classList.toggle('peek', mine.peek);
  $('#mine-backdrop').hidden = pinned || !mine.open;
  document.body.classList.toggle('pinned', pinned);
  renderMine();
  if (was !== pinned) window.dispatchEvent(new Event('resize')); // the graphs take the width that is left
}
function openMine() {
  mine.peek = mine.held = false;
  mine.from = document.activeElement === document.body ? null : document.activeElement;
  if (!minePinned()) { mine.open = true; placeMine(); }
  $('#mine-panel').focus({ preventScroll: true });
}
/** Closes the panel that lies over the page. The pinned one stays. */
function leaveMine() { clearTimeout(mineTimer); if (mine.open || mine.peek) { mine.open = mine.peek = mine.held = false; placeMine(); } }
// With a mouse, the list opens under one's picture as the pointer comes to it, and goes when the pointer leaves both, unless one is typing in it (decision 207).
let mineTimer = null;
function hoverMine(e) {
  if (e.pointerType !== 'mouse') return;
  clearTimeout(mineTimer);
  if (!mineShown()) mineTimer = setTimeout(peekMine, 100);
}
function hoverMineOff(e) {
  if (e.pointerType !== 'mouse') return;
  clearTimeout(mineTimer);
  if (mine.dragging) return;
  if (mine.peek && !mine.held) mineTimer = setTimeout(() => { if (mine.peek && !mine.held && !$('#mine-panel').contains(document.activeElement)) leaveMine(); }, 300);
}
function peekMine() {
  const r = $('#account-btn').getBoundingClientRect(), css = document.body.style;
  css.setProperty('--peek-top', `${Math.round(r.bottom + 6)}px`); css.setProperty('--peek-right', `${Math.max(6, Math.round(document.documentElement.clientWidth - r.right))}px`);
  mine.peek = true; placeMine();
}
/** A press: with a mouse it keeps the list there, and the next one closes it; with a finger or the keyboard it opens the panel over the page. */
function pressMine(e) {
  clearTimeout(mineTimer);
  if (mine.peek && mine.held) { leaveMine(); return; }
  if (e.pointerType === 'mouse' && !minePinned()) { mine.held = true; if (!mine.peek) peekMine(); return; }
  openMine();
}
function pinMine() {
  mine.pinned = true; mine.open = mine.peek = mine.held = false; store.set('minePinned', true); placeMine();
  $('#mine-pin')?.focus({ preventScroll: true });
}
/** Closes it, pinned or not, and goes back to where one was: a press beside it, Escape, or the pin taken out (no cross, decision 209). */
function closeMine() {
  clearTimeout(mineTimer); mine.open = mine.peek = mine.held = false; mine.pinned = false; store.set('minePinned', false); placeMine();
  (mine.from?.isConnected && mine.from.checkVisibility?.() ? mine.from : $('#account-btn'))?.focus({ preventScroll: true });
}
const MINE_WIDTH = { usual: 270, least: 210, most: 520 };
/** The width the reader gave the panel, never more than half of the screen. */
function setMineWidth(w, keep = true) {
  mine.width = Math.round(clamp(w, MINE_WIDTH.least, Math.max(MINE_WIDTH.least, Math.min(MINE_WIDTH.most, window.innerWidth / 2))));
  document.body.style.setProperty('--mine-w', `${mine.width}px`);
  $('#mine-edge')?.setAttribute('aria-valuenow', String(mine.width));
  if (!keep) return;
  store.set('mineWidth', mine.width);
  if (minePinned()) window.dispatchEvent(new Event('resize'));
}
/** The left edge of the panel: dragged, moved with the arrows, or pressed twice for the usual width. */
function mineEdge() {
  const move = (e) => setMineWidth(document.documentElement.clientWidth - e.clientX, false);
  return el('div', { id: 'mine-edge', role: 'separator', tabindex: '0', 'data-at': 'edge', 'aria-orientation': 'vertical', 'aria-label': t('mineEdge'), title: t('mineEdge'), 'aria-valuemin': String(MINE_WIDTH.least), 'aria-valuemax': String(MINE_WIDTH.most), 'aria-valuenow': String(mine.width),
    onpointerdown: (e) => {
      e.preventDefault(); mine.dragging = true; document.body.classList.add('sizing');
      const end = () => { mine.dragging = false; document.body.classList.remove('sizing'); for (const [k, fn] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) window.removeEventListener(k, fn); setMineWidth(mine.width); };
      for (const [k, fn] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) window.addEventListener(k, fn);
    },
    ondblclick: () => setMineWidth(MINE_WIDTH.usual),
    onkeydown: (e) => { const d = { ArrowLeft: 20, ArrowRight: -20 }[e.key]; if (d) { e.preventDefault(); setMineWidth(mine.width + d); } } });
}
const MINE_ORDERS = { own: () => 0, name: (x, y) => x.c.name.localeCompare(y.c.name), day: (x, y) => (changeOf(y.c) ?? -Infinity) - (changeOf(x.c) ?? -Infinity) || MINE_ORDERS.name(x, y) };
/** The dots one drags a stock by; with the keyboard, the arrows move it. The mouse may take the line anywhere, a finger only here, so that the page still scrolls. */
const grip = (x, ids) => el('button', { class: 'grip', type: 'button', 'data-at': `grip-${x.id}`, title: t('mineGrip'), 'aria-label': t('mineGripOf', { name: x.c.name }), onclick: (e) => e.stopPropagation(),
  onkeydown: (e) => { const by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); if (!by) return; e.preventDefault(); keepOrder(stepped(ids(), x.id, by)); } }, el('span', { 'aria-hidden': 'true' }, '⋮⋮'));
/** Lets the lines of a list be dragged into another order. item: which children; idOf(line); done(ids) when one was dropped elsewhere. */
function dragLines(list, item, idOf, done) {
  const ids = () => [...list.querySelectorAll(item)].map(idOf);
  list.addEventListener('pointerdown', (e) => {
    const row = e.target.closest?.(item);
    if (!row || e.button || (e.pointerType !== 'mouse' && !e.target.closest('.grip'))) return;
    const from = e.clientY, before = ids().join(), box = list.closest('#mine-panel');
    let on = false;
    const move = (m) => {
      if (m.pointerId !== e.pointerId) return;
      if (!on && Math.abs(m.clientY - from) < 6) return;
      if (!on) { on = mine.dragging = true; row.classList.add('dragged'); document.body.classList.add('placing'); getSelection()?.removeAllRanges(); }
      const next = [...list.querySelectorAll(item)].filter((x) => x !== row).find((x) => { const r = x.getBoundingClientRect(); return m.clientY < r.top + r.height / 2; });
      if (next) { if (row.nextElementSibling !== next) next.before(row); } else if (row.nextElementSibling) row.parentElement.append(row);
      // Near an edge, the list goes on.
      const [top, bottom] = box ? [box.getBoundingClientRect().top, box.getBoundingClientRect().bottom] : [$('.top').getBoundingClientRect().bottom, window.innerHeight], by = m.clientY < top + 40 ? -14 : m.clientY > bottom - 40 ? 14 : 0;
      if (by) (box ?? window).scrollBy(0, by);
    };
    const end = (m) => {
      if (m.type === 'keydown' ? m.key !== 'Escape' : m.pointerId !== e.pointerId) return;
      if (m.type === 'keydown' && on) { m.preventDefault(); m.stopPropagation(); }
      for (const [k, fn] of LISTEN) window.removeEventListener(k, fn, true);
      if (!on) return;
      mine.dragging = false; row.classList.remove('dragged'); document.body.classList.remove('placing');
      // The press that ends a move opens nothing.
      const stop = (c) => { c.stopPropagation(); c.preventDefault(); }; window.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', stop, true), 0);
      if (m.type === 'pointerup' && ids().join() !== before) done(ids()); else { renderMine(); drawMyStocks(); }
      if (mine.peek && !mine.held && !$('#mine-panel').matches(':hover')) leaveMine();
    };
    const LISTEN = [['pointermove', move], ['pointerup', end], ['pointercancel', end], ['keydown', end]];
    for (const [k, fn] of LISTEN) window.addEventListener(k, fn, true);
  });
  return list;
}
/** What is new on a stock since the reader last opened its page. A stock met for the first time starts with nothing new. */
function freshOn(id) {
  const works = latestOfEach(state.social.valuations, id).filter((v) => v.analyst !== 'me'), seen = store.get('seenWorks', {});
  if (!seen[id]) { sawWorks(id); return []; }
  return freshWorks(works, seen[id], { ours: (v) => !!analyst(v.analyst).ai, wanted: (v) => !state.prefs.followedOnly || state.follows.has(v.analyst) || state.follows.has(rootOf(v)) });
}
function sawWorks(id) {
  if (!state.social || !state.companies[id]) return;
  store.set('seenWorks', { ...store.get('seenWorks', {}), [id]: { keys: latestOfEach(state.social.valuations, id).map(workKey), at: new Date().toISOString() } });
}
const freshWords = (xs) => (xs.length === 1 ? t('freshOne', { name: analyst(xs[0].analyst).name }) : t('freshMany', { n: xs.length }));
/** The stocks the panel lists: those followed, then those one works on. */
const mineIds = () => [...new Set([...state.myStocks, ...Object.keys(store.get('drafts', {})), ...state.published.map((v) => v.company)])].filter((id) => state.companies[id]);
/** The stocks last opened, the latest first (decision 179): in this browser only. The panel lists those that are not in the list above them. */
const SEEN_KEPT = 40, SEEN_SHOWN = 10;
function sawStock(id) { if (state.companies[id]) store.set('seenStocks', [id, ...store.get('seenStocks', []).filter((x) => x !== id)].slice(0, SEEN_KEPT)); }
const seenIds = () => { const above = new Set(mineIds()); return store.get('seenStocks', []).filter((id) => state.companies[id] && !above.has(id)).slice(0, SEEN_SHOWN); };
function setPref(k, on) { state.prefs[k] = on; store.set('prefs', state.prefs); renderStrip(); }
/** The field that adds a stock: any listed company, analysed here or not, by name or ticker. One of a kind, so what is typed stays when the list is drawn again. */
let addBox = null;
function mineAdder(name = 'mine-add') {
  let asked = 0;
  const input = el('input', { type: 'search', id: name, class: 'mine-add', 'data-at': 'add', autocomplete: 'off', spellcheck: 'false', placeholder: t('addAny'), 'aria-label': t('addAny') }), out = el('div', { class: 'mine-hits', role: 'status' });
  const say = (text) => out.replaceChildren(el('p', { class: 'small muted' }, text));
  const clear = () => { asked++; input.value = ''; out.replaceChildren(); };
  async function add(x) {
    const mine = ++asked, id = x.id ?? Object.values(state.companies).find((c) => Number(c.cik) === x.cik)?.id;
    if (id) { clear(); addStock(id); input.focus(); return; }
    // Its filings are read once. Where they hold too little, the stock is added all the same, without figures.
    say(t('searchReading', { name: x.name }));
    const r = await companyOf(x);
    if (r.id) { addStock(r.id); toast(t('stockAdded', { name: state.companies[r.id].name })); }
    if (mine !== asked) return; // something else was typed since
    if (r.id) { clear(); input.focus(); } else say(r.why);
  }
  async function look() {
    const mine = ++asked, q = input.value.trim();
    if (!q) { out.replaceChildren(); return; }
    const listed = await readDirectory();
    if (mine !== asked) return;
    const here = state.order.map((id) => state.companies[id]), ciks = new Set(here.map((c) => Number(c.cik)));
    // Those already read come first, with their usual names; then every listed company, the largest first.
    const found = findStocks([...here.map((c) => ({ id: c.id, cik: Number(c.cik), ticker: c.ticker, name: c.name })), ...(listed?.rows ?? []).filter((r) => !ciks.has(r[0])).map(([cik, ticker, name]) => ({ cik, ticker, name }))], { q }).slice(0, 6), have = new Set(state.myStocks);
    if (!found.length) { say(t(listed ? 'addNothing' : 'stocksFailed', { q })); return; }
    out.replaceChildren(...found.map((x) => (have.has(x.id) ? el('p', { class: 'small muted' }, t('alreadyMine', { name: x.name })) : el('button', { class: 'mine-hit', 'aria-label': t('addStockNamed', { name: x.name }), onclick: () => add(x) }, el('span', {}, el('strong', {}, '+ '), x.name), el('span', { class: 'small muted' }, x.ticker)))));
  }
  input.addEventListener('input', look);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') out.querySelector('.mine-hit')?.click();
    if (e.key === 'Escape' && input.value) { e.stopPropagation(); clear(); }
  });
  return el('div', { class: 'mine-adder' }, input, out);
}
function renderMine() {
  const box = $('#mine-panel');
  if (!state.social || box.hidden) return;
  // Drawn again under the reader's hand: the place in the list, the button one is on and what is typed stay as they are.
  const top = box.scrollTop, at = box.contains(document.activeElement) ? document.activeElement.dataset.at : null;
  if (mine.dragging) return;
  const drafts = store.get('drafts', {}), ids = placed(mineIds(), mine.own);
  const rows = ids.map((id) => ({ id, c: state.companies[id], fresh: freshOn(id), news: resultsNews(id) })).sort(MINE_ORDERS[mine.order] ?? MINE_ORDERS.name);
  const seen = seenIds().map((id) => ({ id, c: state.companies[id], fresh: [], news: null }));
  const line = (x, i, all) => {
    const on = state.myStocks.includes(x.id), says = t(on ? 'unfollowStock' : 'followStock', { name: x.c.name });
    return el('li', { class: 'mine-line', 'data-mine': x.id, 'aria-current': ['stock', 'value', 'publish'].includes(state.screen) && state.companyId === x.id ? 'true' : null },
      all === rows && rows.length > 1 ? grip(x, () => rows.map((r) => r.id)) : null,
      el('button', { class: 'star-btn', 'data-at': `star-${x.id}`, 'aria-pressed': String(on), title: says, 'aria-label': says, onclick: () => (on ? removeStock(x.id) : addStock(x.id)) }, on ? '−' : '+'),
      el('button', { class: 'mine-name', 'data-at': `open-${x.id}`, onclick: () => openCompany(x.id) }, el('strong', {}, x.c.name), el('span', { class: 'small muted' }, x.c.ticker, drafts[x.id] && unsaved(x.id) ? ` · ${t('myDraft')}` : null)),
      el('div', { class: 'mine-price num' }, x.c.marketPrice ? [el('strong', {}, money(x.c.marketPrice)), el('span', { class: 'small' }, changeTag(x.c))] : noPrice()),
      x.fresh.length ? el('button', { class: 'mine-fresh small', 'data-at': `fresh-${x.id}`, onclick: () => openCompany(x.id) }, el('i', { class: 'fresh-dot', 'aria-hidden': 'true' }), freshWords(x.fresh)) : null,
      x.news ? el('button', { class: 'mine-fresh small', 'data-at': `news-${x.id}`, onclick: x.news.act }, x.news.words) : null);
  };
  const pinned = minePinned();
  box.setAttribute('aria-label', t('myStocksTitle'));
  const own = (id, name, words, to, here) => el('button', { id: `menu-${id}`, class: 'mine-own', 'data-at': id, 'aria-current': here ? 'page' : null, onclick: () => { leaveMine(); go(...to); } }, icon(name), el('span', {}, words));
  const me = own('profile', 'analyst', state.x ? `@${state.x.handle}` : t('profileTitle'), ['analyst', { id: 'me' }], state.screen === 'analyst' && state.pageId === 'me'); // one's X name, once signed in (decision 210)
  if (state.x) { me.title = t('profileTitle'); me.setAttribute('aria-label', `${t('profileTitle')}, @${state.x.handle}`); }
  if (pictureFor(analyst('me'))) me.firstChild.replaceWith(avatar(analyst('me')));
  box.replaceChildren(...[mineEdge(),
    el('div', { class: 'mine-head' }, me,
      wideForPin.matches ? el('button', { id: 'mine-pin', 'data-at': 'pin', 'aria-pressed': String(pinned), title: t(pinned ? 'mineUnpinHelp' : 'minePinHelp'), 'aria-label': t(pinned ? 'mineUnpin' : 'minePin'), onclick: () => (pinned ? closeMine() : pinMine()) }, icon('pin')) : null),
    own('about', 'about', t('nav.about'), ['about'], state.screen === 'about'), // on a phone only, where the header has no room for it
    addBox ??= mineAdder(),
    el('div', { class: 'mine-tools' }, rows.length > 1 ? el('label', { class: 'mine-order small muted' }, t('mineOrder'), el('select', { id: 'mine-order', 'data-at': 'order', onchange: (e) => { mine.order = e.target.value; store.set('mineOrder', mine.order); renderMine(); } }, Object.keys(MINE_ORDERS).map((k) => el('option', { value: k, selected: k === mine.order }, t(`mineOrders.${k}`))))) : el('span'),
      el('button', { class: 'link-btn small', id: 'mine-full', 'data-at': 'full', title: t('mineFullHelp'), 'aria-current': myTab() === 'mine' ? 'page' : null, onclick: () => go('mine') }, t('mineFull'))),
    rows.length ? dragLines(el('ul', { class: `mine-list${rows.length > 1 ? ' movable' : ''}`, id: 'mine-lines' }, rows.map(line)), '.mine-line', (x) => x.dataset.mine, keepOrder) : el('p', {}, t('myStocksEmpty')),
    seen.length ? el('div', { id: 'mine-seen' }, el('div', { class: 'mine-seen-head' }, el('h3', { class: 'small muted' }, t('mineSeen')), el('button', { class: 'link-btn small', 'data-at': 'seen-clear', 'aria-label': t('mineSeenClearHelp'), title: t('mineSeenClearHelp'), onclick: () => { store.set('seenStocks', []); renderMine(); } }, t('mineSeenClear'))), el('ul', { class: 'mine-list' }, seen.map(line))) : null,
    state.sectors.length ? el('div', { id: 'mine-sectors' }, el('h3', { class: 'small muted' }, t('mineSectors')), state.sectors.map((k) => el('button', { class: 'mine-sector', 'data-at': `sector-${k}`, onclick: () => { leaveMine(); go('sector', { id: k }); } }, el('strong', {}, sectorName(k)), priced() ? changeWords(sectorView(k).change) : null))) : null
  ].filter(Boolean));
  box.scrollTop = top;
  if (at) [...box.querySelectorAll('[data-at]')].find((x) => x.dataset.at === at)?.focus({ preventScroll: true });
}

// ---------- My stocks in a table, a tab of one's own page (decisions 215 and 220) ----------
/** One's own list in a table: the key facts of each stock, in one's own order until a column is chosen. */
const myStocksView = () => [help(t('mineTableNote')), priceCall(), el('div', { id: 'mine-page' }, mineAdder('mine-page-add'), dragLines(el('div', { id: 'mine-rows' }), 'tbody tr', (x) => x.dataset.row, keepOrder))];
function drawMyStocks() {
  const list = $('#mine-rows');
  if (myTab() !== 'mine' || !list || mine.dragging) return;
  const at = list.contains(document.activeElement) ? document.activeElement.dataset.at : null, drafts = store.get('drafts', {}), pc = (v) => (Number.isFinite(v) ? signedPct(v) : '–'), num = (v) => (Number.isFinite(v) ? v : null);
  const rows = placed(mineIds(), mine.own).map((id, place) => {
    const x = stockRow(id), v = state.published.find((y) => y.company === id);
    return { ...x, place, f: x.c.blank ? null : facts(x.c), own: v ? lineOf(v) : null, next: nextResults(x.c), fresh: freshOn(id), news: resultsNews(id) };
  });
  const count = $('#screen-analyst [data-person="mine"] .num'); if (count) count.textContent = ` ${rows.length}`;
  const small = (...xs) => el('div', { class: 'small muted' }, xs), star = (x) => { const on = state.myStocks.includes(x.id), says = t(on ? 'unfollowStock' : 'followStock', { name: x.name }); return el('button', { class: 'star-btn', 'data-at': `star-${x.id}`, 'aria-pressed': String(on), title: says, 'aria-label': says, onclick: (e) => { e.stopPropagation(); if (on) removeStock(x.id); else addStock(x.id); } }, on ? '−' : '+'); };
  const note = (words, act) => el('button', { class: 'mine-fresh small', onclick: (e) => { e.stopPropagation(); act(); } }, words);
  const cols = [
    { key: 'place', label: '#', text: true, left: true, by: (x) => x.place, cell: (x) => el('span', { class: 'place-cell' }, rows.length > 1 ? grip(x, () => [...list.querySelectorAll('tbody tr')].map((r) => r.dataset.row)) : null, el('span', { class: 'muted' }, String(x.place + 1))) },
    { key: 'name', label: t('rankStock'), text: true, left: true, by: (x) => x.name, cell: (x) => [el('strong', {}, x.name), small(x.ticker, drafts[x.id] && unsaved(x.id) ? ` · ${t('myDraft')}` : null), x.fresh.length ? note([el('i', { class: 'fresh-dot', 'aria-hidden': 'true' }), freshWords(x.fresh)], () => openCompany(x.id)) : null, x.news ? note(x.news.words, x.news.act) : null] },
    { key: 'price', label: t('colPrice'), by: (x) => x.c.marketPrice, cell: (x) => (x.c.marketPrice ? [money(x.c.marketPrice), el('div', { class: 'small' }, changeTag(x.c))] : noPrice()) },
    sizeCol(),
    { key: 'value', label: t('analystsValue'), by: (x) => x.k.value, cell: (x) => (x.k.value == null ? '–' : [el('strong', {}, money(x.k.value)), whoUnder(x.k)]) },
    { key: 'gap', label: t('rankGap'), wide: true, by: (x) => x.gap, cell: (x) => (x.k.value == null ? '–' : !x.c.marketPrice ? noPrice() : gapMeter(x.gap, x.c, x.k.value)) },
    { key: 'own', label: t('mineTableOwn'), wide: true, by: (x) => x.own?.value, cell: (x) => (x.own?.value == null ? '–' : [el('strong', {}, money(x.own.value)), x.own.gap == null ? null : small(gapWords(x.own.gap))]) },
    ...[['growth', 'ttmGrowth', 'mineTableGrowth'], ['net', 'ttmMargin', 'mineTableNet'], ['cash', 'cashMargin', 'mineTableCash']].map(([key, k, label]) => ({ key, label: t(label), wide: true, fold: true, by: (x) => num(x.f?.[k]), cell: (x) => pc(x.f?.[k]) })),
    { key: 'next', label: t('mineTableNext'), wide: true, left: true, fold: true, text: true, by: (x) => x.next?.date, cell: (x) => (x.next ? resultsDay(x.next) : '–') },
    { key: 'on', label: t('mineTableFollow'), wide: true, by: (x) => (state.myStocks.includes(x.id) ? 1 : 0), cell: star },
  ];
  list.replaceChildren(rows.length ? sortTable('mine-table', cols, rows, { sort: { key: 'place', dir: 1 }, open: (x) => openCompany(x.id) }) : el('p', {}, t('myStocksEmpty')));
  if (at) [...list.querySelectorAll('[data-at]')].find((x) => x.dataset.at === at)?.focus({ preventScroll: true });
}

// ---------- Settings: what one sets once ----------
const PROBLEMS = ['key', 'limit', 'network'];
let changingKey = false;
/** The local server is told of a key, or of the switch. Returns why it failed, or null. */
async function tellPrices(body, done) {
  const r = await fetch('/api/prices/key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((x) => x.json(), () => ({ error: 'network' }));
  if (r.error) return PROBLEMS.includes(r.error) ? r.error : 'network';
  changingKey = false; toast(t(done));
  await refreshQuotes();
  return null;
}
/** Keeps a key and tries it. On the local copy the server keeps it and reads the prices; elsewhere this browser does. Returns why it failed, or null. */
async function saveKey(key) {
  if (!API) return tellPrices({ key }, 'feedStarted');
  setDataKey(key); await refreshQuotes();
  return state.quoteError;
}
/** The box of market prices: whether they come by themselves, the switch, and the key. */
function keyCard() {
  const how = priceState(), known = state.feed || state.feedKey;
  const input = el('input', { type: 'password', id: 'data-key', autocomplete: 'off', spellcheck: 'false', value: known ? '' : state.dataKey, placeholder: t('keyPlaceholder'), 'aria-label': t('keyPlaceholder') });
  const tell = async (body, done) => {
    const why = await tellPrices(body, done);
    if (why) toast(t(`keyError.${why}`, { provider: provider.name })); else renderSettings();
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
    known || state.dataKey ? el('button', { class: 'link-btn', id: 'key-remove', onclick: async () => { if (await ask({ title: t('keyRemoveTitle'), text: t('keyRemoveAsk'), yes: t('keyRemove') })) forget(); } }, t('keyRemove')) : null);
  return el('div', { class: `card price-box ${how}`, id: 'key-card' },
    el('div', { class: 'price-head' },
      el('h2', {}, t('feedTitle')),
      el('span', { class: `price-pill ${how}` }, el('i', { 'aria-hidden': 'true' }), t(`priceState.${how}`)),
      known ? el('button', { class: 'flip', id: 'feed-switch', role: 'switch', 'aria-checked': String(state.feed), 'aria-label': t('feedSwitch'), onclick: flip }, el('i', {})) : null),
    el('p', { id: 'key-status', role: 'status' }, keyStatus()),
    help(asks ? null : t(known ? 'feedOn' : 'keyText', { provider: provider.name }), t('keyNote', { provider: provider.name })),
    asks ? form : null,
    changingKey || !(known || state.dataKey) ? null : settings);
}
/** 'on': real prices come by themselves; 'problem': they should, and do not; 'off': none is shown. */
const priceState = () => (!priced() ? 'off' : state.quoteError ? 'problem' : 'on');
/** The dot beside About: whether prices come by themselves, said in words under the pointer. It leads to the box where that is set. */
function renderPriceState() {
  const how = priceState(), says = how === 'off' && state.feedKey ? 'paused' : how;
  $('#price-state').className = `price-state ${how}`;
  $('#price-state').hidden = false;
  $('#price-state').setAttribute('aria-label', `${t(`priceSign.${says}`)}. ${keyStatus()}`);
  $('#price-state').onclick = toPrices;
  $('#price-state').replaceChildren(el('i', { 'aria-hidden': 'true' }), el('span', { class: 'dot-tip', 'aria-hidden': 'true' }, el('strong', {}, t(`priceSign.${says}`)), keyStatus()));
  // The box itself follows, unless a key is being typed in it.
  const box = $('#key-card');
  if (onSettings() && box && !changingKey && !box.contains(document.activeElement) && ['', state.dataKey].includes($('#data-key')?.value ?? '')) box.replaceWith(keyCard());
}
function toPrices() {
  leaveMine();
  // On Home, the welcome has the steps themselves: the first one of the key still to do is framed.
  if (state.screen === 'home' && !pricesSet()) {
    // Asked for again, steps that were hidden come back.
    setup.asked = true; store.set('setupHidden', false); renderHome();
    const here = $('#start-2');
    here.scrollIntoView({ block: 'center' }); (setup.opened || state.dataKey ? here.querySelector('input') : here.querySelector('a, button'))?.focus({ preventScroll: true });
    return;
  }
  go('settings');
  $('#key-card')?.scrollIntoView({ block: 'center' });
  ($('#data-key') ?? $('#feed-switch'))?.focus({ preventScroll: true });
}
/** Draws the settings again, when they are on the screen. */
function renderSettings() { if (onSettings()) $('#person-body')?.replaceChildren(...settingsCards()); }
function settingsCards() {
  const account = el('div', { class: 'card', id: 'x-card' }, el('h2', {}, t('xAccount')),
    state.x
      ? [el('p', {}, el('strong', {}, `@${state.x.handle}`)), help(t('signedInText')),
        el('div', { class: 'row' }, el('a', { class: 'btn small ghost', href: `https://x.com/${encodeURIComponent(state.x.handle)}`, target: '_blank', rel: 'noopener noreferrer' }, xWords('profileOnX')))]
      : [el('p', { class: 'muted' }, t('profileSignedOut')), el('button', { class: 'btn small x-btn', onclick: openSignIn }, xWords('signInX'))]);
  // Two columns on a wide screen: who one is, then the prices and the alerts.
  return [el('div', {}, account, pictureCard(), state.x ? tryFollowCard() : null, signedIn() ? leaveCard() : null), el('div', {}, keyCard(), alertPrefs())];
}
/** What one wants to be told: in the settings, and nowhere else (decision 135). */
function alertPrefs() {
  return el('div', { class: 'card', id: 'alert-prefs' }, el('h2', {}, t('alertsSettings')),
    Object.keys(state.prefs).map((k) => el('label', { class: 'toggle' }, el('span', {}, t(`alertOptions.${k}`)),
      el('span', { class: 'switch' }, el('input', { type: 'checkbox', checked: state.prefs[k], onchange: (e) => setPref(k, e.target.checked) }), el('span', {})))),
    subHead(el('h3', {}, t('channel')), t('channelNote')),
    el('div', { class: 'channel' }, icon('alerts'), t('channelName')));
}
function toAlertPrefs() { go('settings'); $('#alert-prefs')?.scrollIntoView({ block: 'center' }); }
/** The Alerts tab of one's own page: what has come. */
function alertsCards() {
  const news = mineIds().map((id) => ({ id, fresh: freshOn(id), news: resultsNews(id) })).filter((x) => x.fresh.length || x.news);
  return [reviewsCard(), careCard(), guestsCard(), el('div', { class: 'card', id: 'alerts-card' }, el('h2', {}, t('alertsTitle')), news.length || freshFollowed().length ? help(t('alertsMore')) : null,
    news.map((x) => el('p', {}, el('button', { class: 'link-btn', onclick: () => openCompany(x.id) }, state.companies[x.id].name), x.fresh.length ? ` ${freshWords(x.fresh)}` : null, x.news ? [' ', el('button', { class: 'link-btn plain', onclick: x.news.act }, x.news.words)] : null)),
    freshFollowed().map((v) => el('p', { 'data-fresh-work': rootOf(v) }, el('button', { class: 'link-btn', onclick: () => openValuation(v) }, t('followedUpdated', { name: analyst(v.analyst).name, stock: state.companies[v.company].name })))),
    news.length || freshFollowed().length ? null : el('p', { class: 'muted' }, t('alertsNone')), el('p', {}, el('button', { class: 'link-btn', id: 'to-alert-prefs', onclick: toAlertPrefs }, t('alertsChoose'))))].filter(Boolean);
}

// ---------- Alerts ----------
// ---------- The AI analysts (decision 065) ----------
/**
 * Puts them and their analyses beside the others. Their levels are kept per block of time. The newest of each analyst on a company follows the
 * government curve of each day, from the day this began; an earlier one keeps the curve of the day of the work (decision 230).
 */
const AI_FOLLOWS = '2026-12-28';
function addAiAnalysts(ai) {
  if (!ai) return;
  state.social.analysts.push(...ai.analysts.map((p) => ({ swarm: '0xhorizon', ...p, model: ai.model })));
  earlier.curves = ai.curves;
  const had = new Set(), newest = new Set();
  for (const v of ai.valuations) { const k = `${v.analyst} ${v.company}`; if (!had.has(k) && !v.left) newest.add(v.id); had.add(k); }
  state.social.valuations.push(...aiWorks(ai.valuations, ai.curves, newest));
}
function aiWorks(list, curves, newest = null) {
  const path = (v, xs) => v.lengths.flatMap((n, i) => Array(n).fill(xs[i] / 100));
  return list.map(opened).map(({ levels, view, season, ...v }) => ({ ...v, stories: storiesOf(view), scenarios: levels.map((s) => ({ name: s.name, weight: s.weight, retMode: 'spread', ...(newest?.has(v.id) ? {} : { rf: curves[v.rfDate], rfDate: v.rfDate }), path: { growth: path(v, s.growth), margin: path(v, s.margin), ret: path(v, s.spread) } })) }));
}
/** The earlier versions of their analyses are in a file of their own, read once, when something asks for them (decision 193). done: read, or tried in vain. */
const earlier = { reading: null, done: false, curves: {} };
function readEarlier() {
  return earlier.reading ??= fetch('data/ai-analysts-earlier.json').then((r) => (r.ok ? r.json() : null), () => null).then((d) => {
    earlier.done = true;
    const known = new Set(aiOnly.valuations.map((v) => v.id)), more = aiWorks((d?.valuations ?? []).filter((v) => !known.has(v.id)), earlier.curves);
    if (!more.length) return;
    aiOnly = { ...aiOnly, valuations: [...aiOnly.valuations, ...more] };
    if (state.shared) applyShared(); else state.social.valuations = [...state.social.valuations, ...more];
  });
}
/** Asks for them without waiting: the page is drawn again when they are there. */
function needEarlier() { if (!earlier.reading) readEarlier().then(drawShared); }
// ---------- A new version of the site (update.js, decision 307) ----------
/** Whether one is in the middle of something a fresh page would lose. */
const inTheMiddle = () => !$('#sheet').hidden || state.screen === 'publish' || !!swarmBeingMade() || [...document.querySelectorAll('textarea, input[type=text], input[type=search], input[type=password], input:not([type])')].some((x) => x.offsetParent && x.value && x.value !== x.defaultValue && (x.tagName === 'TEXTAREA' || x === document.activeElement));
const swarmBeingMade = () => state.screen === 'swarm' && state.swarmDraft;
/** Every file of this page is asked for afresh, past what the browser kept, and then the page starts again where it is. */
async function takeVersion(v) {
  try { sessionStorage.setItem('deanalyst.tried', v); } catch { return offerVersion(v); }
  const files = new Set([location.pathname, ...performance.getEntriesByType('resource').map((x) => x.name).filter((x) => x.startsWith(location.origin) && /\.(js|css|json|webmanifest)(\?|$)/.test(x))]);
  await Promise.race([Promise.allSettled([...files].map((x) => fetch(x, { cache: 'reload' }))), new Promise((ok) => setTimeout(ok, 8000))]);
  location.reload();
}
function offerVersion(v) {
  if ($('#new-version')) return;
  document.body.append(el('div', { id: 'new-version', role: 'status' }, el('span', {}, t('newVersion')), el('button', { class: 'btn small', onclick: (e) => { e.currentTarget.disabled = true; takeVersion(v); } }, t('newVersionDo')), el('button', { class: 'link-btn small', onclick: (e) => e.currentTarget.parentNode.remove() }, t('later'))));
}
let versionAt = 0;
/** quiet: one is reading, so it is offered; else one has just come, or come back, and it is taken at once. */
async function askVersion(quiet = false) {
  if (document.hidden || Date.now() - versionAt < 60000) return;
  versionAt = Date.now();
  const there = await fetch('version.js', { cache: 'no-store' }).then((x) => (x.ok ? x.text() : ''), () => '').then(versionIn);
  let tried = null;
  try { tried = sessionStorage.getItem('deanalyst.tried'); } catch { /* no storage: it is offered */ }
  const step = nextStep({ here: VERSION, there, tried, busy: quiet || inTheMiddle() });
  if (step === 'take') takeVersion(there); else if (step === 'offer') offerVersion(there);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) askVersion(); });
// The app on the home screen, or a page kept whole by the browser, comes back without starting again.
window.addEventListener('pageshow', (e) => { if (e.persisted) askVersion(); });
setInterval(() => askVersion(true), 15 * 60000);
// ---------- Start ----------
async function init() {
  askVersion();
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
  $('#sample-note').replaceChildren(ourXLogo(), ' ', ourCodeLogo(), ' · ', el('span', { id: 'version', class: 'num' }, VERSION));
  $('#sheet-backdrop').addEventListener('click', closeSheet);
  $('#mine-backdrop').addEventListener('click', closeMine);
  wideForPin.addEventListener('change', placeMine);
  setMineWidth(store.get('mineWidth', MINE_WIDTH.usual), false);
  renderAccount();
  $('#header-search').replaceChildren(searchBox());
  // What sits under the header (the small value bar) needs the header's height, which changes with the width.
  new ResizeObserver(([e]) => document.documentElement.style.setProperty('--head-h', `${Math.round(e.target.getBoundingClientRect().height)}px`)).observe($('#top'));
  // Ctrl+Z and Ctrl+Y on one's analysis; in a box one types in, they stay the browser's own.
  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase(), back = k === 'z' && !e.shiftKey, again = k === 'y' || (k === 'z' && e.shiftKey);
    if (!(e.ctrlKey || e.metaKey) || e.altKey || !(back || again) || state.screen !== 'value' || !$('#sheet').hidden || e.target.closest?.('textarea, input:not([type=range]):not([type=checkbox]):not([type=radio])')) return;
    e.preventDefault();
    (back ? undo : redo)(company(), model());
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const menu = $('#work-menu[open]');
    if (menu && $('#sheet').hidden) { menu.open = false; menu.querySelector('summary').focus(); return; }
    if (!$('#sheet').hidden) closeSheet(); else if (mine.open) closeMine(); else if (mine.peek) { const back = $('#mine-panel').contains(document.activeElement); leaveMine(); if (back) $('#account-btn').focus(); }
  });
  // A press, or the keyboard, anywhere else closes the list opened under one's picture, and the one behind "⋯".
  for (const what of ['pointerdown', 'focusin']) document.addEventListener(what, (e) => { const menu = $('#work-menu[open]'); if (menu && !menu.contains(e.target)) menu.open = false; if (mine.peek && !e.composedPath().some((x) => x.id === 'mine-panel' || x.id === 'account-btn')) leaveMine(); });
  $('#mine-panel').addEventListener('pointerenter', () => clearTimeout(mineTimer));
  $('#mine-panel').addEventListener('pointerleave', hoverMineOff);
  // All files are asked for at once: one after another, the first page took over three seconds online.
  // A file that comes wrong, as in the minute after a publication, is asked for again, twice.
  const json = async (name) => {
    for (let again = 0; ; again++) {
      try { const r = await fetch(`data/${name}.json`, again ? { cache: 'reload' } : {}); if (!r.ok) throw new Error(`${name}: ${r.status}`); return await r.json(); }
      catch (e) { if (again === 2) throw e; await new Promise((r) => { setTimeout(r, 700 * (again + 1)); }); }
    }
  };
  const maybe = (name) => json(name).catch(() => null);
  const later = { treasury: json('treasury'), curves: maybe('curves'), guidance: json('guidance'), industries: maybe('industries'), fits: maybe('peers'), sic: maybe('sic'), covered: maybe('covered'), ai: maybe('ai-analysts'),
    companies: json('all').then((list) => list.map((c) => [c.id, c])), // one file for all of them (decision 151)
    // Results the server found since the site was published (decision 146). Waited for a little; without them the page shows what it has.
    fresh: Promise.race([fetch(`${API}/api/fresh`).then((r) => (r.ok ? r.json() : null)), new Promise((r) => { setTimeout(r, 2500, null); })]).catch(() => null) };
  for (const p of Object.values(later)) p.catch(() => {}); // a fault is said where the file is used
  const rates = newerRates({ treasury: await later.treasury, days: (await later.curves)?.days ?? {} }, (await later.fresh)?.rates);
  state.treasury = rates.treasury;
  state.rf = toHorizon(quarterRates(state.treasury.par));
  state.rateDays = Object.entries(rates.days).map(([date, xs]) => ({ date, par: xs.map(([years, rate]) => ({ years, rate })) }));
  const read = layOver({ companies: await later.companies, guidance: await later.guidance, covered: await later.covered ?? {} }, await later.fresh);
  state.guidance = read.guidance;
  // The SEC's industry codes: their names, and the code of each company. The page works without the file.
  state.industries = await later.industries;
  state.fits = await later.fits;
  state.covered = read.covered;
  state.sic = await later.sic ?? { names: {}, companies: {} };
  for (const [id, c] of read.companies) {
    state.companies[id] = c;
    state.order.push(id);
  }
  moveAdded();
  for (const x of Object.values(store.get('companies', {}))) { try { addCompany(x.company, x.guidance); } catch { /* kept by an older version */ } }
  // Nobody is invented (decision 100): the AI analysts, and the reader. `readers` and `posts` wait for a store shared between visitors.
  state.social = { analysts: [], readers: [], valuations: [], posts: [] };
  addAiAnalysts(withReviews(await later.ai, (await later.fresh)?.reviews));
  aiOnly = { analysts: state.social.analysts, valuations: state.social.valuations };
  applyQuotes();
  const back = await returnFromX();
  // What people shared is waited for a little; an address that leads to it waits until it is there.
  const first = readShared({ draw: false }).then(() => (back ? firstSteps() : readMine()));
  await (/^#(analysis\/s?w-|people\/(x|an)-|swarm\/(?!0xhorizon$))/.test(location.hash) ? first.then(() => swarmsHere) : Promise.race([first, new Promise((r) => { setTimeout(r, 2500); })]));
  const route = () => {
    const [screen, name] = pageAt(location.hash), stock = STOCK_PAGES.includes(screen) && name ? stockAt(state.companies, name) : null;
    if (STOCK_PAGES.includes(screen) && name && !stock) openTyped(screen, name);
    else go(screen, { id: stock ?? name, scroll: false, replace: true });
  }; // an old address gives way to the new one, so Back does not return to it
  placeMine();
  route();
  if (back) backToSwarm(); else store.set('swarmBack', null);
  refreshQuotes();
  startAutoRefresh();
  first.then(() => { drawShared(); return publishWaiting(); });
  setInterval(() => { if (!document.hidden) readShared(); }, REFRESH_MS);
  window.addEventListener('hashchange', () => { closeSheet(); route(); });
}
init().catch((e) => { console.error(e); document.body.prepend(el('div', { class: 'price-call', id: 'not-started', role: 'alert', style: 'margin:16px' }, el('div', {}, t('couldNotStart')), el('button', { class: 'btn small', onclick: () => location.reload() }, t('tryAgain')))); });

// For checks from a test browser.
window.__deanalyst = { state, update, showPrices, renderPeriods, MIN_SPREAD };
