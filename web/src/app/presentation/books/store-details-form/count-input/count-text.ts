export type ParsedCount =
  { kind: 'empty' } | { kind: 'number'; value: number } | { kind: 'invalid' };

// Whole numbers only: plain digits, or US thousands groups ("1,250"). A point is never read, so "2.5" and "2,5" can't
// turn into 25.
const PLAIN = /^\d+$/;
const GROUPED = /^\d{1,3}(,\d{3})+$/;

/**
 * Reads a count of copies as typed or pasted. Text it can't read for certain is `invalid`, never guessed. A leading
 * minus is read, so "-3" gets the range message rather than the format one.
 */
export function parseCount(text: string): ParsedCount {
  let rest = text.trim();
  if (rest === '') return { kind: 'empty' };

  const negative = rest.startsWith('-');
  if (negative) rest = rest.slice(1).trimStart();
  if (!PLAIN.test(rest) && !GROUPED.test(rest)) return { kind: 'invalid' };

  const value = Number(rest.replaceAll(',', ''));
  // `0 - value` keeps "-0" as 0, not -0.
  return { kind: 'number', value: negative ? 0 - value : value };
}
