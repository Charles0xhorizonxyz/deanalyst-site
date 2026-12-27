// Filling one graph of an analysis with the figures of the analysts or of the industry (decision 117). Pure functions: no DOM, no state.
import { START_LENGTHS, growthLevels } from './start.js';

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const round = (x) => Math.round(x * 10000) / 10000;
/** One path of `n` quarters from several, each counted by its weight. A shorter path holds its last level. Weights that are all zero count as equal. */
export function averagePath(items, n) {
  const total = items.reduce((s, x) => s + x.weight, 0), w = (x) => (total > 0 ? x.weight / total : 1 / items.length);
  return Array.from({ length: n }, (_, q) => items.reduce((s, x) => s + w(x) * x.path[Math.min(q, x.path.length - 1)], 0));
}
/** An industry's yearly growth as a path: as it is for 5 years, then towards a pace that can last for ever (the later levels as a stock opens with). */
export const growthPath = (growth) => { const g = growthLevels(growth); return START_LENGTHS.flatMap((n, i) => Array(n).fill(g[i])); };
/**
 * New scenarios where the variable `key` of the scenario `active` takes, in each period, the average of `target` over it.
 * With `together` the others keep their distance: in points for growth and return; in proportion for a margin, so that none falls under zero by it.
 * targets: one path for each scenario, since a return may be set as a spread or as a full rate; periods: [{ start, length }].
 */
export function fillLevels(scenarios, active, key, targets, periods, together = true) {
  const now = scenarios[active].path[key];
  return scenarios.map((s, i) => {
    if (i !== active && !together) return s;
    const own = [...s.path[key]];
    for (const p of periods) {
      const part = (t) => mean(Array.from({ length: p.length }, (_, k) => t[Math.min(p.start + k, t.length - 1)])), level = part(targets[i]), was = now[p.start], mine = s.path[key][p.start];
      const v = i === active ? level : key === 'margin' && was > 0 && mine > 0 ? level * Math.min(3, mine / was) : s.retMode === scenarios[active].retMode || key !== 'ret' ? level + mine - was : level;
      for (let q = p.start; q < p.start + p.length; q++) own[q] = round(v);
    }
    return { ...s, path: { ...s.path, [key]: own } };
  });
}
