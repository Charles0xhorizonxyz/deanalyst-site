// The history of each industry since 2010 (decision 153), from mockup/data/history.json, which tools/industry-history.mjs makes. Pure functions: no DOM,
// no network. Figures are kept in tenths of a percent. A level is named by its SEC code: a letter, two, three or four digits; 'all' is every company.
import { classify, fourDigits } from './classify.js';
import { SECTORS, sectorOf } from './groups.js';

const LEVEL = { 1: 'division', 2: 'majorGroup', 3: 'group', 4: 'industry' };
export const levelKey = (code) => (code === 'all' ? 'all' : SECTORS.includes(code) ? `sector:${code}` : LEVEL[String(code).length] ? `${LEVEL[String(code).length]}:${code}` : null);
/**
 * The narrowest level of a company's code whose history holds enough companies to say how five years went: { level, code, name, h }.
 * `sector`: ours, which then stands in place of the SEC's widest level, its divisions (decision 175).
 */
export function historyLevel(code, data, names = {}, sector = null) {
  const four = [...(classify(code, names) ?? [])].reverse();
  for (const l of sector ? [...four.slice(0, 3), { level: 'sector', code: sector, name: null }] : four) { const h = data?.levels?.[`${l.level}:${l.code}`]; if (h?.five) return { ...l, h }; }
  return data?.levels?.all ? { level: 'all', code: 'all', name: null, h: data.levels.all } : null;
}
/**
 * The industries of the site (decision 175): the SEC's four digits, each with its sectors, its history when it has one, and its stocks here.
 * stocks: [{ code, sector, … }]. An industry whose stock we put in another sector by hand (Visa) is in both; its own sector comes first.
 */
export function industriesOf(data, stocks) {
  const by = new Map(), at = (code) => { if (!by.has(code)) { const own = sectorOf(code); by.set(code, { code, sectors: own ? [own] : [], h: data?.levels?.[`industry:${code}`] ?? null, stocks: [] }); } return by.get(code); };
  for (const k of Object.keys(data?.levels ?? {})) if (k.startsWith('industry:')) at(k.slice(9));
  for (const x of stocks) { const code = fourDigits(x.code); if (!code) continue; const i = at(code); i.stocks.push(x); if (x.sector && !i.sectors.includes(x.sector)) i.sectors.push(x.sector); }
  return by;
}
/** One figure of a level by year: [{ year, low, mid, high }], a quarter of the companies under low, a quarter over high; the years without enough companies are left out. */
export const byYear = (h, k, from) => (h[k] ?? []).map((x, i) => x && { year: from + i, low: x[0] / 1000, mid: x[1] / 1000, high: x[2] / 1000 }).filter(Boolean);
/** The middle of the middles: what a usual year looked like. Null when there is none. */
export function usualOf(h, k) { const xs = (h[k] ?? []).filter(Boolean).map((x) => x[1]).sort((a, b) => a - b); return xs.length ? (xs[(xs.length - 1) >> 1] + xs[xs.length >> 1]) / 2000 : null; }
/** The part of past companies that did better than `x`, from the nine tenths [10%, … 90%] of what came. Between 5% and 95%: further out the figures do not say. */
export function partAbove(tenths, x) {
  if (!tenths || !Number.isFinite(x)) return null;
  const v = x * 1000;
  if (v < tenths[0]) return 0.95;
  if (v >= tenths[8]) return 0.05;
  const i = tenths.findIndex((t, j) => j < 8 && v >= t && v < tenths[j + 1]), a = tenths[i], b = tenths[i + 1];
  return 1 - (0.1 * (i + 1) + (b > a ? (0.1 * (v - a)) / (b - a) : 0));
}
