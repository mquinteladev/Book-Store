/** The API's JSON shapes for books, exactly as they travel. Only the mapper uses them. */

export interface BookDto {
  id: string;
  title: string;
  author: string;
  isbn: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  openLibraryKey: string;
  description: string | null;
  genre: string;
  price: number;
  stock: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface PagedBooksDto {
  items: BookDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface GenreCountDto {
  genre: string;
  count: number;
}

/** PUT /api/books/{id}. Every key is required by the API, `description` included (null when empty). */
export interface UpdateBookRequestDto {
  genre: string;
  price: number;
  stock: number;
  description: string | null;
}

/** POST /api/books. */
export interface AddBookRequestDto extends UpdateBookRequestDto {
  openLibraryKey: string;
  title: string;
  author: string;
  isbn: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
}
