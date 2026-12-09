import { Genre } from './genre';

/** The columns the API can sort by (its whitelist). */
export type SortField = 'title' | 'author' | 'publishedYear' | 'price' | 'stock' | 'genre';

export type SortDirection = 'asc' | 'desc';

/** One page of the store's books: which genre (or all), which page, and in which order. */
export interface BookQuery {
  genre: Genre | null;
  page: number;
  pageSize: number;
  sortBy: SortField;
  sortDirection: SortDirection;
}

export const DEFAULT_BOOK_QUERY: BookQuery = {
  genre: null,
  page: 1,
  pageSize: 10,
  sortBy: 'title',
  sortDirection: 'asc',
};
