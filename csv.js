// An analysis as a CSV file, for a spreadsheet (decision 196). Pure: no DOM, no network.
/** One cell. Numbers stay numbers. A text a spreadsheet would run as a formula gets an apostrophe in front: analyses are written by anyone. */
export function cell(x) {
  if (x == null || (typeof x === 'number' && !Number.isFinite(x))) return '';
  if (typeof x === 'number') return String(x);
  const s = String(x), safe = /^\s*[=+\-@]|^[\t\r]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
/** Rows of cells as the text of the file. The mark at its start tells Excel that it is UTF-8. */
export const csvOf = (rows) => `\ufeff${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
/** Ticker, analyst, day of the latest update: "T_Atlas_2026-12-28.csv", without what a file name cannot hold. */
export const csvName = (ticker, analyst, date) => `${[ticker, analyst, date].map((x) => String(x ?? '').normalize('NFC').replace(/[^\p{L}\p{N}.-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '')).filter(Boolean).join('_')}.csv`;
/**
 * The parts of the file. x: { facts: [[label, value]], reasons: [[label, text]], scenarios: [{ name, weight, worth, result }], quarterName(q) }; w: the words of the columns.
 * Each scenario's quarters, what comes after them, and the other amounts add up to its value a share times the shares.
 */
export function analysisRows({ facts, reasons, scenarios, quarterName }, w) {
  const pc = (v) => Math.round(v * 1e6) / 1e4, whole = Math.round, cents = (v) => Math.round(v * 100) / 100;
  const rows = [...facts, []];
  if (reasons.length) rows.push([w.reasons], ...reasons, []);
  rows.push([w.scenario, w.weight, w.value], ...scenarios.map((s) => [s.name, s.weight, s.worth == null ? null : cents(s.worth)]), []);
  rows.push([w.scenario, w.quarter, w.sales, w.growth, w.margin, w.cash, w.ret, w.today]);
  for (const s of scenarios) {
    if (!s.result) continue;
    for (const d of s.result.quarters) rows.push([s.name, quarterName(d.q), whole(d.revenue), pc(d.growth), pc(d.margin), whole(d.netIncome), pc(d.ret), whole(d.pv)]);
    const e = s.result.terminal;
    rows.push([s.name, w.after, null, pc(e.growth), pc(e.margin), null, pc(e.ret), whole(e.pv)]);
  }
  return rows;
}
