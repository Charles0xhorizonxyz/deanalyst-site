// What the server's daily check found since the site was last published (decision 146), laid over the files of the site. Pure.
/** Of two readings of a company, the one that knows more: a later quarter; for the same one, the full report over the release. */
export function newer(site, found) {
  const a = site?.quarters?.at(-1), b = found?.quarters?.at(-1);
  if (!b || found.id !== site.id) return site;
  return b.end > a.end && Date.parse(b.end) - Date.parse(a.end) > 10 * 86400000 ? found : a.release && !b.release && Math.abs(Date.parse(b.end) - Date.parse(a.end)) <= 10 * 86400000 ? found : site;
}
/** The government's curve and the days kept: those of the site, with the ones the server read since. found: { date, par, days } or nothing. */
export function newerRates({ treasury, days }, found) {
  const all = Object.fromEntries(Object.entries({ ...found?.days, ...days }).sort(([a], [b]) => a.localeCompare(b)));
  return found?.par?.length >= 10 && found.date > treasury.date ? { treasury: { ...treasury, date: found.date, par: found.par }, days: all } : { treasury, days: Object.fromEntries(Object.entries(all).filter(([d]) => d <= treasury.date)) };
}
export const newerGuidance = (site, found) => (found?.filed && !(site?.filed >= found.filed) ? found : site);
/** The analyses of the AI analysts, with the reviews published on the server since. ai: { valuations, curves, … }; more: { valuations, curves } or nothing. */
export function withReviews(ai, more) {
  if (!ai || !more?.valuations?.length) return ai;
  const had = new Set(ai.valuations.map((v) => v.id));
  return { ...ai, curves: { ...ai.curves, ...more.curves }, valuations: [...more.valuations.filter((v) => !had.has(v.id)), ...ai.valuations] };
}
/** Lays it over what the page has just read. parts: { companies: [[id, company]], guidance, covered }; gives the same shape back. */
export function layOver({ companies, guidance, covered }, fresh) {
  const by = fresh?.companies ?? {};
  return {
    companies: companies.map(([id, c]) => [id, newer(c, by[id]?.company)]),
    guidance: { ...guidance, ...Object.fromEntries(companies.map(([id]) => [id, newerGuidance(guidance[id], by[id]?.guidance)]).filter(([, g]) => g)) },
    covered: Object.fromEntries(Object.entries(covered).map(([id, c]) => [id, by[id]?.released ? { ...c, released: [...new Set([...by[id].released, ...(c.released ?? [])])].sort().reverse().slice(0, 6) } : c])),
  };
}
