// How stocks are grouped (decision 122): by size, from mega to nano, and by sector, in plain words. The sectors are the site's own,
// made from the industry code the SEC gives every company: its divisions put Apple, Coca-Cola and Johnson & Johnson together.
// Pure functions: no DOM, no network.
import { fourDigits } from './classify.js';

/** The size groups, largest first; `from` in dollars of market value. */
export const SIZES = [
  { key: 'mega', from: 200e9 }, { key: 'large', from: 10e9 }, { key: 'mid', from: 2e9 },
  { key: 'small', from: 250e6 }, { key: 'micro', from: 50e6 }, { key: 'nano', from: 0 },
];
export const sizeOf = (cap) => (cap > 0 ? SIZES.find((s) => cap >= s.from).key : null);
/** 0 for the largest group; a size not known comes after all others. */
export const sizeRank = (key) => { const i = SIZES.findIndex((s) => s.key === key); return i < 0 ? SIZES.length : i; };

export const SECTORS = ['technology', 'media', 'health', 'finance', 'property', 'energy', 'food', 'shops', 'leisure', 'transport', 'materials', 'industry'];
// Ranges of SEC codes. The first that holds the code wins, so the narrow ones stand before the wide ones.
const RANGES = [
  ['technology', 3570, 3579], ['technology', 3559, 3559], ['technology', 3661, 3679], ['technology', 7370, 7379], ['technology', 5045, 5045], ['technology', 5065, 5065], ['technology', 3825, 3827],
  ['media', 2700, 2799], ['media', 4800, 4899], ['media', 7800, 7849], ['media', 7310, 7319],
  ['health', 2830, 2836], ['health', 3840, 3851], ['health', 8000, 8099], ['health', 5047, 5047], ['health', 5122, 5122], ['health', 5912, 5912], ['health', 6324, 6324], ['health', 8731, 8731],
  ['property', 6500, 6599], ['property', 6798, 6798], ['property', 7000, 7019],
  ['energy', 6792, 6792], ['finance', 6000, 6799],
  ['energy', 1200, 1399], ['energy', 2900, 2999], ['energy', 4600, 4699], ['energy', 5170, 5179], ['industry', 4950, 4959], ['energy', 4900, 4999],
  ['food', 1, 999], ['food', 2000, 2199], ['food', 2840, 2844], ['food', 5140, 5159], ['food', 5180, 5199],
  ['shops', 5200, 5999],
  ['leisure', 1520, 1531], ['leisure', 2200, 2399], ['leisure', 2500, 2599], ['leisure', 3000, 3029], ['leisure', 3100, 3199], ['leisure', 3630, 3659], ['leisure', 3711, 3716], ['leisure', 3750, 3759], ['leisure', 3790, 3799], ['leisure', 3900, 3999], ['leisure', 7200, 7299], ['leisure', 7500, 7599], ['leisure', 7900, 7999], ['leisure', 8200, 8299],
  ['transport', 4000, 4799],
  ['materials', 1000, 1099], ['materials', 1400, 1499], ['materials', 2400, 2499], ['materials', 2600, 2699], ['materials', 2800, 2899], ['materials', 3030, 3099], ['materials', 3200, 3399],
  ['industry', 1500, 9899],
];
// Large companies whose code hides what they do: Visa and Mastercard, "business services"; Thermo Fisher, "measuring devices"; Alibaba; Disney, "amusement".
const KNOWN = { 1403161: 'finance', 1141391: 'finance', 97745: 'health', 1577552: 'shops', 1744489: 'media' };
/** The sector of an SEC industry code, or null when the code says nothing. `cik`: the company's SEC number, when known. */
export function sectorOf(code, cik = null) {
  if (KNOWN[cik]) return KNOWN[cik];
  const n = Number(fourDigits(code) ?? 0);
  return n ? RANGES.find(([, a, b]) => n >= a && n <= b)?.[0] ?? null : null;
}

const plain = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9& ]/g, ' ').replace(/\s+/g, ' ').trim();
/**
 * The stocks that answer a search: `q`, words of the name or the start of a ticker; `size`, `sector`, and `covered`, only those analysed
 * here; `code`, an industry's four digits. rows: { name, ticker, size, sector, code, covered }. An exact ticker comes first, then the order given.
 */
export function findStocks(rows, { q = '', size = '', sector = '', code = '', covered = false } = {}) {
  const words = plain(q), tk = q.trim().toLowerCase();
  const out = rows.filter((r) => (!size || r.size === size) && (!sector || r.sector === sector) && (!code || r.code === code) && (!covered || r.covered)
    && (!tk || r.ticker.toLowerCase().startsWith(tk) || (words && ` ${plain(r.name)}`.includes(` ${words}`))));
  return tk ? [...out.filter((r) => r.ticker.toLowerCase() === tk), ...out.filter((r) => r.ticker.toLowerCase() !== tk)] : out;
}
