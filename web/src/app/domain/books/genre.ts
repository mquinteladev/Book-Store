/**
 * The store's fixed genre list, in the API's order (the header filter and the genre counts follow it).
 * Shown on screen exactly as the spec names them, so the UI, the API and the filter all use one spelling.
 */
export const GENRES = [
  'Fiction',
  'SciFi',
  'Fantasy',
  'Mystery',
  'Biography',
  'NonFiction',
  'Children',
  'History',
] as const;

export type Genre = (typeof GENRES)[number];

/** Reads a genre sent by the API. Only the exact wire name is accepted; anything else is `null`. */
export function parseGenre(value: string): Genre | null {
  return (GENRES as readonly string[]).includes(value) ? (value as Genre) : null;
}
