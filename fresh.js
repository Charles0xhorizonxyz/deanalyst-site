// What the server's daily check found since the site was last published (decision 146), laid over the files of the site. Pure.
/** Of two readings of a company, the one that knows more: a later quarter; for the same one, the full report over the release. */
export function newer(site, found) {
  const a = site?.quarters?.at(-1), b = found?.quarters?.at(-1);
  if (!b || found.id !== site.id) return site;
  return b.end > a.end && Date.parse(b.end) - Date.parse(a.end) > 10 * 86400000 ? found : a.release && !b.release && Math.abs(Date.parse(b.end) - Date.parse(a.end)) <= 10 * 86400000 ? found : site;
}
export const newerGuidance = (site, found) => (found?.filed && !(site?.filed >= found.filed) ? found : site);
/** Lays it over what the page has just read. parts: { companies: [[id, company]], guidance, covered }; gives the same shape back. */
export function layOver({ companies, guidance, covered }, fresh) {
  const by = fresh?.companies ?? {};
  return {
    companies: companies.map(([id, c]) => [id, newer(c, by[id]?.company)]),
    guidance: { ...guidance, ...Object.fromEntries(companies.map(([id]) => [id, newerGuidance(guidance[id], by[id]?.guidance)]).filter(([, g]) => g)) },
    covered: Object.fromEntries(Object.entries(covered).map(([id, c]) => [id, by[id]?.released ? { ...c, released: [...new Set([...by[id].released, ...(c.released ?? [])])].sort().reverse().slice(0, 6) } : c])),
  };
}
