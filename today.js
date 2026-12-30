// "Know this today" on Home (decision 316): which facts the box shows on a day. No network, no page.
const DAY = 864e5;
/** What touches many companies: for thirty days, the newest first. */
export const newsOn = (news, day) => news.filter((n) => n.date <= day && Date.parse(day) - Date.parse(n.date) <= 30 * DAY).sort((a, b) => b.date.localeCompare(a.date));
/** Ten facts on single companies out of the store, others each day. `holds` says whether a fact is still of the last quarter; one that is not is passed over. */
export function factsOn(store, day, holds = () => true, n = 10) {
  const xs = store.filter(holds), k = Math.min(n, xs.length), from = xs.length ? ((Math.floor(Date.parse(day) / DAY) * n) % xs.length) : 0;
  return Array.from({ length: k }, (_, i) => xs[(from + i) % xs.length]);
}
