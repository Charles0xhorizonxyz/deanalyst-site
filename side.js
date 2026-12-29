// The analyses of one analyst side by side (decision 262): a column for each stock, a row for each quarter ahead. Pure: no DOM, no state.
export const YEARS = 30, QUARTERS = YEARS * 4; // then the levels that hold for ever
/** How many scenarios one analysis may hold: a guard for the size of what is sent, not a rule of method. */
export const MOST_SCENARIOS = 30;
const at = (path, q) => path[Math.min(q, path.length - 1)];
/**
 * The rows of one measure. paths: one for each stock, by quarter; a shorter one holds its last level. by: 'quarter' or 'year' (the average of its four quarters).
 * show: how a figure is written. Rows that read the same in every column become one: [{ from, to, cells }], counted from 0; the last has ever: true.
 */
export function sideRows(paths, by, show) {
  const n = by === 'year' ? 4 : 1, rows = [];
  for (let i = 0; i < QUARTERS / n; i++) {
    const cells = paths.map((p) => { let s = 0; for (let q = 0; q < n; q++) s += at(p, i * n + q); return s / n; }), words = cells.map(show).join('|'), last = rows.at(-1);
    if (last?.words === words) last.to = i; else rows.push({ from: i, to: i, cells, words });
  }
  rows.push({ ever: true, cells: paths.map((p) => at(p, QUARTERS)) });
  return rows.map(({ words, ...r }) => r);
}
export const middle = (xs) => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
/** How far each figure stands from the middle of its row, from -1 to 1: 1 is as far as nine in ten figures of the whole measure ever stand. */
export function sideTints(rows) {
  const off = rows.map((r) => { const m = middle(r.cells); return r.cells.map((x) => x - m); }), all = off.flat().map(Math.abs).filter((x) => x > 1e-9).sort((a, b) => a - b), full = all[Math.floor((all.length - 1) * 0.9)] ?? 0;
  return off.map((r) => r.map((x) => (full ? Math.max(-1, Math.min(1, x / full)) : 0)));
}
/** The scenario a column opens with: the one named Average, else the one that weighs most. */
export const mainScenario = (list) => { const i = list.findIndex((s) => /^average$/i.test(s.name)); return i >= 0 ? i : list.reduce((b, s, j) => (s.weight > list[b].weight ? j : b), 0); };
