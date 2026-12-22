// DeAnalyst mock-up: the page. Maths in valuation.js, words in strings.js, figures in data/.
import {
  periodsFromLengths, editPeriods, pathFromPeriods, periodsFromPath, horizonOf, valueScenario, valueWeighted, sensitivity, solveImplied, recentTrend, gap, shiftPath,
  KEYS, MAX_QUARTERS, SENSITIVITY_STEPS, MIN_SPREAD,
} from './valuation.js';
import { parAt, quarterRates } from './rates.js';
import { t } from './strings.js';
import { analystsAverage } from './community.js';
import { PROVIDERS, FUNDS, dayChange, priceGap, rankGaps, fetchQuotes } from './prices.js';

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
const money = (v) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 }).format(v);
const pct = (x, d = 1) => `${(x * 100).toFixed(d).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')}%`;
const pctSigned = (x, d = 1) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${pct(Math.abs(x), d)}`;
const mill = (v) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(v / 1e6);
const bigMoney = (v) => {
  const a = Math.abs(v);
  return `$${a >= 1e12 ? t('trillions', { v: (a / 1e12).toFixed(2) }) : a >= 1e9 ? t('billions', { v: (a / 1e9).toFixed(1) }) : t('millions', { v: (a / 1e6).toFixed(0) })}`;
};
const signedMoney = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${money(Math.abs(v))}`;
const signedBig = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${bigMoney(v)}`;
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

// ---------- Company figures ----------
const sum = (xs) => xs.reduce((s, x) => s + x, 0);
function facts(c) {
  const q = c.quarters;
  const ttm = sum(q.slice(-4).map((x) => x.revenue));
  const prev = sum(q.slice(-8, -4).map((x) => x.revenue));
  return {
    ttm, ttmGrowth: ttm / prev - 1,
    ttmMargin: sum(q.slice(-4).map((x) => x.netIncome)) / ttm,
    lastGrowth: q.at(-1).revenue / q.at(-5).revenue - 1,
    medianMargin: median(q.slice(-8).map((x) => x.netIncome / x.revenue)),
  };
}
const baseOf = (c) => ({ recent: c.quarters.slice(-4).map((x) => x.revenue), shares: c.latest.shares });

// ---------- Plans and scenarios ----------
// One period for the 30 years to start with; the analyst sets its end and adds more.
const DEFAULT_LENGTHS = [MAX_QUARTERS];
// Sample analysts set three levels: the first 6 quarters, to year 10, years 11 to 30.
const SPEC_LENGTHS = [6, 34, 80];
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
/** A 120-quarter path from three levels per variable (first 6 quarters, to year 10, years 11 to 30), in percent. */
function specPath(s) {
  const path = { growth: [], margin: [], ret: [] };
  for (let q = 0; q < MAX_QUARTERS; q++) {
    const i = q < 6 ? 0 : q < 40 ? 1 : 2;
    for (const k of KEYS) path[k].push(s[k][i] / 100);
  }
  return path;
}
function startingScenarios(c) {
  // One period from the next quarter on, which continues forever: so growth stays modest (last year's growth, kept
  // between 0% and 4%), net margin at the median of the last 8 quarters, return 3 to 4 points over the government curve.
  const f = facts(c);
  const g0 = round(clamp(f.ttmGrowth, 0, 0.04), 0.001), m0 = clamp(f.medianMargin, -0.8, 0.8);
  const better = m0 > 0 ? 1.1 : 0.9; // a smaller loss is the better case
  const make = (name, g, mFactor, r) => ({
    name,
    path: { growth: Array(MAX_QUARTERS).fill(round(g, 0.001)), margin: Array(MAX_QUARTERS).fill(round(m0 * mFactor, 0.001)), ret: Array(MAX_QUARTERS).fill(r) },
    retMode: 'spread',
  });
  return [
    { ...make(t('defaultNames.optimistic'), g0 + 0.01, better, 0.03), weight: 25 },
    { ...make(t('defaultNames.average'), g0, 1, 0.035), weight: 50 },
    { ...make(t('defaultNames.pessimistic'), g0 - 0.01, 2 - better, 0.04), weight: 25 },
  ];
}
function newModel(c, from) {
  const lengths = [...(from?.lengths ?? (from?.plan ? lengthsOfPlan(from.plan) : DEFAULT_LENGTHS))];
  const periods = periodsFromLengths(lengths);
  const scenarios = (from?.scenarios ?? startingScenarios(c)).map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, rf: s.rf, path: fitPath(s.path, periods) }));
  return { lengths: periods.map((p) => p.length), periods, scenarios, active: Math.min(1, scenarios.length - 1), implied: { key: 'growth', from: Math.min(1, scenarios.length - 1), anchor: 5 } };
}
function setLengths(m, lengths) {
  m.periods = periodsFromLengths(lengths);
  m.lengths = m.periods.map((p) => p.length);
  for (const s of m.scenarios) {
    // Extend the path with its last values first, so a longer plan keeps the far levels.
    for (const k of KEYS) while (s.path[k].length < MAX_QUARTERS) s.path[k].push(s.path[k].at(-1));
    s.path = fitPath(s.path, m.periods);
  }
}

// ---------- State ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('deanalyst.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('deanalyst.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const state = {
  screen: 'home',
  companies: {},
  order: [],
  companyId: 'coca-cola',
  models: {},
  social: null,
  published: store.get('published2', []),
  follows: new Set(store.get('follows', ['lea'])),
  extraChat: store.get('chat', {}),
  prefs: store.get('prefs', { analystUpdates: true, results: true, guidance: true, replies: false }),
  alertsSeen: store.get('alertsSeen', false),
  curves: store.get('curves', []),
  prices: store.get('prices', {}),
  ratings: store.get('ratings', {}),
  myStocks: store.get('myStocks', []),
  x: store.get('x', null),
  dataKey: store.get('dataKey', ''),
  quotes: store.get('quotes', { at: null, bySymbol: {} }),
  quoteError: null,
  rf: [],
  treasury: null,
  guidance: {},
  feedTab: 'feed',
  lesson: { step: 0, shift: 0 },
};
const company = () => state.companies[state.companyId];
const model = () => state.models[state.companyId];
const weightedOf = (c, m) => valueWeighted(baseOf(c), forEngine(m));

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
function closeSheet() { $('#sheet').hidden = true; $('#side').hidden = true; $('#sheet-backdrop').hidden = true; }
// My stocks opens as a layer on the right side of the screen, over any page.
function openMyStocks() {
  if (!state.social) return;
  const s = $('#side');
  $('#sheet').hidden = true;
  s.replaceChildren(el('button', { class: 'btn ghost small sheet-close', onclick: closeSheet }, t('close')), myStocksCard());
  s.hidden = false;
  $('#sheet-backdrop').hidden = false;
}

const ICONS = {
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-6h4v6"/>',
  mine: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 16h7"/>',
  value: '<path d="M4 19l5-6 4 3 7-9"/><path d="M4 4v15h16"/>',
  method: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/><path d="M9 7h6"/>',
  publish: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M5 20h14"/>',
  feed: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.8.3 5 2.6 5 5.8"/>',
  alerts: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',
  analyst: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  results: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 15v-3M12 15V9M16 15v-5"/>',
  guidance: '<path d="M4 17l6-6 4 4 6-6"/><path d="M15 9h5v5"/>',
};
const icon = (name) => { const s = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.innerHTML = ICONS[name]; return s; };

// ---------- Navigation ----------
// Four entries in the menu. Method, Publish and Alerts are screens opened from My work.
const NAV = ['home', 'value', 'feed', 'mine'];
const SCREENS = [...NAV, 'method', 'publish', 'alerts', 'about'];
const entryOf = (screen) => (NAV.includes(screen) ? screen : screen === 'about' ? null : 'mine');
function renderNav() {
  $('#nav').replaceChildren(...NAV.map((s) => {
    const b = el('button', { 'data-go': s, onclick: () => go(s) }, icon(s), el('span', {}, t(`nav.${s}`)));
    if (s === 'mine' && !state.alertsSeen) b.append(el('span', { class: 'badge', 'aria-label': 'new' }, '3'));
    if (s === entryOf(state.screen)) b.setAttribute('aria-current', 'page');
    return b;
  }));
}
function go(screen, { scroll = true } = {}) {
  if (!SCREENS.includes(screen)) screen = 'home';
  state.screen = screen;
  if (screen === 'value' && $('#chart')) { setTimeout(() => { renderChart(); drawCurve(); }); renderAnalysts(); }
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.dataset.screen !== screen;
  if (screen === 'alerts' && !state.alertsSeen) { state.alertsSeen = true; store.set('alertsSeen', true); }
  if (screen === 'publish') renderPublish();
  if (screen === 'feed') renderFeed();
  if (screen === 'alerts') renderAlerts();
  if (screen === 'method') renderMethod();
  if (screen === 'home') renderHome();
  if (screen === 'mine') renderMine();
  if (screen === 'about') renderAbout();
  renderNav();
  renderStrip();
  if (location.hash.slice(1) !== screen) history.replaceState(null, '', `#${screen}`);
  if (scroll) window.scrollTo({ top: 0 });
}

// ---------- Value screen ----------
// One column: what the market says and what your analysis says, the quarters reported and forecast to 30 years,
// the scenarios, the periods with their assumptions, then the reverse engineering and the details.
function renderValue() {
  const c = company();
  const reviews = reviewsOf(c.id);

  const chartCard = el('div', { class: 'card', id: 'chart-card' },
    el('div', { class: 'card-head' }, el('h2', {}, t('chartTitle')), el('span', { class: 'muted small', id: 'chart-scen' })),
    el('div', { class: 'chart', id: 'chart' }),
    el('div', { class: 'legend' },
      el('span', {}, el('i', { class: 'sw sales' }), t('chartSales')),
      el('span', {}, el('i', { class: 'sw profit' }), t('chartProfit')),
      el('span', {}, el('i', { class: 'sw past' }), t('chartReported'))));
  const chartNotes = el('div', { class: 'chart-notes small muted' },
    el('p', {}, t('chartNote')),
    el('p', {}, t('source', { source: c.source.replace('10-K filings', '10-K and 10-Q filings'), date: shortDate(c.extractedAt) })));

  $('#screen-value').replaceChildren(
    el('div', { class: 'mini-value', id: 'mini-value', 'aria-hidden': 'true', hidden: true }),
    el('div', { class: 'company-bar' }, el('h1', { class: 'stock-title' }, c.name, el('span', { class: 'muted' }, ` ${c.ticker}`)), stockBtn(c.id),
      el('button', { class: 'link-btn', id: 'reviews-link', onclick: () => $('#analysts-card').scrollIntoView({ block: 'start', behavior: 'smooth' }) }, reviews.length ? t('reviewsLink', { n: reviews.length, name: c.name }) : t('reviewsNone', { name: c.name }))),
    el('div', { class: 'card value-card', id: 'value-card', 'aria-live': 'polite' }),
    // The first period sits right under the chart, so its sliders and the bars are seen together.
    chartCard,
    el('div', { class: 'card', id: 'periods-card' }),
    chartNotes,
    el('div', { class: 'card', id: 'analysts-card' }),
    financialsCard(c),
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
  renderAnalysts();
  renderGuidance();
  renderPeriods();
  renderDiscount();
  renderImpliedControls();
  update();
  watchValueCard();
}
// ---------- Search any company ----------
// The local server reads the SEC's list and the company's filings (tools/lookup.mjs). What it found is kept in this
// browser, so a company already opened does not need it again.
function addCompany(c, guidance) {
  c.samplePrice ??= state.prices[c.id] ?? null;
  state.companies[c.id] = c;
  if (guidance) state.guidance[c.id] = guidance;
  if (!state.order.includes(c.id)) state.order.push(c.id);
  state.models[c.id] ??= newModel(c);
}
function selectCompany(id) { state.companyId = id; renderValue(); renderStrip(); }
// The strip under the header, on every page: my stocks first, then the stocks most recently reviewed, then any other
// stock opened. Each one shows its ticker and the day's change, and opens the stock's page.
function renderStrip() {
  if (!state.social) return;
  const chip = (id) => {
    const c = state.companies[id];
    return el('button', { class: 'chip', 'data-chip': id, title: c.name, 'aria-pressed': String(state.screen === 'value' && id === state.companyId), onclick: () => openCompany(id) },
      el('span', { class: 'nm' }, c.name), el('span', { class: 'tk' }, c.ticker), changeTag(c));
  };
  const mine = state.myStocks.filter((id) => state.companies[id]);
  const reviewed = state.order.filter((id) => !mine.includes(id)).map((id) => ({ id, k: consensus(id) })).filter((x) => x.k.value != null).sort((x, y) => y.k.date.localeCompare(x.k.date)).map((x) => x.id);
  const others = state.order.filter((id) => !mine.includes(id) && !reviewed.includes(id));
  const label = (text, onclick, opens) => el('button', { class: opens ? 'strip-label opens' : 'strip-label', onclick }, text);
  $('#strip').replaceChildren(...[
    label(t('myStocksTitle'), openMyStocks, true), mine.length ? mine.map(chip) : el('span', { class: 'small muted strip-none' }, t('stripNone')),
    reviewed.length ? [label(t('stripReviewed'), () => go('home')), reviewed.map(chip)] : null,
    others.length ? [label(t('stripOpened'), null), others.map(chip)] : null].flat(Infinity).filter(Boolean));
  const on = $('#strip [aria-pressed="true"]');
  if (on) requestAnimationFrame(() => { $('#strip').scrollLeft = Math.max(0, on.offsetLeft - $('#strip').offsetLeft - 120); });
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
    const known = Object.values(state.companies).find((c) => c.cik === x.cik);
    if (known && !known.id.startsWith('cik-')) { open(known.id); return; }
    const mine = ++asked;
    input.value = x.name;
    message(t('searchReading', { name: x.name }));
    let res, body;
    try { res = await fetch(`${API}/api/company?cik=${x.cik}`); body = await res.json(); } catch { /* shown below */ }
    if (mine !== asked) return;
    if (!res?.ok || !body?.company) {
      if (known) { open(known.id); return; }
      message(body?.why ?? t('searchFailed')); return;
    }
    // Newer figures than the ones kept: start from them.
    if (known && known.quarters.at(-1).end !== body.company.quarters.at(-1).end) delete state.models[known.id];
    addCompany(body.company, body.guidance);
    store.set('companies', { ...store.get('companies', {}), [body.company.id]: body });
    open(body.company.id);
  }
  async function look() {
    const q = input.value.trim();
    const mine = ++asked;
    if (!q) { hits = []; hide(); return; }
    let res, body;
    try { res = await fetch(`${API}/api/search?q=${encodeURIComponent(q)}`); body = await res.json(); } catch { /* shown below */ }
    if (mine !== asked) return;
    hits = res?.ok && Array.isArray(body) ? body : [];
    // Where no server answers (the public site for now), the search covers the companies already on the page.
    if (!res?.ok) {
      const low = q.toLowerCase();
      hits = state.order.map((id) => state.companies[id]).filter((c) => c.name.toLowerCase().includes(low) || c.ticker.toLowerCase().startsWith(low)).map((c) => ({ name: c.name, ticker: c.ticker, cik: c.cik }));
    }
    at = 0;
    if (!hits.length) { message(res?.ok ? t('searchNothing', { q }) : t('searchSampleOnly', { names: state.order.map((id) => state.companies[id].name).join(', ') })); return; }
    show(...hits.map((x, i) => el('button', { type: 'button', role: 'option', id: `hit-${i}`, tabindex: '-1', onmousedown: (e) => e.preventDefault(), onclick: () => pick(x) }, x.name, el('span', { class: 'tk' }, x.ticker))));
    mark();
  }
  input.addEventListener('input', () => { clearTimeout(timer); hits = []; timer = setTimeout(look, 160); });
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
    table(q.map((x) => qName(x.end)), [[t('chartSales'), q.map((x) => mill(x.revenue))], [t('finGrowth'), growth(q, 4)], [t('chartProfit'), q.map((x) => mill(x.netIncome))], [t('finMargin'), q.map((x) => pct(x.netIncome / x.revenue))]]),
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
function renderAnalysts() {
  const box = $('#analysts-card');
  if (!box) return;
  const c = company(), xs = reviewsOf(c.id), k = consensus(c.id);
  box.replaceChildren(
    el('div', { class: 'card-head' }, el('h2', {}, t('reviewsTitle', { name: c.name })), xs.some((v) => v.analyst !== 'me') ? el('span', { class: 'tag' }, t('sampleTag')) : null),
    k.value == null ? '' : el('p', { class: 'small num', id: 'reviews-consensus' }, el('strong', {}, t('reviewsConsensus', { v: money(k.value) })), gapNote(k.value, c), '. ', t('consensusLine', { who: nAnalysts(k.n), lo: money(k.lo), hi: money(k.hi) })),
    xs.length ? el('div', { class: 'reviews' }, xs.map((v) => {
      const p = analyst(v.analyst), r = valuationOf(v);
      return el('div', { class: 'review', 'data-review': p.id },
        el('div', { class: 'person' }, avatar(p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, p.name), el('div', { class: 'small muted' }, t('updated', { date: shortDate(v.date) }))), followBtn(p.id)),
        p.ratings ? stars(p) : null,
        el('div', { class: 'v num' }, rangeOrNone(r, v.scenarios)),
        r.ok ? el('div', { class: 'small muted num' }, `${t('weightedLabel')} ${money(r.perShare)}`, gapNote(r.perShare, c)) : null,
        v.summary ? el('p', { class: 'quote' }, v.summary) : null,
        el('div', { class: 'row' }, el('button', { class: 'btn small', onclick: () => openValuation(v) }, t('open')), el('button', { class: 'btn small ghost', onclick: () => openValuation(v, true) }, `${t('discuss')} (${(v.chat?.length ?? 0) + (state.extraChat[v.id]?.length ?? 0)})`)));
    })) : el('p', { class: 'muted' }, t('reviewsEmpty', { name: c.name })),
    el('button', { class: 'link-btn', onclick: () => go('publish') }, t('reviewsYours', { name: c.name })));
}
// The day's change goes with a share's market price wherever it is shown (founder, 2026-12-22). With the person's
// key it is the fetched price against the previous close; a sample price has a sample change; a typed price has none.
function changeOf(c) {
  if (c.livePrice) return dayChange(state.quotes.bySymbol[c.ticker]);
  return c.id.startsWith('cik-') ? null : state.social?.sampleChanges?.[c.ticker] ?? null;
}
function changeTag(c) {
  const ch = c.samplePrice ? changeOf(c) : null;
  return ch == null ? null : el('span', { class: `chg num ${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}`, 'data-change': c.id }, pctSigned(ch, 2));
}
const priceCell = (c) => (c.samplePrice ? [money(c.samplePrice), el('div', { class: 'small' }, changeTag(c))] : '–');
const priceWords = (c) => { const ch = changeOf(c); return ch == null ? money(c.samplePrice) : t('priceToday', { price: money(c.samplePrice), pct: pctSigned(ch, 2) }); };
const gapNote = (v, c) => (c.samplePrice ? `, ${t('gapVs', { gap: pctSigned(gap(v, c.samplePrice), 0), price: priceWords(c) })}` : '');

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
function renderChart() {
  const box = $('#chart');
  if (!box) return;
  const c = company(), m = model(), s = m.scenarios[m.active];
  const H = horizonOf(m.periods);
  $('#chart-scen').textContent = t('chartScenario', { name: s.name });
  const past = c.quarters.map((x, i) => ({ name: qName(x.end), sales: x.revenue, profit: x.netIncome, growth: i >= 4 ? x.revenue / c.quarters[i - 4].revenue - 1 : null, margin: x.netIncome / x.revenue, past: true }));
  const fut = forecastQuarters(c, s, H);
  const all = [...past, ...fut];
  const n = all.length, P = past.length;
  const W = Math.max(300, Math.round(box.clientWidth || 340)), big = window.innerWidth >= 1100;
  // On a desktop the chart takes what the window leaves once the first period has its place under it.
  const Ht = big ? clamp(window.innerHeight - 510, 220, 640) : W < 500 ? 170 : 210;
  const padL = big ? 84 : 46, padR = 4, padT = big ? 28 : 20, padB = big ? 28 : 20;
  const finite = all.filter((d) => Number.isFinite(d.sales) && Number.isFinite(d.profit));
  // A steady scale while the analyst edits, so the bars visibly move; it changes only when bars would leave the
  // chart or shrink below half of it.
  const rawMax = Math.max(1, ...finite.map((d) => Math.max(d.sales, d.profit)));
  if (!m.chartMax || (!chartHeld && (rawMax > m.chartMax || rawMax < m.chartMax / 2))) m.chartMax = rawMax * 1.25;
  const yMax = m.chartMax;
  const yMin = Math.min(0, ...finite.map((d) => Math.min(d.sales, d.profit)));
  const plotH = Ht - padT - padB;
  const y = (v) => padT + ((yMax - v) / (yMax - yMin)) * plotH;
  const step = (W - padL - padR) / n, bw = Math.max(1, step * 0.74);
  const x = (i) => padL + i * step;
  const sv = svg('svg', { class: big ? 'fc-chart big' : 'fc-chart', viewBox: `0 0 ${W} ${Ht}`, width: W, height: Ht, role: 'img', 'aria-label': t('chartAria', { name: s.name }) });
  // Period bands, the reported part, and what continues after the last period.
  sv.append(svg('rect', { class: 'band past', x: x(0), y: padT - 14, width: P * step, height: plotH + 14 }));
  const lab = (cls, tx, text, anchor = 'start') => { const e = svg('text', { class: cls, x: tx, y: padT - 4, 'text-anchor': anchor }); e.textContent = text; sv.append(e); };
  if (P * step >= 56) lab('band-label', x(0) + 3, t('chartReportedShort'));
  m.periods.forEach((p, j) => {
    const x0 = x(P + p.start), w = p.length * step;
    sv.append(svg('rect', { class: `band ${j % 2 ? 'odd' : 'even'}`, x: x0, y: padT - 14, width: w, height: plotH + 14 }));
    if (w >= 15) lab('band-label', x0 + 3, `P${j + 1}`);
  });
  if (H < MAX_QUARTERS) {
    const x0 = x(P + H);
    sv.append(svg('rect', { class: 'band after', x: x0, y: padT - 14, width: (MAX_QUARTERS - H) * step, height: plotH + 14 }));
    if ((MAX_QUARTERS - H) * step > 70) lab('band-label', x0 + 3, t('chartContinues'));
  }
  // Grid lines and amounts.
  const tick = niceStep((yMax - yMin) / (big ? 6 : 4));
  for (let v = Math.ceil(yMin / tick) * tick; v <= yMax + 1e-6; v += tick) {
    sv.append(svg('line', { class: v === 0 ? 'base' : 'grid', x1: padL, x2: W - padR, y1: y(v) + 0.5, y2: y(v) + 0.5 }));
    const e = svg('text', { class: 'axis', x: padL - 5, y: y(v) + 3, 'text-anchor': 'end' });
    e.textContent = v === 0 ? '0' : bigMoney(v).replace(' ', ' ');
    sv.append(e);
  }
  // Bars: sales, with net profit drawn inside.
  const bar = (cls, i, v) => {
    const top = Math.max(padT - 14, y(Math.max(v, 0))), bot = y(Math.min(v, 0));
    return svg('rect', { class: cls, x: x(i) + (step - bw) / 2, y: top, width: bw, height: Math.max(0.5, bot - top), rx: Math.min(2, bw / 3) });
  };
  all.forEach((d, i) => {
    if (!Number.isFinite(d.sales)) return;
    const kind = d.past ? 'past' : d.after ? 'after' : 'fc';
    sv.append(bar(`b-sales ${kind}`, i, d.sales), bar(`b-profit ${kind}`, i, d.profit));
    const hit = svg('rect', { class: 'hit', x: x(i), y: padT - 14, width: step, height: plotH + 14 });
    const where = d.past ? t('chartTipReported') : d.after ? t('chartTipAfter') : t('chartTipPeriod', { n: m.periods.indexOf(periodOfQuarter(m, d.q)) + 1 });
    withTip(hit, t('chartTip', { q: d.name, where, sales: bigMoney(d.sales), profit: bigMoney(d.profit), margin: pct(d.margin), growth: d.growth == null ? '' : t('chartTipGrowth', { g: pctSigned(d.growth) }) }));
    sv.append(hit);
  });
  // Years along the bottom, every 5 years and at the start.
  let lastLabelX = -1e9;
  all.forEach((d, i) => {
    const m4 = /^Q1 (\d{4})$/.exec(d.name);
    if (!m4 || (i >= P && Number(m4[1]) % (big ? 2 : 5))) return;
    const tx = x(i) + step / 2;
    if (tx - lastLabelX < (big ? 56 : 34)) return;
    lastLabelX = tx;
    const e = svg('text', { class: 'axis', x: tx, y: Ht - 5, 'text-anchor': 'middle' });
    e.textContent = m4[1];
    sv.append(e);
  });
  sv.append(svg('line', { class: 'now', x1: x(P), x2: x(P), y1: padT - 14, y2: padT + plotH }));
  box.replaceChildren(sv);
}
// While a slider is held the scale stays put (bars may run off the top); it adjusts when the slider is let go.
let chartHeld = false;
document.addEventListener('pointerdown', (e) => { if (e.target.matches?.('#screen-value input[type=range]')) chartHeld = true; });
document.addEventListener('pointerup', () => { if (chartHeld) { chartHeld = false; if (state.screen === 'value') renderChart(); } });
let chartTimer;
window.addEventListener('resize', () => { clearTimeout(chartTimer); chartTimer = setTimeout(() => { if (state.screen === 'value') { renderChart(); drawCurve(); } }, 120); });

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
      const copy = { name: t('copyOf', { name: s.name }), weight: 0, retMode: s.retMode, rf: s.rf, path: clonePath(s.path) };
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
const RANGES = { growth: [-20, 40], margin: [-20, 60], ret: [2, 20], spread: [0, 15] };
const rangeOf = (s, k) => RANGES[k === 'ret' && s.retMode === 'spread' ? 'spread' : k];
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
const yearsOf = (n) => (n === 1 ? t('oneQuarter') : n < 4 ? t('quartersN', { n }) : t('quartersYears', { n, y: String(Math.round((n / 4) * 100) / 100) }));
function setPeriodLevel(s, p, k, pctValue) {
  for (let q = p.start; q < p.start + p.length; q++) s.path[k][q] = pctValue / 100;
  update();
}
function renderPeriods() {
  const c = company(), m = model(), s = m.scenarios[m.active], f = facts(c);
  const H = horizonOf(m.periods);
  const last = m.periods.length - 1;
  const change = (edit) => { applyEdit(m, edit); renderPeriods(); update(); };

  const cards = m.periods.map((p, i) => {
    const name = periodLabel(c, p);
    const end = el('select', { class: 'p-end', id: `p${i}-end`, 'data-end': i,
      onchange: (e) => {
        applyEdit(m, { op: 'resize', i, length: Number(e.target.value) - p.start + 1 });
        // The periods always reach 30 years: the quarters left over become the next period.
        if (horizonOf(m.periods) < MAX_QUARTERS) applyEdit(m, { op: 'add' });
        renderPeriods(); update();
        const next = $(`#p${i + 1}-end`);
        if (next) { next.focus({ preventScroll: true }); next.closest('.period').scrollIntoView({ block: 'nearest' }); }
      } });
    // "To 30 years" comes first, so the list opens at the first quarters and not at the far end.
    end.append(el('option', { value: MAX_QUARTERS - 1, selected: p.start + p.length === MAX_QUARTERS }, t('endAll', { q: forecastQ(c, MAX_QUARTERS - 1) })));
    for (let q = p.start; q < MAX_QUARTERS - 1; q++) {
      const yrs = (q + 1) % 4 === 0 ? t('endYears', { y: (q + 1) / 4 }) : '';
      end.append(el('option', { value: q, selected: q === p.start + p.length - 1 }, `${forecastQ(c, q)}${yrs}`));
    }
    const vars = KEYS.map((k) => {
      const id = `p${i}-${k}`;
      const [lo, hi] = rangeOf(s, k);
      const v = s.path[k][p.start] * 100;
      const label = labelOf(s, k);
      return el('div', { class: 'p-var' },
        el('label', { for: id }, label),
        el('span', { class: 'p-box' },
          el('input', { type: 'number', inputmode: 'decimal', step: 0.1, class: 'cell num', id, 'data-k': k, 'data-i': i, value: v.toFixed(1),
            'aria-label': `${label}, ${name}`,
            oninput: (e) => { const x = parseFloat(e.target.value); if (Number.isFinite(x)) setPeriodLevel(s, p, k, x); } }),
          el('span', { class: 'unit' }, '%')),
        el('input', { type: 'range', class: 'p-range', 'data-k': k, 'data-i': i, min: lo, max: hi, step: 0.1, value: clamp(v, lo, hi),
          'aria-label': `${label}, ${name}`,
          oninput: (e) => setPeriodLevel(s, p, k, Number(e.target.value)) }),
        k === 'ret' ? el('div', { class: 'p-eff small muted', 'data-eff': i }) : null);
    });
    return el('section', { class: 'period', 'data-period': i, 'aria-label': `${t('periodN', { n: i + 1 })}: ${name}` },
      el('div', { class: 'period-head' },
        el('div', { class: 'p-num' }, t('periodN', { n: i + 1 }), el('span', { class: 'p-len' }, ` · ${yearsOf(p.length)}`)),
        el('div', { class: 'p-actions' },
          p.length > 1 ? el('button', { class: 'btn small ghost p-split', title: t('splitHelp'), onclick: () => change({ op: 'split', i }) }, t('split')) : null,
          m.periods.length > 1 ? el('button', { class: 'btn small ghost p-remove', onclick: () => change({ op: 'remove', i }) }, t('removePeriod')) : null)),
      el('div', { class: 'p-dates' },
        el('span', {}, t('fromQ', { q: forecastQ(c, p.start) })),
        el('label', { for: `p${i}-end` }, t('toLabel')), end),
      i === last && H < MAX_QUARTERS ? el('p', { class: 'small muted', style: 'margin:4px 0 0' }, t('lastContinues')) : null,
      el('div', { class: 'p-vars' }, vars),
      i < last ? el('button', { class: 'link-btn copy-down', onclick: () => {
        for (const k of KEYS) for (let q = p.start; q < s.path[k].length; q++) s.path[k][q] = s.path[k][p.start];
        update();
      } }, t('copyDown')) : null);
  });

  $('#periods-card').replaceChildren(
    el('div', { class: 'card-head' }, el('h2', {}, t('periodsTitle', { name: s.name })),
      el('button', { class: 'link-btn', onclick: () => {
        const fresh = startingScenarios(c).find((x) => x.name === s.name) ?? startingScenarios(c)[1];
        s.path = fitPath(fresh.path, m.periods);
        s.retMode = fresh.retMode; delete s.rf;
        renderPeriods(); renderDiscount(); update();
      } }, t('resetAssumptions'))),
    el('div', { class: 'small', id: 'horizon', style: 'font-weight:600;margin:0 0 8px' },
      m.periods.length === 1 ? t('horizonOne', { years: String(Math.round((H / 4) * 100) / 100) }) : t('horizonCount', { n: m.periods.length, years: String(Math.round((H / 4) * 100) / 100) })),
    el('div', { class: 'periods' }, cards),
    el('div', { class: 'add-period' },
      H < MAX_QUARTERS ? el('button', { class: 'btn small', id: 'add-period', onclick: () => change({ op: 'add' }) }, t('addPeriod')) : null,
      m.periods.length > 1 ? el('button', { class: 'link-btn', onclick: () => { setLengths(m, DEFAULT_LENGTHS); renderPeriods(); update(); } }, t('resetPeriods')) : null),
    el('p', { class: 'small muted', style: 'margin-top:8px' }, t('periodsIntro'), ' ', t('afterHorizon')),
    el('p', { class: 'small muted' }, t('startingPointNote', { g: pct(f.ttmGrowth), m: pct(f.medianMargin) }), f.medianMargin <= 0 ? ` ${t('lossNote', { name: c.name })}` : ''));
}
function syncGrid() {
  const m = model(), s = m.scenarios[m.active];
  for (const inp of document.querySelectorAll('#periods-card input[data-k]')) {
    if (inp === document.activeElement) continue;
    const p = m.periods[Number(inp.dataset.i)];
    if (!p) continue;
    const x = s.path[inp.dataset.k][p.start] * 100;
    const v = inp.type === 'range' ? String(clamp(x, Number(inp.min), Number(inp.max))) : x.toFixed(1);
    if (inp.value !== v) inp.value = v;
  }
  for (const n of document.querySelectorAll('#periods-card [data-eff]')) {
    const p = m.periods[Number(n.dataset.eff)];
    if (!p) continue;
    const gov = curveMean(s, p), lv = s.path.ret[p.start];
    n.textContent = s.retMode === 'spread' ? t('effSpread', { gov: pct(gov), spread: pct(lv), total: pct(gov + lv) }) : t('effAbs', { gov: pct(gov), spread: pctSigned(lv - gov) });
  }
}

// ---------- Discount rate: absolute, or a spread over the government curve ----------
/** The path the engine values: in spread mode, the return of a quarter is the curve's rate plus the spread. */
const curveOf = (s) => s.rf ?? state.rf;
const eff = (s) => (s.retMode === 'spread' ? { ...s.path, ret: s.path.ret.map((x, q) => x + curveOf(s)[q]) } : s.path);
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
  delete s.rf;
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
    el('p', { class: 'small muted' }, t('discountNote', { date: shortDate(state.treasury.date) })),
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
  { name: t('exampleCurves.grocery'), mode: 'spread', runs: [{ length: 120, level: 0.03 }] },
  { name: t('exampleCurves.ai'), mode: 'spread', runs: [{ length: 20, level: 0.1 }, { length: 20, level: 0.07 }, { length: 80, level: 0.045 }] },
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
  const vals = [...par.map((p) => p.rate), ...fwd, ...Array.from({ length: MAX_QUARTERS }, (_, q) => at(q))].filter(Number.isFinite);
  const lo = Math.min(0, ...vals), hi = Math.max(...vals) * 1.1;
  const x = (yr) => padL + (yr / 30) * (W - padL - padR), y = (v) => padT + ((hi - v) / (hi - lo)) * (Ht - padT - padB);
  const sv = svg('svg', { class: `curve-svg${big ? ' big' : ''}`, viewBox: `0 0 ${W} ${Ht}`, width: W, height: Ht, role: 'img', 'aria-label': t('curveAria') });
  const tick = niceStep((hi - lo) / 5);
  for (let v = Math.ceil(lo / tick) * tick; v <= hi; v += tick) {
    sv.append(svg('line', { class: 'grid', x1: padL, x2: W - padR, y1: y(v), y2: y(v) }));
    const e = svg('text', { class: 'axis', x: padL - 6, y: y(v) + 4, 'text-anchor': 'end' }); e.textContent = pct(v); sv.append(e);
  }
  for (let yr = 0; yr <= 30; yr += 5) { const e = svg('text', { class: 'axis', x: x(yr), y: Ht - 6, 'text-anchor': yr === 30 ? 'end' : 'middle' }); e.textContent = yr === 0 ? t('today') : t('yearN', { y: yr }); sv.append(e); }
  const steps = (f) => Array.from({ length: MAX_QUARTERS }, (_, q) => `${q ? 'L' : 'M'}${x(q / 4).toFixed(1)},${y(f(q)).toFixed(1)} L${x((q + 1) / 4).toFixed(1)},${y(f(q)).toFixed(1)}`).join(' ');
  sv.append(svg('path', { class: 'ln-fwd', d: steps((q) => fwd[q]) }));
  sv.append(svg('path', { class: 'ln-ret', d: steps(at) }));
  sv.append(svg('path', { class: 'ln-yield', d: Array.from({ length: 121 }, (_, i) => `${i ? 'L' : 'M'}${x(i / 4).toFixed(1)},${y(parAt(par, Math.max(i / 4, par[0].years))).toFixed(1)}`).join(' ') }));
  for (const p of par) sv.append(svg('circle', { class: 'pt', cx: x(p.years), cy: y(p.rate), r: big ? 4.5 : 3.5 }));
  for (let q = 0; q < MAX_QUARTERS; q++) {
    const hit = svg('rect', { class: 'hit', x: x(q / 4), y: padT, width: (W - padL - padR) / MAX_QUARTERS, height: Ht - padT - padB });
    withTip(hit, () => t('curveTip', { q: forecastQ(company(), q), y: String((q + 1) / 4), yield: pct(parAt(par, (q + 1) / 4), 2), fwd: pct(fwd[q], 2), ret: pct(at(q), 2) }));
    sv.append(hit);
  }
  box.replaceChildren(sv);
}
// ---------- What the company expects ----------
function renderGuidance() {
  const c = company(), g = state.guidance[c.id];
  const box = $('#guidance-card');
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
  const trend = recentTrend(c.quarters);
  if (!c.samplePrice) { $('#implied-out').replaceChildren(el('p', { class: 'muted' }, t('needPrice'))); return; }
  const res = solveImplied(baseOf(c), eff(src), trend, im.key, c.samplePrice, im.anchor);
  const box = $('#implied-out');
  if (!res.ok) {
    box.replaceChildren(el('div', { class: 'error-box' }, el('strong', {}, t('impliedUnreachable')), el('p', {}, res.error.message)));
    return;
  }
  const fromQ = forecastQ(c, res.anchor);
  const vars = { price: c.id.startsWith('cik-') || c.livePrice ? money(c.samplePrice) : t('samplePriceOf', { v: money(c.samplePrice) }), key: t(`inputs.${im.key}.label`).toLowerCase(), level: pct(res.level, 1), from: fromQ, others: src.name };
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
        : { name: t('impliedName'), weight: 0, retMode: src.retMode, rf: src.rf, path: fitPath({ ...res.path, ret: src.path.ret }, m.periods) });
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
function resultsCard(c, yours, extra, range = null) {
  const shares = c.latest.shares;
  return [
    el('div', { class: 'res-cols' },
      el('div', { class: 'res-col' },
        el('div', { class: 'label' }, t('resMarket'), el('span', { class: 'tag' }, t(c.livePrice ? 'liveTag' : c.id.startsWith('cik-') ? 'typedTag' : 'sampleTag'))),
        c.id.startsWith('cik-')
          ? el('input', { type: 'number', id: 'price-input', class: 'num', min: 0, step: 'any', value: c.samplePrice, placeholder: t('pricePlaceholder'), 'aria-label': t('resMarket'),
            onchange: (e) => {
              const v = Number(e.target.value);
              c.samplePrice = v > 0 ? v : null;
              if (c.samplePrice) state.prices[c.id] = v; else delete state.prices[c.id];
              store.set('prices', state.prices);
              update(); renderAnalysts();
            } })
          : el('div', { class: 'res-big num', id: 'market-price' }, money(c.samplePrice)),
        changeTag(c) ? el('div', { class: 'res-sub', id: 'market-change' }, changeTag(c), ` ${t('today')}`) : null,
        el('div', { class: 'res-sub num', id: 'market-cap' }, c.samplePrice ? t('capLine', { v: bigMoney(c.samplePrice * shares) }) : t('priceHelp'))),
      el('div', { class: 'res-col yours' },
        el('div', { class: 'label' }, t(range && !range.single ? 'resYoursRange' : 'resYours')),
        el('div', { class: 'res-big num', id: 'your-range' }, range ? rangeText(range) : t('noValue')),
        el('div', { class: 'res-sub num', id: 'your-cap' }, range ? t('capLine', { v: rangeText(range, (v) => bigMoney(v * shares)) }) : ''),
        yours ? el('div', { class: 'res-sub num' }, `${t('weightedLabel')} `, el('strong', { id: 'per-share' }, money(yours))) : null)),
    ...extra,
    el('div', { class: 'res-shares' }, t('sharesLine', { n: t('billions', { v: (shares / 1e9).toFixed(2) }) })),
  ];
}
function update() {
  const c = company(), m = model();
  const res = weightedOf(c, m);
  const card = $('#value-card');
  const totalW = sum(m.scenarios.map((s) => s.weight));
  $('#weights-total').textContent = t('weightsNote', { total: `${totalW}%` });
  for (const b of document.querySelectorAll('[data-scen]')) {
    const s = m.scenarios[Number(b.dataset.scen)];
    if (s) b.querySelector('.scen-w').textContent = `${s.weight}%`;
  }
  syncGrid();
  renderChart();
  drawCurve();
  renderImplied(c, m);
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
  const priced = c.samplePrice > 0;
  const gLo = priced ? gap(range.lo, c.samplePrice) : 0, gHi = priced ? gap(range.hi, c.samplePrice) : 0;
  const gapText = !priced ? '' : range.single ? gapTextOf(gLo) : t('gapRange', { a: pctSigned(gLo, 0), b: pctSigned(gHi, 0) });
  const dLo = range.lo - c.samplePrice, dHi = range.hi - c.samplePrice, sh = c.latest.shares;
  const span = (f) => (range.single ? f(dLo) : t('to', { a: f(dLo), b: f(dHi) }));
  card.replaceChildren(...resultsCard(c, res.perShare, [
    !priced ? el('div', { class: 'res-delta', id: 'no-delta' }, t('needPriceShort')) : el('div', { class: 'res-delta' },
      el('span', { class: 'gap-pill num', id: 'gap' }, gapText),
      el('span', { class: 'num', id: 'delta' }, t('deltaLine', { share: span(signedMoney), cap: span((d) => signedBig(d * sh)) }))),
    el('div', { class: 'scen-values' }, m.scenarios.map((s, i) => {
      const it = res.items[i];
      return el('span', { class: 'num' }, t('scenarioLine', { name: s.name, value: it?.ok ? money(it.perShare) : t('noValue'), weight: `${s.weight}%` }));
    }))], range));
  $('#mini-value').replaceChildren(el('span', {}, t('yourValueShort')), el('strong', { class: 'num' }, rangeText(range)), el('span', { class: 'mini-w num' }, `${t('weightedLabel')} ${money(res.perShare)}`), el('span', { class: 'num' }, gapText));
  renderTornado(c, m, res.perShare);
  renderCalc(c, m, res);
}

function renderTornado(c, m, base) {
  const sens = sensitivity(baseOf(c), forEngine(m));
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
    rows.push(el('tr', { class: 'total' }, el('td', {}, t('calcTotal')), el('td', {}), el('td', {}), el('td', { class: 'num' }, mill(R.equity))));
    rows.push(el('tr', { class: 'total' }, el('td', {}, t('calcPerShare', { shares: mill(R.shares) })), el('td', {}), el('td', {}), el('td', { class: 'num' }, money(R.perShare))));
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
    it?.ok ? el('p', { class: 'small muted', style: 'margin-top:8px' }, t('terminalShareNote', { pct: pct(it.result.terminalShare, 0) })) : null,
    el('h3', { style: 'margin-top:12px' }, t('calcWeights')),
    el('div', { class: 'calc-wrap' }, weights));
}

// ---------- Method screen ----------
const LESSON_COMPANY = 'coca-cola';
function renderMethod() {
  const steps = t('methodSteps');
  $('#screen-method').replaceChildren(
    el('div', { class: 'two-col' },
      el('div', {},
        el('div', { class: 'card' }, el('h1', {}, t('methodTitle')), el('p', {}, t('methodIntro')), el('ol', { class: 'steps' }, steps.map((s) => el('li', {}, s)))),
        el('div', { class: 'card' }, el('h2', {}, t('formulaTitle')), el('div', { class: 'formula' }, t('formulaText')), el('p', { class: 'small muted', style: 'margin-top:8px' }, t('formulaLegend')),
          el('h3', { style: 'margin-top:12px' }, t('whyRule')), el('p', { class: 'small' }, t('whyRuleText'))),
        el('div', { class: 'card' }, el('h2', {}, t('variablesTitle')),
          el('dl', { class: 'vars' }, KEYS.flatMap((k) => [el('dt', {}, t(`inputs.${k}.label`)), el('dd', {}, t(`inputs.${k}.help`))]))),
        el('div', { class: 'card' }, el('h2', {}, t('reverseTitle')), el('p', { class: 'small' }, t('reverseText')))),
      el('div', {},
        el('div', { class: 'card', id: 'lesson' }),
        el('div', { class: 'card' }, el('h2', {}, t('referencesTitle')),
          t('references').map((r) => el('div', { class: 'ref' }, el('cite', {}, r.title), el('div', { class: 'small' }, r.author), el('div', { class: 'small muted' }, r.note)))),
        el('p', { class: 'small muted' }, t('notAdvice')))));
  renderLesson();
}
function renderLesson() {
  const box = $('#lesson');
  if (!box) return;
  const c = state.companies[LESSON_COMPANY];
  const steps = t('lessonSteps');
  const i = state.lesson.step;
  const st = steps[i];
  const start = startingScenarios(c)[1];
  const avg = eff({ ...start, path: fitPath(start.path, periodsFromLengths(DEFAULT_LENGTHS)) });
  const base = baseOf(c);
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
  const res = weightedOf(c, m);
  const fields = {};
  const field = (id, label, ph) => { fields[id] = el('textarea', { id: `why-${id}`, rows: 2, placeholder: ph }); return el('div', { class: 'field' }, el('label', { for: `why-${id}` }, label), fields[id]); };
  const form = el('div', { class: 'card' },
    el('h1', {}, t('publishTitle')),
    el('p', { class: 'muted' }, t('publishIntro')),
    el('div', { class: 'vrow' }, el('strong', {}, c.name), el('span', { class: 'v num' }, rangeOrNone(res, m.scenarios))),
    el('p', { class: 'small muted' }, res.ok ? `${t('weightedLabel')} ${money(res.perShare)} · ` : '', m.scenarios.map((s, i) => t('scenarioLine', { name: s.name, value: res.ok && res.items[i]?.ok ? money(res.items[i].perShare) : t('noValue'), weight: `${s.weight}%` })).join(' · ')),
    KEYS.map((k) => field(k, t('whyLabel', { label: t(`inputs.${k}.label`).toLowerCase() }), t('whyPlaceholder'))),
    field('weights', t('whyWeights'), t('whyPlaceholder')),
    field('summary', t('summaryLabel'), t('summaryPlaceholder')),
    el('div', { class: 'field', role: 'radiogroup', 'aria-label': t('shareChoice') },
      el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'share', id: 'share-yes', checked: true }), el('span', {}, el('strong', {}, t('shareYes')), el('span', { class: 'small muted' }, ` ${t('shareYesNote')}`))),
      el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'share', id: 'share-no' }), el('span', {}, el('strong', {}, t('shareNo')), el('span', { class: 'small muted' }, ` ${t('shareNoNote')}`)))),
    el('button', {
      class: 'btn block', id: 'publish-btn', disabled: !res.ok,
      onclick: () => {
        const why = Object.fromEntries(['growth', 'margin', 'ret', 'weights'].map((k) => [k, fields[k].value.trim()]));
        state.published.unshift({
          id: `mine-${Date.now()}`, analyst: 'me', company: c.id, date: new Date().toISOString().slice(0, 10),
          lengths: [...m.lengths], scenarios: m.scenarios.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, rf: s.retMode === 'spread' ? [...curveOf(s)] : undefined, path: clonePath(s.path) })),
          why, summary: fields.summary.value.trim(), chat: [], shared: !$('#share-no').checked,
        });
        store.set('published2', state.published);
        addStock(c.id);
        toast(t(state.published[0].shared ? 'publishDone' : 'savedPrivate'));
        renderPublish();
      },
    }, t('publishButton')));
  const mine = el('div', { class: 'card' }, el('h2', {}, t('myValuations')),
    state.published.length ? state.published.filter((v) => state.companies[v.company]).map((v) => valuationCard(v, { compact: true })) : el('p', { class: 'muted small' }, t('noValuations')));
  $('#screen-publish').replaceChildren(el('div', { class: 'two-col' }, form, mine));
}

// ---------- Feed and analysts ----------
const analyst = (id) => (id === 'me' ? { id: 'me', name: state.x ? `@${state.x.handle}` : t('you'), initials: 'ME', colour: '#A8792B' } : state.social.analysts.find((x) => x.id === id));
const allValuations = () => [...state.published, ...state.social.valuations].filter((v) => state.companies[v.company]).sort((x, y) => y.date.localeCompare(x.date));
const scenariosOf = (v) => v.scenarios.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, rf: s.rf, path: s.path ?? specPath(s) }));
const valuationOf = (v) => valueWeighted(baseOf(state.companies[v.company]), scenariosOf(v).map((s) => ({ weight: s.weight, path: eff(s) })));
/** Three levels (first 6 quarters, to year 10, after) of a scenario, read from its path. */
const specOf = (s) => { if (!s.path) return s; const p = eff(s); return Object.fromEntries(KEYS.map((k) => [k, [p[k][0], p[k][Math.min(6, p[k].length - 1)], p[k][Math.min(40, p[k].length - 1)]].map((x) => x * 100)])); };

function avatar(p) { return el('div', { class: 'avatar', style: `background:${p.colour}`, 'aria-hidden': 'true' }, p.initials); }
// Following is done on X (decision 033). A real analyst's button opens their profile on X, where the person confirms;
// the sample analysts are invented and have none, so here the follow is only kept in this browser.
const followLabel = (on) => (on ? t('following') : xWords('followOnX'));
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
        if (p.x) window.open(`https://x.com/intent/follow?screen_name=${encodeURIComponent(p.x)}`, '_blank', 'noopener');
        else toast(t('followOnXSample'));
      }
      store.set('follows', [...state.follows]);
      const now = state.follows.has(id);
      for (const b of document.querySelectorAll(`[data-follow="${id}"]`)) { b.setAttribute('aria-pressed', String(now)); b.replaceChildren(...[followLabel(now)].flat()); }
      e.currentTarget.blur();
      after?.(now);
    },
  }, followLabel(on));
}
/** Stars: the average of the analyst's followers (sample) and your own rating, kept in this browser. */
function stars(p) {
  const mine = state.ratings[p.id] ?? 0;
  const n = p.ratings.count + (mine ? 1 : 0), avg = (p.ratings.average * p.ratings.count + mine) / n;
  const box = el('div', { class: 'stars', 'data-rate': p.id },
    el('span', { class: 'num' }, el('strong', {}, avg.toFixed(1)), el('span', { class: 'small muted' }, ` ${t('ratingsCount', { n: n.toLocaleString('en-US') })}`)),
    el('span', { role: 'group', 'aria-label': t('yourRating') }, [1, 2, 3, 4, 5].map((i) => el('button', { class: `star${i <= mine ? ' on' : ''}`, 'aria-label': t('starN', { n: i }), 'aria-pressed': String(i === mine),
      onclick: () => { if (mine === i) delete state.ratings[p.id]; else state.ratings[p.id] = i; store.set('ratings', state.ratings); for (const n of document.querySelectorAll(`[data-rate="${p.id}"]`)) n.replaceWith(stars(p)); } }, '★'))),
    el('span', { class: 'small muted' }, mine ? t('yourRatingIs', { n: mine }) : t('rateThem')));
  return box;
}
/** An analyst's stars and votes, your own vote included. */
function ratingsOf(p) {
  const mine = state.ratings[p.id] ?? 0, r = p.ratings ?? { average: 0, count: 0 };
  const count = r.count + (mine ? 1 : 0);
  return { count, average: count ? (r.average * r.count + mine) / count : 0 };
}
const nAnalysts = (n) => t(n === 1 ? 'analyst1' : 'analystsN', { n });
/**
 * The analysts' average value of a stock (decision 033): each analyst's latest valuation, counted by their stars and
 * votes; the main analyst is the one who counts most. Your own valuations stay out of it.
 */
function consensus(id) {
  const latest = new Map();
  for (const v of [...state.social.valuations].sort((a, b) => a.date.localeCompare(b.date))) if (v.company === id) { const r = valuationOf(v); if (r.ok) latest.set(v.analyst, { v, r, range: rangeOfValues(r, v.scenarios) }); }
  const xs = [...latest.values()];
  const avg = analystsAverage(xs.map((x) => ({ id: x.v.analyst, value: x.r.perShare, ratings: ratingsOf(analyst(x.v.analyst)) })));
  if (!avg) return { n: xs.length, xs };
  return { n: xs.length, xs, value: avg.value, main: analyst(avg.main), shares: avg.shares, date: xs.map((x) => x.v.date).sort().at(-1), lo: Math.min(...xs.map((x) => x.range.lo)), hi: Math.max(...xs.map((x) => x.range.hi)) };
}
function consensusCard(id) {
  const c = state.companies[id], k = consensus(id);
  return el('div', { class: 'card', 'data-consensus': id },
    el('div', { class: 'vrow' }, el('strong', {}, c.name, el('span', { class: 'muted small' }, ` ${c.ticker}`)),
      el('span', {}, el('span', { class: 'v num' }, k.value != null ? money(k.value) : t('noConsensus')), k.value != null ? el('span', { class: 'small muted num' }, gapNote(k.value, c)) : null)),
    k.value != null ? el('p', { class: 'small num' }, t('consensusLine', { who: nAnalysts(k.n), lo: money(k.lo), hi: money(k.hi) })) : el('p', { class: 'small muted' }, t('consensusFew')),
    k.xs.map((x) => el('div', { class: 'hyp' }, el('button', { class: 'link-btn', onclick: () => openValuation(x.v) }, analyst(x.v.analyst).name), el('span', { class: 'num' }, ` ${rangeText(x.range)}, ${t('weightedLabel').toLowerCase()} ${money(x.r.perShare)}`))));
}
function valuationCard(v, { compact = false, stockFirst = false } = {}) {
  const p = analyst(v.analyst);
  const c = state.companies[v.company];
  const r = valuationOf(v);
  const g = r.ok && c.samplePrice ? gap(r.perShare, c.samplePrice) : null;
  return el('div', { class: compact ? 'hyp' : 'card' },
    compact || stockFirst ? null : el('div', { class: 'person' }, avatar(p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, p.name), el('div', { class: 'small muted' }, t('updated', { date: shortDate(v.date) }))), followBtn(p.id)),
    el('div', { class: 'vrow' }, el('strong', {}, stockFirst ? el('button', { class: 'link-btn stock-name', onclick: () => openCompany(c.id) }, c.name) : c.name, el('span', { class: 'muted small' }, ` ${c.ticker}`), v.shared === false ? el('span', { class: 'tag' }, t('privateTag')) : null),
      el('span', {}, el('span', { class: 'v num' }, rangeOrNone(r, v.scenarios)),
        g != null ? el('span', { class: 'small muted num' }, ` ${t('weightedVs', { v: money(r.perShare), gap: pctSigned(g, 0), price: priceWords(c) })}`) : null)),
    el('div', { class: 'small muted num' }, v.scenarios.map((s, i) => t('scenarioLine', { name: s.name, value: r.ok && r.items[i]?.ok ? money(r.items[i].perShare) : t('noValue'), weight: `${s.weight}%` })).join(' · ')),
    stockFirst ? el('div', { class: 'small muted' }, t('byLine', { name: p.name, date: shortDate(v.date) })) : null,
    v.summary ? el('p', { class: 'quote', style: 'margin-top:8px' }, v.summary) : null,
    el('div', { class: 'row', style: 'margin-top:8px' },
      el('button', { class: 'btn small', onclick: () => openValuation(v) }, t('open')),
      stockFirst ? stockBtn(c.id) : null,
      p.id === 'me' && v.shared !== false && r.ok ? shareOnX(v, r) : null,
      compact ? null : el('button', { class: 'btn small ghost', onclick: () => openValuation(v, true) }, `${t('discuss')} (${(v.chat?.length ?? 0) + (state.extraChat[v.id]?.length ?? 0)})`),
      p.id !== 'me' && !compact ? el('button', { class: 'btn small ghost', onclick: () => openSupport(p) }, t('support')) : null));
}

function openValuation(v, toChat = false) {
  const p = analyst(v.analyst);
  const c = state.companies[v.company];
  const r = valuationOf(v);
  const chatList = el('div', { class: 'chat' });
  const drawChat = () => {
    const msgs = [...(v.chat ?? []), ...(state.extraChat[v.id] ?? [])];
    chatList.replaceChildren(...msgs.map((msg) => {
      const who = msg.who === 'me' ? t('you') : analyst(msg.who)?.name ?? msg.who;
      return el('div', { class: `msg${msg.who === 'me' ? ' mine' : ''}` }, el('div', { class: 'who' }, `${who}, ${shortDate(msg.date)}`), msg.text);
    }));
  };
  const box = el('input', { type: 'text', placeholder: t('chatPlaceholder'), 'aria-label': t('chatPlaceholder') });
  const send = () => {
    const text = box.value.trim();
    if (!text) return;
    (state.extraChat[v.id] ??= []).push({ who: 'me', text, date: new Date().toISOString().slice(0, 10) });
    store.set('chat', state.extraChat);
    box.value = '';
    drawChat();
  };
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  // Without following the analyst, a reader sees the value and the summary; the rest is for followers (decision 033).
  const locked = p.id !== 'me' && !state.follows.has(p.id);
  const chatHead = el('h2', { style: 'margin-top:16px' }, t('chatTitle'));
  drawChat();
  const specTable = el('div', { class: 'calc-wrap' }, el('table', { class: 'calc spec' },
    el('thead', {}, el('tr', {}, el('th', {}), ['near', 'mid', 'far'].map((h) => el('th', {}, t(`specHead.${h}`))))),
    el('tbody', {}, v.scenarios.map((s, i) => {
      const sp = specOf(s);
      return [
        el('tr', { class: 'spec-scen' }, el('td', { colspan: 4 }, el('strong', {}, s.name), ` · ${s.weight}% · `, el('span', { class: 'num' }, r.ok && r.items[i]?.ok ? money(r.items[i].perShare) : t('noValue')))),
        KEYS.map((k) => el('tr', {}, el('td', {}, t(`inputs.${k}.short`)), sp[k].map((x) => el('td', { class: 'num' }, pct(x / 100, 1))))),
      ];
    }))));
  openSheet(el('div', {},
    el('div', { class: 'person' }, avatar(p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, p.name), el('div', { class: 'small muted' }, t('updated', { date: shortDate(v.date) })))),
    el('div', { class: 'vrow' }, el('h2', { style: 'margin:0' }, c.name), el('span', { class: 'v num' }, rangeOrNone(r, v.scenarios))),
    r.ok ? el('p', { class: 'small muted num' }, `${t('weightedLabel')} ${money(r.perShare)}`) : null,
    v.summary ? el('p', { class: 'quote' }, v.summary) : null,
    locked ? el('div', { class: 'locked', id: 'locked' }, el('p', {}, el('strong', {}, t('lockedTitle', { name: p.name }))), el('p', { class: 'small muted' }, t('lockedText')),
      followBtn(p.id, (now) => { if (now) openValuation(v, toChat); })) : [
    specTable,
    el('h3', { style: 'margin-top:12px' }, t('hypotheses')),
    ['growth', 'margin', 'ret', 'weights'].map((k) => (v.why?.[k] ? el('div', { class: 'hyp' },
      el('div', { class: 'k' }, k === 'weights' ? t('whyWeights') : t(`inputs.${k}.label`)), el('div', {}, v.why[k])) : null)),
    el('div', { class: 'row', style: 'margin-top:10px' },
      el('button', { class: 'btn small', onclick: () => {
        state.companyId = v.company;
        state.models[v.company] = newModel(c, { lengths: v.lengths ?? (v.plan || v.scenarios[0]?.path ? undefined : SPEC_LENGTHS), plan: v.plan, scenarios: scenariosOf(v).map((s) => ({ ...s, path: clonePath(s.path) })) });
        closeSheet(); go('value'); renderValue(); toast(t('tryTheirsDone'));
      } }, t('tryTheirs')),
      followBtn(p.id, () => openValuation(v)),
      p.id !== 'me' ? el('button', { class: 'btn small ghost', onclick: () => openSupport(p) }, t('support')) : null),
    chatHead, chatList,
    el('div', { class: 'row' }, el('div', { style: 'flex:1' }, box), el('button', { class: 'btn small', onclick: send }, t('send')))]));
  if (toChat) setTimeout(() => chatHead.scrollIntoView({ block: 'start' }), 30);
}

function renderFeed() {
  const tab = (id, label) => el('button', { role: 'tab', 'aria-selected': String(state.feedTab === id), onclick: () => { state.feedTab = id; renderFeed(); } }, label);
  const body = state.feedTab === 'feed'
    ? el('div', { class: 'two-col' }, allValuations().map((v) => valuationCard(v)))
    : state.feedTab === 'consensus'
    ? el('div', {}, el('p', { class: 'muted' }, t('consensusIntro')), el('div', { class: 'two-col' }, state.order.filter((id) => consensus(id).n).map(consensusCard)))
    : el('div', { class: 'two-col' }, state.social.analysts.map((p) => el('div', { class: 'card' },
      el('div', { class: 'person' }, avatar(p), el('div', { style: 'flex:1' }, el('div', { class: 'name' }, p.name), el('div', { class: 'small muted' }, `${t('followers', { n: p.followers.toLocaleString('en-US') })} · ${t('valuationsCount', { n: p.valuations })}`)), followBtn(p.id)),
      stars(p),
      el('p', { style: 'margin-top:10px' }, p.bio),
      el('p', { class: 'small' }, el('strong', {}, `${t('trackRecord')}: `), p.track),
      el('div', { class: 'row' },
        state.social.valuations.filter((v) => v.analyst === p.id).map((v) => el('button', { class: 'btn small ghost', onclick: () => openValuation(v) }, state.companies[v.company].name)),
        el('button', { class: 'btn small', onclick: () => openSupport(p) }, t('support'))))));
  $('#screen-feed').replaceChildren(el('div', { class: 'tabs', role: 'tablist' }, tab('feed', t('feedTab')), tab('analysts', t('analystsTab')), tab('consensus', t('consensusTab'))), body);
}

// ---------- Market prices with the person's own key (decision 027) ----------
// The key is kept in this browser and sent to the provider only. Without a key, the sample prices stay.
const provider = PROVIDERS.finnhub;
function applyQuotes() {
  for (const c of Object.values(state.companies)) {
    const q = state.dataKey ? state.quotes.bySymbol[c.ticker] : null;
    if (q) { if (!c.livePrice) c.priceBefore = c.samplePrice ?? null; c.samplePrice = q.price; c.livePrice = true; }
    else if (c.livePrice) { c.samplePrice = c.priceBefore; c.livePrice = false; }
  }
}
// After prices arrive. On its own every minute (`quiet`), the page changes only its figures: the stock's page keeps
// its place and what is being typed, and My work is left alone.
function showPrices({ quiet = false } = {}) {
  applyQuotes();
  renderStrip();
  if (state.screen === 'home') renderHome();
  if (state.screen === 'mine' && !quiet) renderMine();
  if (state.screen === 'value') { if (quiet && $('#value-card')) { update(); renderAnalysts(); } else renderValue(); }
}
async function refreshQuotes({ quiet = false } = {}) {
  if (!state.dataKey) return null;
  const symbols = [...FUNDS.map((f) => f.symbol), ...state.order.map((id) => state.companies[id].ticker).filter(Boolean)].slice(0, 40);
  const r = await fetchQuotes(symbols, state.dataKey);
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
  if (refreshing || !state.dataKey || document.hidden) return;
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
  if (!state.dataKey) return t('keyNone');
  if (state.quoteError) return t(`keyError.${state.quoteError}`, { provider: provider.name });
  const n = Object.keys(state.quotes.bySymbol).length;
  return n ? t('keyWorks', { n, provider: provider.name, time: quoteTime() }) : t('keyWaiting', { provider: provider.name });
}

// ---------- Home ----------
// The welcome page: the day on the market, where the price stands furthest from the community's value, the latest
// analyses shared, the analysts most followed.
const openCompany = (id) => { closeSheet(); selectCompany(id); go('value'); };
const lineTo = (id) => ({ class: 'go', tabindex: '0', 'data-open': id, onclick: () => openCompany(id), onkeydown: (e) => { if (e.key === 'Enter') openCompany(id); } });
const gapWords = (g) => (g == null ? '–' : Math.abs(g) < 0.005 ? t('rankEqual') : t(g < 0 ? 'rankBelow' : 'rankAbove', { pct: pct(Math.abs(g), 0) }));
// The stocks most recently analysed, one line per stock: the analysts' average value and the main analyst.
// The line opens the stock's page, where each analyst's own analysis is.
function latestCard() {
  const rows = state.order.map((id) => ({ c: state.companies[id], k: consensus(id) })).filter((x) => x.k.value != null).sort((a, b) => b.k.date.localeCompare(a.k.date)).slice(0, 8);
  return el('div', { class: 'card', id: 'latest' },
    el('div', { class: 'card-head' }, el('h2', {}, t('latestTitle')), el('button', { class: 'link-btn', onclick: () => go('feed') }, t('seeAll'))),
    el('table', { class: 'rank num' },
      el('thead', {}, el('tr', {}, el('th', {}, t('rankStock')), el('th', {}, t('marketPrice')), el('th', {}, t('communityValue')), el('th', {}, t('rankGap')), el('th', {}, t('analystCol')))),
      el('tbody', {}, rows.map(({ c, k }) => el('tr', lineTo(c.id),
        el('td', {}, el('strong', {}, c.name), el('div', { class: 'small muted' }, `${c.ticker} · ${nAnalysts(k.n)}`)),
        el('td', {}, priceCell(c)),
        el('td', {}, money(k.value), el('div', { class: 'small muted' }, k.lo === k.hi ? '' : t('to', { a: money(k.lo), b: money(k.hi) }))),
        el('td', {}, el('strong', {}, gapWords(priceGap(c.samplePrice, k.value)))),
        el('td', {}, k.main.name, el('div', { class: 'small muted' }, dayMonth(k.date))))))));
}
function marketsCard() {
  const live = state.dataKey && FUNDS.some((f) => state.quotes.bySymbol[f.symbol]);
  const tiles = FUNDS.map((f) => {
    const q = live ? state.quotes.bySymbol[f.symbol] : state.social.markets?.[f.symbol];
    const ch = dayChange(q);
    return el('div', { class: 'tile', 'data-fund': f.symbol },
      el('span', { class: 'k' }, f.follows),
      el('span', { class: `v num ${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}` }, ch == null ? t('noValue') : pctSigned(ch, 2)),
      el('span', { class: 'small muted num' }, q ? `${f.symbol} ${money(q.price)}` : f.symbol));
  });
  // One slim bar: the title and the three indices side by side. Where the figures come from is said in About.
  return el('div', { class: 'card market-bar', id: 'markets' },
    el('h2', {}, t('marketsTitle'), live ? null : el('span', { class: 'tag' }, t('sampleTag'))),
    el('div', { class: 'tiles' }, tiles));
}
function gapTable(rows, id, title, word) {
  return el('div', { class: 'card', id },
    el('h2', {}, title),
    rows.length ? el('table', { class: 'rank num' },
      el('thead', {}, el('tr', {}, el('th', {}, t('rankCompany')), el('th', {}, t('marketPrice')), el('th', {}, t('communityValue')), el('th', {}, t('rankGap')))),
      el('tbody', {}, rows.map((r) => el('tr', lineTo(r.id),
        el('td', {}, el('strong', {}, r.c.name), el('div', { class: 'small muted' }, `${r.c.ticker} · ${nAnalysts(r.n)}`)),
        el('td', {}, money(r.price), r.c.livePrice ? null : el('span', { class: 'tag' }, t(r.id.startsWith('cik-') ? 'typedTag' : 'sampleTag')), el('div', { class: 'small' }, changeTag(r.c))),
        el('td', {}, money(r.value)),
        el('td', {}, el('strong', {}, t(word, { pct: pct(Math.abs(r.gap), 0) })))))))
      : el('p', { class: 'muted' }, t('rankNone')));
}
// A row of "my stocks": the price, what the community computes, what you compute.
function myStocksCard() {
  const ids = state.myStocks.filter((id) => state.companies[id]);
  const others = state.order.filter((id) => !ids.includes(id));
  const mineOf = (id) => { const v = state.published.find((x) => x.company === id); const r = v && valuationOf(v); return r?.ok ? r.perShare : null; };
  return el('div', { class: 'card', id: 'my-stocks' },
    el('h2', {}, t('myStocksTitle')),
    ids.length ? el('table', { class: 'rank num' },
      el('thead', {}, el('tr', {}, el('th', {}, t('rankStock')), el('th', {}, t('marketPrice')), el('th', {}, t('communityValue')), el('th', {}, t('yourValueShort')), el('th', {}, ''))),
      el('tbody', {}, ids.map((id) => {
        const c = state.companies[id], k = consensus(id), mine = mineOf(id);
        return el('tr', lineTo(id),
          el('td', {}, el('strong', {}, c.name), el('div', { class: 'small muted' }, c.ticker)),
          el('td', {}, priceCell(c)),
          el('td', {}, k.value != null ? money(k.value) : '–'),
          el('td', {}, mine != null ? money(mine) : el('span', { class: 'muted' }, t('valueIt'))),
          el('td', {}, el('button', { class: 'link-btn', 'aria-label': t('removeStock', { name: c.name }), onclick: (e) => { e.stopPropagation(); removeStock(id); }, onkeydown: (e) => e.stopPropagation() }, t('remove'))));
      })))
      : el('p', { class: 'muted' }, t('myStocksEmpty')),
    others.length ? el('div', { class: 'row', style: 'margin-top:10px' }, others.map((id) => el('button', { class: 'chip', 'data-add': id, onclick: () => addStock(id) }, `+ ${state.companies[id].name}`))) : null,
    el('p', { class: 'small', style: 'margin-top:10px' }, el('button', { class: 'link-btn', onclick: () => { closeSheet(); $('#company-search')?.focus(); } }, t('findStock'))));
}
function addStock(id) { if (!state.myStocks.includes(id)) { state.myStocks.push(id); store.set('myStocks', state.myStocks); } refreshStocks(); }
function removeStock(id) { state.myStocks = state.myStocks.filter((x) => x !== id); store.set('myStocks', state.myStocks); refreshStocks(); }
const stocksBtnText = () => { $('#my-stocks-btn').textContent = state.myStocks.length ? `${t('myStocksTitle')} (${state.myStocks.length})` : t('myStocksTitle'); };
function refreshStocks() {
  renderStrip();
  if (!$('#side').hidden) openMyStocks();
  stocksBtnText();
  if (state.screen === 'home') renderHome();
  for (const b of document.querySelectorAll('[data-stock]')) { const on = state.myStocks.includes(b.dataset.stock); b.setAttribute('aria-pressed', String(on)); b.textContent = t(on ? 'inMyStocks' : 'addToMyStocks'); }
}
function stockBtn(id) {
  const on = state.myStocks.includes(id);
  return el('button', { class: 'btn small ghost', 'data-stock': id, 'aria-pressed': String(on), onclick: (e) => { e.currentTarget.blur(); if (state.myStocks.includes(id)) removeStock(id); else addStock(id); } }, t(on ? 'inMyStocks' : 'addToMyStocks'));
}
// The analysts you follow, each with their latest analysis; then others to follow.
function followedCard() {
  const latestOf = (p) => state.social.valuations.filter((v) => v.analyst === p.id && state.companies[v.company]).sort((a, b) => b.date.localeCompare(a.date))[0];
  const row = (p) => {
    const v = latestOf(p), r = v && valuationOf(v);
    return el('div', { class: 'hyp' }, el('div', { class: 'person' }, avatar(p),
      el('div', { style: 'flex:1' }, el('div', { class: 'name' }, p.name),
        el('div', { class: 'small muted' }, v && r.ok ? el('button', { class: 'link-btn', onclick: () => openValuation(v) }, t('latestOf', { company: state.companies[v.company].name, value: money(r.perShare), date: shortDate(v.date) })) : t('followers', { n: p.followers.toLocaleString('en-US') }))),
      followBtn(p.id)));
  };
  const byFollowers = [...state.social.analysts].sort((a, b) => b.followers - a.followers);
  const mine = byFollowers.filter((p) => state.follows.has(p.id)), rest = byFollowers.filter((p) => !state.follows.has(p.id)).slice(0, 3);
  return el('div', { class: 'card', id: 'my-analysts' },
    el('div', { class: 'card-head' }, el('h2', {}, t('myAnalystsTitle')), el('button', { class: 'link-btn', onclick: () => { state.feedTab = 'analysts'; go('feed'); } }, t('seeAll'))),
    mine.length ? mine.map(row) : el('p', { class: 'muted' }, t('myAnalystsEmpty')),
    rest.length ? el('h3', { style: 'margin-top:14px' }, t('moreAnalysts')) : null, rest.map(row));
}
function renderHome() {
  if (!state.social) return;
  const rows = state.order.map((id) => { const c = state.companies[id], k = consensus(id); return { id, c, n: k.n, price: c.samplePrice, value: k.value }; }).filter((r) => r.value != null);
  const { below, above } = rankGaps(rows);
  $('#screen-home').replaceChildren(
    marketsCard(),
    // Two columns of the same width, so every box shares the same left and right edges.
    el('div', { class: 'home-top' },
      el('div', {}, latestCard(), followedCard()),
      el('div', {},
        gapTable(below, 'rank-below', t('rankBelowTitle'), 'rankBelow'), gapTable(above, 'rank-above', t('rankAboveTitle'), 'rankAbove'))));
}

// ---------- X: sign in, share, follow ----------
// Sign in opens X's own sign-in page (decision 031), through the local server: nobody types a name here. Sharing
// and following open X's own pages too, where the person confirms.
// X's own logo, as X publishes it (a filled shape, not a drawn cross).
const X_LOGO = '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>';
const xIcon = () => { const s = svg('svg', { viewBox: '0 0 24 24', class: 'x-logo', 'aria-hidden': 'true' }); s.innerHTML = X_LOGO; return s; };
// "Sign in with", then the logo in place of the letter X. Screen readers get the whole sentence.
const xWords = (key) => [el('span', { 'aria-hidden': 'true' }, t(key).replace(/\s*X$/, '')), xIcon(), el('span', { class: 'sr-only' }, t(key))];
function renderAccount() {
  $('#account').replaceChildren(el('button', { class: 'btn small x-btn', id: 'account-btn', onclick: openSignIn }, state.x ? `@${state.x.handle}` : xWords('signInX')));
}
function setX(handle) {
  state.x = handle ? { handle } : null;
  store.set('x', state.x);
  renderAccount(); closeSheet(); go(state.screen, { scroll: false });
}
async function openSignIn() {
  if (state.x) {
    openSheet(el('div', {}, el('h2', {}, `@${state.x.handle}`), el('p', { class: 'muted' }, t('signedInText')),
      el('button', { class: 'btn ghost', id: 'sign-out', onclick: () => setX(null) }, t('signOut'))));
    return;
  }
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
  if (p?.handle) { setX(p.handle); toast(t('signedInAs', { handle: p.handle })); } else toast(t('signInError.failed'));
}
// Your own analysis as a post on X: X's own page opens with the text ready, and you press Post there.
function shareText(v, r) {
  const c = state.companies[v.company], range = rangeOfValues(r, v.scenarios);
  return t('shareText', { name: c.name, ticker: c.ticker, value: money(r.perShare), range: range && !range.single ? t('shareRange', { range: rangeText(range) }) : '', price: c.samplePrice ? t('sharePrice', { price: money(c.samplePrice) }) : '', summary: v.summary ? ` ${v.summary}` : '' }).replace(/\s+/g, ' ').trim().slice(0, 270);
}
function shareOnX(v, r) {
  return el('a', { class: 'btn small ghost', 'data-share-x': v.id, href: `https://x.com/intent/tweet?text=${encodeURIComponent(shareText(v, r))}`, target: '_blank', rel: 'noopener noreferrer' }, xWords('shareOnX'));
}

// ---------- About ----------
// Where every figure comes from and how it is computed: said once here, not under each box (founder, 2026-12-22).
function renderAbout() {
  const live = state.dataKey && Object.keys(state.quotes.bySymbol).length > 0;
  const part = (title, ...paras) => el('div', { class: 'about-part' }, el('h2', {}, title), paras.filter(Boolean).map((p) => el('p', {}, p)));
  $('#screen-about').replaceChildren(el('div', { class: 'card about', id: 'about' },
    el('h1', {}, t('aboutTitle')),
    part(t('about.whatTitle'), t('about.what')),
    part(t('about.marketTitle'), t('about.market'),
      live ? t('about.marketLive', { provider: provider.name, time: quoteTime() }) : [t('about.marketSample'), ' ', el('button', { class: 'link-btn', onclick: () => go('mine') }, t('addKey'))]),
    part(t('about.pricesTitle'), t('about.prices', { provider: provider.name }), t('keyNote', { provider: provider.name })),
    part(t('about.communityTitle'), t('communityHow'), t('about.community')),
    part(t('about.figuresTitle'), t('about.figures')),
    part(t('about.xTitle'), t('about.x')),
    part(t('about.mockTitle'), t('sampleNote'))));
}

// ---------- My work ----------
function renderMine() {
  const input = el('input', { type: 'password', id: 'data-key', autocomplete: 'off', spellcheck: 'false', value: state.dataKey, placeholder: t('keyPlaceholder'), 'aria-label': t('keyTitle') });
  const status = el('p', { class: 'small', id: 'key-status', role: 'status' }, keyStatus());
  const save = async () => {
    setDataKey(input.value);
    if (!state.dataKey) { showPrices(); return; }
    status.textContent = t('keyWaiting', { provider: provider.name });
    await refreshQuotes();
  };
  const work = el('div', { class: 'card' }, el('h1', {}, t('mineTitle')),
    el('h3', {}, t('myValuations')),
    state.published.length ? state.published.map((v) => valuationCard(v, { compact: true })) : el('p', { class: 'muted' }, t('mineNone')),
    el('div', { class: 'row', style: 'margin-top:12px' },
      el('button', { class: 'btn', 'data-go': 'publish', onclick: () => go('publish') }, t('nav.publish')),
      el('button', { class: 'btn ghost', 'data-go': 'alerts', onclick: () => go('alerts') }, state.alertsSeen ? t('nav.alerts') : `${t('nav.alerts')} (3)`),
      el('button', { class: 'btn ghost', 'data-go': 'method', onclick: () => go('method') }, t('nav.method'))));
  const key = el('div', { class: 'card', id: 'key-card' }, el('h2', {}, t('keyTitle')),
    el('p', {}, t('keyText', { provider: provider.name })),
    el('p', { class: 'small' }, el('a', { href: provider.signUp, target: '_blank', rel: 'noopener noreferrer' }, t('keyGet', { provider: provider.name }))),
    el('div', { class: 'row' }, input,
      el('button', { class: 'btn small', id: 'key-save', onclick: save }, t('keySave')),
      state.dataKey ? el('button', { class: 'btn small ghost', id: 'key-remove', onclick: () => { setDataKey(''); showPrices(); } }, t('keyRemove')) : null),
    status,
    el('p', { class: 'small muted' }, t('keyNote', { provider: provider.name })));
  $('#screen-mine').replaceChildren(el('div', { class: 'two-col' }, work, key));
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
function renderAlerts() {
  const list = el('div', { class: 'card' }, el('h1', {}, t('alertsTitle')),
    state.social.alerts.map((a) => el('div', { class: 'alert-item' },
      el('div', { class: 'alert-icon' }, icon(a.kind)),
      el('div', { style: 'flex:1' },
        el('div', {}, a.text),
        el('div', { class: 'small muted' }, shortDate(a.date)),
        a.target ? el('button', { class: 'link-btn', onclick: () => openValuation(state.social.valuations.find((v) => v.id === a.target)) }, t('open')) : null,
        a.company ? el('button', { class: 'link-btn', onclick: () => { state.companyId = a.company; go('value'); renderValue(); } }, state.companies[a.company].name) : null))));
  const settings = el('div', { class: 'card' }, el('h2', {}, t('alertsSettings')),
    Object.keys(state.prefs).map((k) => el('label', { class: 'toggle' }, el('span', {}, t(`alertOptions.${k}`)),
      el('span', { class: 'switch' }, el('input', { type: 'checkbox', checked: state.prefs[k], onchange: (e) => { state.prefs[k] = e.target.checked; store.set('prefs', state.prefs); } }), el('span', {})))),
    el('h3', { style: 'margin-top:12px' }, t('channel')),
    el('div', { class: 'channel' }, icon('alerts'), t('channelName')),
    el('p', { class: 'small muted', style: 'margin-top:8px' }, t('channelNote')));
  $('#screen-alerts').replaceChildren(el('div', { class: 'two-col' }, list, settings));
}

// ---------- Start ----------
async function init() {
  $('#app-name').textContent = t('appName');
  $('#tagline').textContent = t('tagline');
  $('#sample-note').replaceChildren(el('button', { class: 'link-btn', id: 'about-link', onclick: () => go('about') }, t('aboutLink')));
  $('#sheet-backdrop').addEventListener('click', closeSheet);
  renderAccount();
  $('#my-stocks-btn').addEventListener('click', openMyStocks);
  stocksBtnText();
  $('#header-search').replaceChildren(searchBox());
  // What sits under the header (the small value bar) needs the header's height, which changes with the width.
  new ResizeObserver(([e]) => document.documentElement.style.setProperty('--head-h', `${Math.round(e.target.getBoundingClientRect().height)}px`)).observe($('#top'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  state.treasury = await (await fetch('data/treasury.json')).json();
  state.rf = quarterRates(state.treasury.par);
  state.guidance = await (await fetch('data/guidance.json')).json();
  const index = await (await fetch('data/index.json')).json();
  for (const { id } of index) {
    const c = await (await fetch(`data/${id}.json`)).json();
    state.companies[id] = c;
    state.order.push(id);
    state.models[id] = newModel(c);
  }
  for (const x of Object.values(store.get('companies', {}))) { try { addCompany(x.company, x.guidance); } catch { /* kept by an older version */ } }
  state.social = await (await fetch('data/sample-social.json')).json();
  applyQuotes();
  await returnFromX();
  renderValue();
  go(location.hash.slice(1) || 'home', { scroll: false });
  refreshQuotes();
  startAutoRefresh();
  window.addEventListener('hashchange', () => go(location.hash.slice(1)));
}
init().catch((e) => { document.body.prepend(el('pre', { style: 'color:#9C3B2E;padding:12px' }, `${t('couldNotStart')} ${e.message}`)); });

// For checks from a test browser.
window.__deanalyst = { state, update, renderPeriods, MIN_SPREAD };
