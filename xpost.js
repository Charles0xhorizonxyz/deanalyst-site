// The post proposed for X once an analysis is published (decision 097). Pure functions, no page.

/** The most a post may count on an ordinary X account. */
export const X_LIMIT = 280;
const LINK = 23; // X counts every address as 23, whatever its length

/** How long X counts a text: an address is 23, an emoji or a character outside the Latin ranges is 2, the rest 1. */
export function postLength(text) {
  let n = 0;
  const words = text.replace(/https?:\/\/\S+/g, () => { n += LINK; return ''; });
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(words)) {
    if (/\p{Extended_Pictographic}/u.test(segment)) { n += 2; continue; }
    for (const ch of segment) {
      const c = ch.codePointAt(0);
      n += c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247) ? 1 : 2;
    }
  }
  return n;
}

/** The lines of a proposed post: `head` and `tail` are kept whole, and the summary between them is cut at a word when it does not fit. */
export function fitPost(head, summary, tail) {
  const join = (mid) => [head, mid, tail].filter(Boolean).join('\n\n');
  const words = summary.trim().split(/\s+/).filter(Boolean);
  if (postLength(join(words.join(' '))) <= X_LIMIT) return join(words.join(' '));
  while (words.length && postLength(join(`${words.join(' ')}…`)) > X_LIMIT) words.pop();
  return join(words.length > 2 ? `${words.join(' ').replace(/[,;:.]$/, '')}…` : '');
}
