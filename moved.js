// A stock someone added by hand has the id "cik-1018724". When the site covers that company later (decision 157), it gets an id of its own,
// "amazon": what was kept or shared under the old id goes on under the new one, so that the company is never there twice.
// Pure functions: no DOM, no network.

/** The id a company has now. companies: those the site covers. */
export function idNow(companies) {
  const by = new Map(companies.filter((c) => c.cik && !c.id.startsWith('cik-')).map((c) => [`cik-${Number(c.cik)}`, c.id]));
  return (id) => by.get(id) ?? id;
}
const once = (list) => [...new Set(list)];
const work = (now) => (v) => (now(v.company) === v.company ? v : { ...v, company: now(v.company) });
const post = (now) => (p) => { const id = /^stock:(.+)$/.exec(p.re ?? '')?.[1]; return !id || now(id) === id ? p : { ...p, re: `stock:${now(id)}` }; };
/** What is kept by company in this browser. What the new id already has stays. */
export function movedKeys(kept, now) {
  const out = { ...kept };
  for (const [id, x] of Object.entries(kept)) if (now(id) !== id) { delete out[id]; out[now(id)] ??= x; }
  return out;
}
export const movedList = (ids, now) => once(ids.map(now));
export const movedWorks = (works, now) => works.map(work(now));
export const movedPosts = (posts, now) => posts.map(post(now));
/** What everyone shared, as the server gives it. */
export function movedShared(d, now) {
  const followers = {};
  for (const [id, n] of Object.entries(d.stockFollowers ?? {})) followers[now(id)] = (followers[now(id)] ?? 0) + n;
  return { ...d, works: movedWorks(d.works, now), posts: movedPosts(d.posts, now), ...(d.stockFollowers ? { stockFollowers: followers } : {}) };
}
