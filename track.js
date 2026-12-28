// How the value of one analysis moved over time, and why (decision 230). Pure: what is known comes in, the lines come out.
// A value moves for three reasons: its analyst changed it, the government rates moved under one that follows them, or its company has new
// figures (shares, cash, debt). The first two have a day; the third is only known as of now.

/** The curve of a day: the last one published on it or before. days: [{ date, rf }], oldest first. */
export const curveOn = (days, date) => days.findLast((d) => d.date <= date) ?? null;

/**
 * versions: [{ id, date, value, price, rfDate, follows }], oldest first; `follows` is the first day from which the value follows the rates, or null.
 * worth(version, rf): its value under a curve, with the company's figures of now. now: the value the page shows for the last version.
 * Gives [{ date, why: 'first' | 'update' | 'rates' | 'figures', id, value, price, change }], oldest first. Of the days the rates moved, only those are
 * kept on which the value stands `step` or more from the line before, and the last one when it differs at all to the eye.
 */
export function trackOf({ versions, days, worth, now = null, today, step = 0.01, eye = 0.001 }) {
  const out = [], push = (x) => { const before = out.at(-1)?.value; out.push({ price: null, ...x, change: before > 0 && x.value > 0 ? x.value / before - 1 : null }); };
  versions.forEach((v, i) => {
    push({ date: v.date, why: i ? 'update' : 'first', id: v.id, value: v.value, price: v.price ?? null });
    const last = i === versions.length - 1, until = last ? '9999' : versions[i + 1].date, from = v.rfDate ?? curveOn(days, v.date)?.date;
    const base = v.follows && from && v.value > 0 ? worth(v, curveOn(days, from)?.rf) : null;
    if (base > 0) {
      const moved = days.filter((d) => d.date > from && d.date >= v.follows && d.date < until);
      moved.forEach((d, k) => {
        const value = (v.value * worth(v, d.rf)) / base, off = Math.abs(value / out.at(-1).value - 1);
        if (value > 0 && off >= (last && k === moved.length - 1 ? eye : step)) push({ date: d.date > v.date ? d.date : v.date, why: 'rates', id: v.id, value });
      });
    }
    if (last && now > 0 && v.value > 0 && Math.abs(now / out.at(-1).value - 1) >= eye) push({ date: today, why: 'figures', id: v.id, value: now });
  });
  return out;
}
