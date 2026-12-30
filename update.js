// A new version of the site on a phone or a page left open (decision 307). GitHub lets a browser keep each file for ten
// minutes, and an open tab or the app on the home screen never asks again: so the page asks for the version itself.
const parts = (v) => String(v).match(/\d+/g)?.map(Number) ?? [];
/** Whether version b is later than a: 'v0.0.2.9' < 'v0.0.2.10'. */
export function isNewer(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((y[i] ?? 0) !== (x[i] ?? 0)) return (y[i] ?? 0) > (x[i] ?? 0);
  return false;
}
/** The version named in the text of version.js, or null. */
export const versionIn = (text) => /VERSION = '(v[\d.]+)'/.exec(text ?? '')?.[1] ?? null;
/** What to do about it: nothing, take it at once, or offer it, as one is writing or it was tried before in this tab. */
export const nextStep = ({ here, there, tried, busy }) => (!there || !isNewer(here, there) ? 'none' : busy || tried === there ? 'offer' : 'take');
