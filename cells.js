// The time line of an analysis is made of fixed cells (decision 274): each quarter of the first five years, each year after, then the long term.
// Periods are cells joined together. Pure functions, in quarters: 0 is the first forecast quarter.
import { MAX_QUARTERS, periodsFromLengths } from './valuation.js';

/** How long the time line stays in quarters: five years. */
export const FINE = 20;
/** The three layouts one can start from again. `standard` is given by the page: it depends on the company. */
export const DETAILED = [...Array(FINE).fill(1), ...Array((MAX_QUARTERS - FINE) / 4).fill(4)], SIMPLE = [20, 20, 80, 4];
/** Does a cell begin at quarter q? */
export const isEdge = (q) => q <= FINE || q % 4 === 0;
/** The edge nearest to a point of the time line. */
export const snap = (x) => (x <= FINE ? Math.round(x) : Math.round(x / 4) * 4);
/** The edges inside a period, where it can be separated; none when it is one cell. */
export const edgesIn = (p) => Array.from({ length: Math.max(0, p.length - 1) }, (_, j) => p.start + j + 1).filter(isEdge);
/** The lengths once the periods i to j are one. */
export const joined = (lengths, i, j) => [...lengths.slice(0, i), lengths.slice(i, j + 1).reduce((a, b) => a + b, 0), ...lengths.slice(j + 1)];
/** One level for each new period: the average of what it covers, or the same figure when there was only one. The last one continues forever, so it keeps the last level. */
export function levelled(path, lengths) {
  const far = path.at(-1), periods = periodsFromLengths(lengths);
  return periods.flatMap((p, i) => {
    const xs = Array.from({ length: p.length }, (_, j) => path[p.start + j] ?? far), one = xs.every((x) => x === xs[0]);
    return Array(p.length).fill(i === periods.length - 1 ? far : one ? xs[0] : xs.reduce((a, b) => a + b, 0) / xs.length);
  });
}
