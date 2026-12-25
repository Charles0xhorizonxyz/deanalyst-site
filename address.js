// A stock's address holds its official ticker (decision 106), so it can be typed: #stock/CELH.

/** A ticker as it is written in an address and compared: BRK.B and brk-b are the same share. */
export const tickerOf = (text) => String(text ?? '').trim().toUpperCase().replace(/[./\s]/g, '-');

/** The id of the company an address names, by ticker first, then by the name used before (#stock/celsius). Null when it is not here. */
export function stockAt(companies, name) {
  const all = Object.values(companies), tk = tickerOf(name);
  if (!tk) return null;
  return (all.find((c) => tickerOf(c.ticker) === tk) ?? all.find((c) => c.id === String(name).trim().toLowerCase()))?.id ?? null;
}

/** What a company's address says: its ticker, or its id when it has none. */
export const stockName = (c) => tickerOf(c.ticker) || c.id;
