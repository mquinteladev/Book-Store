/** "No books", "1 book", "{n} books": the footer count and the grid's screen-reader announcement. */
export function bookCountText(count: number): string {
  if (count === 0) return 'No books';
  return count === 1 ? '1 book' : `${count} books`;
}
