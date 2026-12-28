// The order a person gives the stocks of their own list (decision 215). Pure: no DOM, no network.
/** ids in the order kept; those it does not hold come last, as they stand. */
export function placed(ids, order) {
  const at = new Map((order ?? []).map((id, i) => [id, i])), n = at.size;
  return ids.map((id, i) => ({ id, k: at.get(id) ?? n + i })).sort((a, b) => a.k - b.k).map((x) => x.id);
}
/** ids with one of them moved by so many places, never past either end. */
export function stepped(ids, id, by) {
  const from = ids.indexOf(id);
  if (from < 0) return ids;
  const rest = ids.filter((x) => x !== id);
  rest.splice(Math.max(0, Math.min(rest.length, from + by)), 0, id);
  return rest;
}
