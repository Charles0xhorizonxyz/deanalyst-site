// Swarms: a set of AI analysts with one owner and one way of working (decisions 249, 250 and 252). The first words of each page are in strings.js,
// under swarmPages; what its owner changes is kept by the server and laid over them. `owner`: the X name that may change the page.
export const SWARMS = [{ id: '0xhorizon', owner: '0xhorizonxyz', name: '0xHorizon', initials: '0x', colour: '#C93A08', face: 'pictures/0xhorizon.png', site: 'https://0xhorizon.xyz',
  analysts: ['nova', 'atlas', 'vesper', 'meridian', 'tangent', 'aurora', 'boreas', 'comet', 'anvil', 'lantern', 'rampart', 'prism', 'quarry', 'harbour', 'pendulum'] }]; // those that came with the site; others are created by the owner
/** A swarm of an invited owner (decision 265), as the site knows it before its owner writes its page. owner: said to the owner only. */
export const guestSwarm = ({ id, name, owner }) => ({ id, name, initials: name.slice(0, 2), colour: '#2B3F73', analysts: [], guest: true, ...(owner ? { owner: owner.toLowerCase() } : {}) });
const BUILT_IN = SWARMS.length;
/** Puts the swarms of guests the reader may see beside the first ones. One that stays is the same object as before. For the page only: the server keeps its own list. */
export function setGuests(list) { const had = SWARMS.splice(BUILT_IN); for (const x of list) { const old = had.find((s) => s.id === x.id), now = guestSwarm(x); if (old) { delete old.owner; Object.assign(old, now); } SWARMS.push(old ?? now); } }
/** The address of a new swarm, from its name; '' when nothing is left of it. */
export const swarmId = (name) => String(name ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
/** The swarm of an address, or of an analyst's `swarm`. */
export const swarmAt = (id) => SWARMS.find((s) => s.id === String(id ?? '').toLowerCase()) ?? null;
/** The swarm an analyst belongs to; null for a person. */
export const swarmOf = (p) => (p?.ai ? swarmAt(p.swarm) : null);
export const ownsSwarm = (s, handle) => Boolean(s && handle && s.owner === String(handle).toLowerCase());

/** The most of each part of a page: letters, and for pictures the length of the address or of the picture itself. */
export const SWARM_MOST = { name: 40, bio: 160, site: 200, about: 6000, analysts: 60, analystName: 24, analystBio: 160, face: 60000, banner: 260000, analystFace: 24000 };
const X_PICTURE = /^https:\/\/pbs\.twimg\.com\/(profile_images|profile_banners)\/[\w./-]{1,200}$/, OWN_PICTURE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const clean = (s, most, lines = false) => (typeof s === 'string' ? s.replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g : /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, most) : '');
/** The address of a picture the server keeps (decision 269): the page gets it in place of the picture, and sends it back when it did not change. */
export const KEPT_PICTURE = /^(?:https:\/\/api\.deanalyst\.org)?\/api\/shared\/picture\/([0-9a-f]{24})$/;
/** The same swarm with `f` done to each of its pictures. */
export const withPictures = (x, f) => { const one = (o) => { const y = { ...o }; for (const k of ['face', 'banner']) if (typeof y[k] === 'string') y[k] = f(y[k]); return y; }; return { ...one(x), ...Object.fromEntries(['analysts', 'crew'].filter((k) => Array.isArray(x[k])).map((k) => [k, x[k].map(one)])) }; };
/** A picture made small by the page, one the server keeps, or one that stands on X. Anything else is refused, so that a page never loads from elsewhere. */
const picture = (s, most) => { if (s == null || s === '') return null; if (typeof s !== 'string' || s.length > most || !(X_PICTURE.test(s) || OWN_PICTURE.test(s) || KEPT_PICTURE.test(s))) throw new Error('picture'); return s; };
/** The address of a website as typed; null when it is none. */
export function siteOf(s) {
  const x = clean(s, SWARM_MOST.site);
  if (!x) return null;
  try { const u = new URL(/^[a-z]+:/i.test(x) ? x : `https://${x}`); return u.protocol === 'https:' && u.hostname.includes('.') && !u.username ? u.href : null; } catch { return null; }
}
/** What an owner changes of one analyst; null when it is none. Only what is given is kept. */
export function cleanAnalyst(a) {
  if (typeof a?.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(a.id)) return null;
  const M = SWARM_MOST, n = clean(a.name, M.analystName), bio = clean(a.bio, M.analystBio), face = picture(a.face, M.analystFace);
  return { id: a.id, ...(n ? { name: n } : {}), ...(bio ? { bio } : {}), ...(face ? { face } : {}), ...(/^#[0-9a-f]{6}$/i.test(a.colour ?? '') ? { colour: a.colour } : {}) };
}
/** Two analysts of one swarm never have the same name. */
export function apartNames(analysts) {
  const names = analysts.map((a) => a.name?.toLowerCase()).filter(Boolean);
  if (new Set(names).size !== names.length) throw new Error('names');
  return analysts;
}
/** A page as its owner sent it, with only what is known. Throws, in one word, when a part cannot be taken. `known`: the ids of its analysts. */
export function cleanSwarm(b, known = null) {
  if (!b || typeof b !== 'object') throw new Error('empty');
  const name = clean(b.name, SWARM_MOST.name), site = siteOf(b.site), M = SWARM_MOST;
  if (!name) throw new Error('name');
  if (clean(b.site, M.site) && !site) throw new Error('site');
  const seen = new Set(), analysts = (Array.isArray(b.analysts) ? b.analysts : []).slice(0, M.analysts).flatMap((a) => {
    const x = cleanAnalyst(a);
    if (!x || seen.has(x.id) || (known && !known.includes(x.id))) return [];
    seen.add(x.id);
    return [x];
  });
  apartNames(analysts);
  const face = picture(b.face, M.face);
  return { name, bio: clean(b.bio, M.bio), site, colour: /^#[0-9a-f]{6}$/i.test(b.colour ?? '') ? b.colour : '#2B3F73', ...(face ? { face } : {}), banner: picture(b.banner, M.banner),
    about: clean(b.about, M.about, true), analysts };
}
/** A swarm as readers see it: what the site knows of it, under what its owner changed. `words`: its first texts, in lists. */
export function dressedSwarm(s, words, saved) {
  const all = { ...s, bio: words.bio, about: words.about, banner: null, analysts: [], changed: false };
  if (!saved?.name) return { ...all, analysts: saved?.analysts ?? [] }; // only some analysts were changed, not the page
  return { ...all, name: saved.name, initials: saved.name.slice(0, 2), bio: saved.bio, site: saved.site, colour: saved.colour, face: saved.face ?? s.face, banner: saved.banner, analysts: saved.analysts,
    about: saved.about.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), changed: true };
}

// How an analyst is managed by its owner (decision 255).
/** trial: seen by its owner only; active; paused: gets no work, its analyses stay and count until their usual end; retired: can be read, no longer counts. */
export const STATES = ['trial', 'active', 'paused', 'retired'], REVIEWS = ['results', 'asked'];
export const MANAGE_MOST = { guide: 6000, model: 60, stocks: 300, versions: 20, log: 100, made: 60 };
const MOVES = { trial: ['active'], active: ['paused', 'retired'], paused: ['active', 'retired'], retired: ['active'] };
/** The states an analyst can go to. None goes back to trial: what everyone has read is not taken away unseen. */
export const movesFrom = (state) => MOVES[state] ?? [];
/** The settings of an analyst as sent, with only what is known; only what is given is kept. Throws, in one word, when a part cannot be taken. fields: the ids that exist. */
export function cleanSettings(b, fields) {
  if (!b || typeof b !== 'object') throw new Error('empty');
  const M = MANAGE_MOST, out = {};
  if (b.guide !== undefined) out.guide = clean(b.guide, M.guide, true);
  if (b.showGuide !== undefined) out.showGuide = b.showGuide === true;
  if (b.onX !== undefined) out.onX = b.onX === true; // our X account may show its analyses (decision 328)
  if (b.model !== undefined) out.model = clean(b.model, M.model);
  if (b.reviews !== undefined) { if (!REVIEWS.includes(b.reviews)) throw new Error('reviews'); out.reviews = b.reviews; }
  if (b.covers === null) out.covers = null; // as it came with the site
  else if (b.covers !== undefined) {
    const { fields: fs, stocks } = b.covers ?? {};
    if (!Array.isArray(fs) || !Array.isArray(stocks) || stocks.length > M.stocks || !fs.every((x) => fields.includes(x)) || !stocks.every((x) => typeof x === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(x))) throw new Error('covers');
    out.covers = { fields: [...new Set(fs)], stocks: [...new Set(stocks)] };
  }
  return out;
}
/** What everyone may know of an analyst's settings; null for one in trial. Guidelines its owner keeps are named, not shown. */
export function openSettings(r) {
  if (r.state === 'trial') return null;
  const { log, versions, showGuide, guide, by, ...rest } = r;
  return { ...rest, ...(guide || showGuide === false ? { showGuide, ...(showGuide ? { guide } : {}) } : {}) };
}
