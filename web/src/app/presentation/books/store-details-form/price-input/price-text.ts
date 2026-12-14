/** What a price field's text means: nothing yet, a number, or text that isn't a price in US notation. */
export type ParsedPrice =
  { kind: 'empty' } | { kind: 'number'; value: number } | { kind: 'invalid' };

// US notation only: a point before the cents, commas only between groups of three digits. Anything else is refused,
// never guessed: "19,99" could be 19.99 or a mistyped 1,999, so neither is assumed.
const PLAIN = /^(\d+(\.\d*)?|\.\d+)$/;
const GROUPED = /^\d{1,3}(,\d{3})+(\.\d*)?$/;

/**
 * Reads what was typed in the price field. Extra decimals are kept, so the "at most 2 decimal places" rule can report
 * them instead of them being cut off.
 */
export function parsePrice(text: string): ParsedPrice {
  let rest = text.trim();
  if (rest === '') return { kind: 'empty' };

  const negative = rest.startsWith('-');
  if (negative) rest = rest.slice(1).trimStart();
  if (rest.startsWith('$')) rest = rest.slice(1).trimStart();

  if (!PLAIN.test(rest) && !GROUPED.test(rest)) return { kind: 'invalid' };
  const value = Number(rest.replaceAll(',', ''));
  return { kind: 'number', value: negative ? -value : value };
}

// At least 2 decimals, and never fewer than the value has: 0.001 must not be shown as a valid-looking 0.00.
const display = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 20,
});

/** A price as the field shows it, in the notation `parsePrice` reads: 1,500.00, 19.99, 0.001. */
export function formatPrice(value: number): string {
  return display.format(value);
}
