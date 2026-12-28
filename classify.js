// The classification of a stock in four levels (decision 045), from the industry code the SEC gives every listed
// company (the Standard Industrial Classification, a US government list): division, major group, industry group,
// industry. A code of four digits holds all four: 3571 is in division D (20 to 39), major group 35, group 357.
// Pure functions: no DOM, no network.

export const DIVISIONS = [
  { code: 'A', from: 1, to: 9, name: 'Agriculture, forestry and fishing' },
  { code: 'B', from: 10, to: 14, name: 'Mining' },
  { code: 'C', from: 15, to: 17, name: 'Construction' },
  { code: 'D', from: 20, to: 39, name: 'Manufacturing' },
  { code: 'E', from: 40, to: 49, name: 'Transport, communications and utilities' },
  { code: 'F', from: 50, to: 51, name: 'Wholesale trade' },
  { code: 'G', from: 52, to: 59, name: 'Retail trade' },
  { code: 'H', from: 60, to: 67, name: 'Finance, insurance and real estate' },
  { code: 'I', from: 70, to: 89, name: 'Services' },
  { code: 'J', from: 91, to: 99, name: 'Public administration and unclassified' },
];

export const MAJOR_GROUPS = {
  '01': 'Crops', '02': 'Livestock', '07': 'Agricultural services', '08': 'Forestry', '09': 'Fishing, hunting and trapping',
  10: 'Metal mining', 12: 'Coal mining', 13: 'Oil and gas extraction', 14: 'Non-metallic minerals, except fuels',
  15: 'General building contractors', 16: 'Heavy construction', 17: 'Special trade contractors',
  20: 'Food and kindred products', 21: 'Tobacco products', 22: 'Textile mill products', 23: 'Apparel and other textile products',
  24: 'Lumber and wood products', 25: 'Furniture and fixtures', 26: 'Paper and allied products', 27: 'Printing and publishing',
  28: 'Chemicals and allied products', 29: 'Petroleum and coal products', 30: 'Rubber and plastics products', 31: 'Leather and leather products',
  32: 'Stone, clay and glass products', 33: 'Primary metal industries', 34: 'Fabricated metal products', 35: 'Industrial machinery and computer equipment',
  36: 'Electronic and other electric equipment', 37: 'Transportation equipment', 38: 'Instruments and related products', 39: 'Miscellaneous manufacturing',
  40: 'Railroad transportation', 41: 'Local passenger transit', 42: 'Trucking and warehousing', 43: 'Postal service', 44: 'Water transportation',
  45: 'Transportation by air', 46: 'Pipelines, except natural gas', 47: 'Transportation services', 48: 'Communications', 49: 'Electric, gas and sanitary services',
  50: 'Wholesale trade, durable goods', 51: 'Wholesale trade, non-durable goods',
  52: 'Building materials and garden supplies', 53: 'General merchandise stores', 54: 'Food stores', 55: 'Automotive dealers and service stations',
  56: 'Apparel and accessory stores', 57: 'Furniture and home furnishings stores', 58: 'Eating and drinking places', 59: 'Miscellaneous retail',
  60: 'Depository institutions', 61: 'Non-depository credit institutions', 62: 'Security and commodity brokers', 63: 'Insurance carriers',
  64: 'Insurance agents, brokers and service', 65: 'Real estate', 67: 'Holding and other investment offices',
  70: 'Hotels and other lodging places', 72: 'Personal services', 73: 'Business services', 75: 'Auto repair, services and parking',
  76: 'Miscellaneous repair services', 78: 'Motion pictures', 79: 'Amusement and recreation services', 80: 'Health services', 81: 'Legal services',
  82: 'Educational services', 83: 'Social services', 84: 'Museums and gardens', 86: 'Membership organisations', 87: 'Engineering and management services',
  88: 'Private households', 89: 'Services, not elsewhere classified',
  91: 'Public administration', 92: 'Public administration', 93: 'Public administration', 94: 'Public administration', 95: 'Public administration',
  96: 'Public administration', 97: 'Public administration', 99: 'Unclassified',
};

/** "3571", 3571 or "571" as four digits, or null when it is not a code. */
export const fourDigits = (code) => { const s = String(code ?? '').trim(); return /^\d{3,4}$/.test(s) ? s.padStart(4, '0') : null; };

/**
 * The four levels of a code, widest first. `names` holds the SEC's names by four-digit code ({ "3571": "Electronic
 * computers" }); `own` is the name that came with the company itself. A level whose name is not known keeps its code.
 */
export function classify(code, names = {}, own = null) {
  const c = fourDigits(code);
  if (!c) return null;
  const two = c.slice(0, 2), three = c.slice(0, 3), n = Number(two);
  const d = DIVISIONS.find((x) => n >= x.from && n <= x.to);
  if (!d) return null;
  return [
    { level: 'division', code: d.code, name: d.name },
    { level: 'majorGroup', code: two, name: MAJOR_GROUPS[two] ?? MAJOR_GROUPS[n] ?? null },
    { level: 'group', code: three, name: names[`${three}0`] ?? null },
    { level: 'industry', code: c, name: own ?? names[c] ?? null },
  ];
}

/** True when two codes share the given level ('division', 'majorGroup', 'group' or 'industry'). */
export function sameAt(level, a, b) {
  const x = classify(a), y = classify(b);
  if (!x || !y) return false;
  const i = ['division', 'majorGroup', 'group', 'industry'].indexOf(level);
  return i >= 0 && x[i].code === y[i].code;
}

/**
 * What a stock is compared with: its narrowest level that holds at least `min` companies in the table of industry
 * averages (decision 046), with that level's code, name and averages. Null when no level holds enough.
 */
export function benchmark(code, levels = {}, min = 5, names = {}) {
  const own = classify(code, names);
  if (!own) return null;
  for (const l of [...own].reverse()) {
    const e = levels[`${l.level}:${l.code}`];
    if (e && e.n >= min) return { ...l, ...e };
  }
  return null;
}
/**
 * What a company is compared with (decision 203): the group chosen for it where its official industry does not fit, else its official industry.
 * Returns { bench, peers, past }: the averages, the largest companies, and the industry code whose past fits it. fits: mockup/data/peers.json, or null; id: ours.
 */
export function comparedWith({ id, code, levels = {}, names = {}, fits = null }) {
  const f = fits?.companies?.[id];
  if (f) return { bench: { ...f, level: 'chosen' }, peers: f.peers, past: f.code ?? code };
  return { bench: benchmark(code, levels, 5, names), peers: levels[`industry:${classify(code, names)?.[3]?.code}`]?.peers ?? [], past: code };
}
/** The net margin only one company in four of the industry does better than, itself left out; null with fewer than four others, or when it is a loss. */
export function goodMargin(peers, cik) {
  const xs = (peers ?? []).filter((p) => p.cik !== cik && Number.isFinite(p.margin)).map((p) => p.margin).sort((a, b) => b - a), m = xs[Math.floor(xs.length / 4)];
  return xs.length >= 4 && m > 0 ? m : null;
}
