// The stub's answer for an ordinary search term. A module of its own, so tests can import it: they build the exact
// books a term returns (`api.addFromStub`) without calling the stub. No `import.meta` (Playwright loads it as CommonJS).
import { createHash } from 'node:crypto';

/**
 * One search result, with Open Library's snake_case field names. Every field may be missing, as in the real service.
 * @typedef {{ key: string, title: string, author_name?: string[], first_publish_year?: number,
 *   isbn?: string[], cover_i?: number }} OpenLibraryDoc
 */

/** @param {string} seed @param {number} digits */
function digitsFrom(seed, digits) {
  const hash = createHash('sha256').update(seed).digest();
  let text = '';
  for (const byte of hash) {
    text += String(byte % 10);
    if (text.length === digits) break;
  }
  return text;
}

/** A shape-valid ISBN-13 with a correct check digit, unique per seed. @param {string} seed */
function isbn13(seed) {
  const body = '979' + digitsFrom(`isbn:${seed}`, 9);
  const sum = [...body].reduce(
    (total, digit, i) => total + Number(digit) * (i % 2 === 0 ? 1 : 3),
    0,
  );
  return body + String((10 - (sum % 10)) % 10);
}

/** `/works/OL<digits>W`, unique per seed and far from the seeded books' keys. @param {string} seed */
function workKey(seed) {
  return `/works/OL9${digitsFrom(`key:${seed}`, 9)}W`;
}

/**
 * Deterministic per term: three complete books whose titles start with "AAA <term>" (so they sort first in the grid),
 * and one with no author, ISBN or cover (so the API's normalization shows).
 * @param {string} term
 * @returns {{ numFound: number, num_found: number, docs: OpenLibraryDoc[] }}
 */
export function searchResponse(term) {
  /** @type {OpenLibraryDoc[]} */
  const docs = [1, 2, 3].map((n) => ({
    key: workKey(`${term}#${n}`),
    title: `AAA ${term} Volume ${n}`,
    author_name: [`Author ${n} of ${term}`],
    first_publish_year: 1990 + n,
    isbn: [isbn13(`${term}#${n}`)],
    cover_i: Number(digitsFrom(`cover:${term}#${n}`, 7)) + 1,
  }));
  docs.push({ key: workKey(`${term}#bare`), title: `AAA ${term} Without details` });
  // Both spellings, like the real service; the API reads `num_found`.
  return { numFound: docs.length, num_found: docs.length, docs };
}
