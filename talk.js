// The chat, without the page: who answers whom, what belongs where, what is lively.
// A post: { id, who, text, at (ISO time), re: null | 'stock:<id>' | 'analysis:<id>', to: null | the post it answers, likes }

/** Posts grouped as conversations: a first post, then every answer under it, oldest first. `last` is the latest time. */
export function threads(posts) {
  const byId = new Map(posts.map((p) => [p.id, p])), groups = new Map();
  const rootOf = (p) => { const seen = new Set(); while (p.to && byId.has(p.to) && !seen.has(p.id)) { seen.add(p.id); p = byId.get(p.to); } return p; };
  for (const p of posts) { const r = rootOf(p); if (!groups.has(r.id)) groups.set(r.id, { root: r, replies: [], last: r.at }); if (p !== r) groups.get(r.id).replies.push(p); }
  for (const g of groups.values()) { g.replies.sort((a, b) => a.at.localeCompare(b.at)); g.last = [g.root, ...g.replies].map((p) => p.at).sort().at(-1); }
  return [...groups.values()];
}
/** A text cut into plain words and $TICKER marks of the known tickers. */
export function pieces(text, tickers) {
  return text.split(/(\$[A-Za-z][A-Za-z.]{0,5}\b)/).filter(Boolean).map((x) => { const k = x[0] === '$' ? x.slice(1).toUpperCase() : null; return k && tickers.includes(k) ? { ticker: k } : { text: x }; });
}
/** The stocks a conversation is about: where it was written, and every $TICKER in it. */
export function stocksOf(thread, { companyOfAnalysis, byTicker }) {
  const out = new Set(), [kind, id] = (thread.root.re ?? '').split(':');
  if (kind === 'stock') out.add(id);
  if (kind === 'analysis' && companyOfAnalysis(id)) out.add(companyOfAnalysis(id));
  for (const p of [thread.root, ...thread.replies]) for (const x of pieces(p.text ?? '', Object.keys(byTicker))) if (x.ticker) out.add(byTicker[x.ticker]);
  return out;
}
/** Newest activity first, or the liveliest of the last seven days first: likes, and answers counted twice. */
export function inOrder(list, by, now = Date.now()) {
  const recent = (g) => now - Date.parse(g.last) < 7 * 86400000, heat = (g) => [g.root, ...g.replies].reduce((s, p) => s + (p.likes ?? 0), 0) + 2 * g.replies.length;
  return [...list].sort((a, b) => (by === 'lively' ? recent(b) - recent(a) || heat(b) - heat(a) : 0) || b.last.localeCompare(a.last));
}
