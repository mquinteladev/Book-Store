import { Genre } from './genre';

/** How many store books have a genre. The API always returns all genres, including those with 0 books. */
export interface GenreCount {
  genre: Genre;
  count: number;
}
