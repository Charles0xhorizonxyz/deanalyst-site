// Market prices, fetched by the person's own device with the person's own free key (decision 027).
// The key is sent to the provider only. A provider is one entry here, so another can replace it.
export const PROVIDERS = {
  finnhub: {
    name: 'Finnhub',
    signUp: 'https://finnhub.io/register',
    url: (symbol, key) => `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(key)}`,
    // { c: last price, pc: previous close, t: seconds }. An unknown symbol comes back as zeros.
    read: (j) => (j && j.c > 0 ? { price: j.c, prev: j.pc > 0 ? j.pc : null, time: j.t > 0 ? new Date(j.t * 1000).toISOString() : null } : null),
  },
};

// The three large funds that follow the main US indices: ordinary shares, read like any other.
export const FUNDS = [
  { symbol: 'SPY', follows: 'S&P 500' },
  { symbol: 'DIA', follows: 'Dow Jones' },
  { symbol: 'QQQ', follows: 'Nasdaq-100' },
];

/** The day's change of a quote, as a share of the previous close; null when it cannot be said. */
export const dayChange = (q) => (q && q.prev > 0 && q.price > 0 ? q.price / q.prev - 1 : null);

/** How far a value stands from the market price, as a share of the price: -0.2 is "20% below the market price" (decision 105). */
export const marketGap = (price, value) => (price > 0 && value > 0 ? value / price - 1 : null);

/**
 * How many boxes, and how many lines in each, fill `room` without passing it (decision 095). lines: how many each box could show;
 * head: a box without its lines, its margin included; line: one line. A box shows at least `min` lines, or is left out, the last
 * ones first. Gives one number for each box, 0 when it is left out.
 */
export function fitBoxes(room, lines, head, line, min = 3) {
  const out = lines.map(() => 0);
  let left = room;
  for (let i = 0; i < lines.length; i++) {
    const n = Math.min(min, lines[i]);
    if (!n) continue;
    if (left < head + n * line) break;
    out[i] = n; left -= head + n * line;
  }
  for (let more = true; more;) {
    more = false;
    for (let i = 0; i < lines.length; i++) if (out[i] && out[i] < lines[i] && left >= line) { out[i]++; left -= line; more = true; }
  }
  return out;
}

/**
 * The companies with a price and a community value, split in two lists: undervalued, the value above the price (furthest first),
 * and overvalued, the value below it (furthest first). A gap under half a percent is in neither.
 */
export function rankGaps(rows, max = 5) {
  const xs = rows.map((r) => ({ ...r, gap: marketGap(r.price, r.value) })).filter((r) => r.gap != null && Math.abs(r.gap) >= 0.005);
  return {
    under: xs.filter((r) => r.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, max),
    over: xs.filter((r) => r.gap < 0).sort((a, b) => a.gap - b.gap).slice(0, max),
  };
}

/**
 * One quote per symbol, one request after the other. Stops at the first refusal and says why:
 * 'key' (the provider refuses the key), 'limit' (too many requests), 'network' (not reached).
 * Symbols the provider does not know are simply absent.
 */
export async function fetchQuotes(symbols, key, { provider = 'finnhub', fetch = globalThis.fetch, gapMs = 120 } = {}) {
  const p = PROVIDERS[provider];
  const quotes = {};
  if (!p || !key) return { quotes, error: 'key' };
  for (const symbol of [...new Set(symbols)]) {
    let res;
    try { res = await fetch(p.url(symbol, key)); } catch { return { quotes, error: 'network' }; }
    if (res.status === 401 || res.status === 403) return { quotes, error: 'key' };
    if (res.status === 429) return { quotes, error: 'limit' };
    if (!res.ok) return { quotes, error: 'network' };
    let q = null;
    try { q = p.read(await res.json()); } catch { /* not JSON: treated as unknown */ }
    if (q) quotes[symbol] = q;
    if (gapMs) await new Promise((r) => setTimeout(r, gapMs));
  }
  return { quotes, error: null };
}

/** The symbols to read now, within what a minute allows: the `first` ones of the list each time, then those read longest ago. */
export function inTurns(symbols, readAt, { first, most }) {
  const all = [...new Set(symbols)], rest = all.slice(first);
  return [...all.slice(0, first), ...rest.map((s, i) => ({ s, i, at: readAt(s) })).sort((a, b) => a.at - b.at || a.i - b.i).map((x) => x.s)].slice(0, most);
}
