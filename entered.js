// A company the SEC's data holds too little of, valued on the few figures a person gives (decision 114): sales of a year and the number of
// shares; growth and the free cash flow margin when they are known. Pure functions: no DOM, no network, no state.
import { recentPace } from './start.js';

/** A typed number: "9,000", "$ 9 000.5", "−12%". Null when nothing is typed, NaN when it is not a number. */
export function typedNumber(text) {
  const s = String(text ?? '').replace(/[\s,$%\u00a0]/g, '').replace(/^[−–]/, '-');
  return s === '' ? null : /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}
/** What is wrong with the figures, by field; empty when they can be used. Sales and shares in units; growth and margin as parts of one, or null. */
export function wrongFigures({ sales, shares, growth, margin }) {
  const out = [];
  if (!(sales > 0 && sales <= 1e13)) out.push('sales');
  if (!(shares > 0 && shares <= 1e13)) out.push('shares');
  if (growth != null && !(growth > -1 && growth <= 100)) out.push('growth');
  if (margin != null && !(margin >= -50 && margin < 1)) out.push('margin');
  return out;
}
/** The last four calendar quarters that are over on a day, oldest first. */
export function lastQuarterEnds(today) {
  const [y, m, d] = today.split('-').map(Number), end = (k) => new Date(Date.UTC(y, k * 3, 0)).toISOString().slice(0, 10);
  let k = Math.floor((m - 1) / 3); // the number of quarters of this year that ended before the present one
  if (end(k + 1) === `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`) k += 1;
  return [3, 2, 1, 0].map((i) => end(k - i));
}
/** The middle of the industries: what stands for a growth or a margin that was not given. */
export function typicalOf(levels) {
  const mid = (k) => { const xs = Object.entries(levels ?? {}).filter(([id, x]) => id.startsWith('industry:') && Number.isFinite(x[k])).map(([, x]) => x[k]).sort((a, b) => a - b); return xs.length ? Math.round(xs[xs.length >> 1] * 1000) / 1000 : 0.05; };
  return { growth: mid('growth'), margin: mid('margin') };
}
/** The company the pages work on. x: { cik, ticker, name }. The year's sales are spread over four equal quarters; `entered` says whose figures they are. */
export function enteredCompany(x, { sales, shares, growth = null, margin = null }, typical, today) {
  const g = growth ?? typical.growth, m = margin ?? typical.margin, ends = lastQuarterEnds(today);
  return {
    id: `cik-${Number(x.cik)}`, name: x.name, ticker: x.ticker, cik: Number(x.cik), currency: 'USD', source: '', extractedAt: today,
    entered: { sales, shares, growth, margin, g, m, date: today },
    years: [{ fiscalYearEnd: ends[3], revenue: sales, operatingIncome: null, operatingMargin: null, netIncome: sales * m }],
    quarters: ends.map((end) => ({ end, revenue: sales / 4, netIncome: (sales * m) / 4, fcf: (sales * m) / 4, derived: false })),
    latest: { fiscalYearEnd: ends[3], revenue: sales, operatingIncome: null, operatingMargin: null, cash: null, debt: null, equity: null, netCash: null, shares, sharesAsOf: today, sharesSource: '', sharesDiluted: null, sharesDilutedAsOf: null, effectiveTaxRate: null },
  };
}
/** The same facts as those read from filings (app.js), from the figures given. The margin given is used as it is, so no free cash flow margin apart. */
export function enteredFacts({ entered: { sales, g, m } }) {
  return { ttm: sales, ttmGrowth: g, pace: { ...recentPace([], []), growth: g, now: g, ttm: g, two: g, last: g, from: 'year', years: null, slowed: false, eased: false }, ttmMargin: m, cashMargin: null, cashUsual: null, lastGrowth: g, medianMargin: m, earns: null };
}
