import { Genre } from '@domain/books/genre';

const counts = new Intl.NumberFormat('en-US');

/** A count with thousands separators: "1,243". */
export function formatCount(count: number): string {
  return counts.format(count);
}

/**
 * "No books", "1 book", "{n} books", or with a genre "1 SciFi book", "{n} SciFi books": the footer count and the
 * grid's screen-reader announcement.
 */
export function bookCountText(count: number, genre: Genre | null): string {
  const books = genre ? `${genre} book` : 'book';
  if (count === 0) return `No ${books}s`;
  return count === 1 ? `1 ${books}` : `${formatCount(count)} ${books}s`;
}

/** The empty state when the selected genre has no books. */
export function emptyGenreText(genre: Genre): string {
  return `No ${genre} books yet.`;
}
