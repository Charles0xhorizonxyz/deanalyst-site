// One's own model: an analysis kept as a general starting point (decision 279).
// It carries what holds for any company: the periods, the scenarios with their names and weights, the returns asked, and how far
// the scenarios stand from their middle. The middle of growth and margin is that of the company it is used on.
import { averagePath } from './fill.js';

const SMALL = 0.02, MOST = 2;
/** A level as far from the new middle as it stood from the old one: in proportion, or by the same points where a proportion says nothing (a middle near zero or below). */
export function sameDistance(level, middle, own) {
  if (middle >= SMALL && own > 0) return own * Math.min(MOST, Math.max(0, level / middle));
  return own + level - middle;
}
/** The scenarios of the model on another company. `fresh`: the scenarios a new analysis of that company opens with. */
export function onCompany(kept, fresh, limit = (k, x) => x) {
  const n = Math.max(...fresh.map((s) => s.path.growth.length), ...kept.map((s) => s.path.growth.length));
  const middle = (xs, k) => averagePath(xs.map((s) => ({ weight: s.weight, path: s.path[k] })), n);
  const old = { growth: middle(kept, 'growth'), margin: middle(kept, 'margin') }, own = { growth: middle(fresh, 'growth'), margin: middle(fresh, 'margin') };
  const moved = (s, k) => old[k].map((m, q) => limit(k, sameDistance(s.path[k][Math.min(q, s.path[k].length - 1)], m, own[k][q])));
  return kept.map((s) => ({ name: s.name, weight: s.weight, retMode: s.retMode, path: { growth: moved(s, 'growth'), margin: moved(s, 'margin'), ret: [...s.path.ret] } }));
}
