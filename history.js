// The log of one's own analysis (decision 140): everything that happened to it, oldest first. Pure: what is known comes in, the lines come out.
const when = (v) => v.at ?? v.date;
const full = (at) => (at.length > 10 ? at : `${at}T00:00:00.000Z`);
const ORDER = ['started', 'based', 'filled', 'kept', 'published'];

/**
 * log: { started, before, published, x, events: [{ at, what, … }] }, as this browser kept it. versions: the analyses published or kept,
 * draft: { at, plan, from }, comments and uses: [{ at, who }]. What happened before events were kept is read from the rest.
 */
export function historyOf({ log = {}, versions = [], draft = null, comments = [], uses = [] }) {
  const events = [...(log.events ?? [])], known = new Set(events.filter((e) => e.id).map((e) => e.id)), based = new Set(events.filter((e) => e.what === 'based').map((e) => e.from.id ?? e.from.name));
  if (log.started) events.push({ at: log.started, what: 'started', before: !!log.before });
  for (const v of [...versions].sort((a, b) => full(when(a)).localeCompare(full(when(b))))) {
    if (!known.has(v.id)) events.push({ at: when(v), what: v.sent || when(v) === log.published ? 'published' : 'kept', id: v.id, value: v.value, price: v.price, chat: v.talk !== false });
    if (v.from && !based.has(v.from.id ?? v.from.name)) { based.add(v.from.id ?? v.from.name); events.push({ at: when(v), what: 'based', from: v.from }); }
  }
  if (draft?.from && !based.has(draft.from.id ?? draft.from.name)) events.push({ at: draft.at, what: 'based', from: draft.from });
  if (draft?.plan) events.push({ at: [draft.at, ...events.filter((e) => e.what === 'filled').map((e) => e.at)].sort().at(-1), what: 'changed' });
  if (log.x && !events.some((e) => e.what === 'x')) events.push({ at: log.x, what: 'x' });
  for (const c of comments) events.push({ at: c.at, what: 'comment', who: c.who });
  for (const u of uses) events.push({ at: u.at, what: 'used', who: u.who });
  const rank = (e) => { const i = ORDER.indexOf(e.what); return i < 0 ? ORDER.length : i; };
  events.sort((a, b) => full(a.at).localeCompare(full(b.at)) || rank(a) - rank(b));
  // The first publishing, a new version of what is on the site, or once more after it was taken off.
  let out = null;
  return events.map((e) => {
    if (e.what === 'takenBack') out = 'off';
    if (e.what !== 'published') return e;
    const how = out === 'on' ? 'version' : out === 'off' ? 'again' : 'first';
    out = 'on';
    return { ...e, how };
  });
}
