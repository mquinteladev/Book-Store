import { Book, NewBook, StoreDetails } from '@domain/books/book';
import { Genre, parseGenre } from '@domain/books/genre';
import { GenreCount } from '@domain/books/genre-count';
import { Page } from '@domain/common/page';
import {
  AddBookRequestDto,
  BookDto,
  GenreCountDto,
  PagedBooksDto,
  UpdateBookRequestDto,
} from './book.dto';

export function toBook(dto: BookDto): Book {
  return {
    id: dto.id,
    title: dto.title,
    author: dto.author,
    isbn: dto.isbn,
    publishedYear: dto.publishedYear,
    coverUrl: dto.coverUrl,
    openLibraryKey: dto.openLibraryKey,
    description: dto.description,
    genre: toGenre(dto.genre),
    price: dto.price,
    stock: dto.stock,
    createdAt: new Date(dto.createdAtUtc),
    updatedAt: new Date(dto.updatedAtUtc),
  };
}

export function toBookPage(dto: PagedBooksDto): Page<Book> {
  return {
    items: dto.items.map(toBook),
    page: dto.page,
    pageSize: dto.pageSize,
    totalCount: dto.totalCount,
  };
}

export function toGenreCounts(dtos: GenreCountDto[]): GenreCount[] {
  return dtos.map((dto) => ({ genre: toGenre(dto.genre), count: dto.count }));
}

/** Picks the keys one by one, so extra fields on the object passed in (a whole `Book`) never reach the API. */
export function toUpdateBookRequest(details: StoreDetails): UpdateBookRequestDto {
  return {
    genre: details.genre,
    price: details.price,
    stock: details.stock,
    description: toDescription(details.description),
  };
}

export function toAddBookRequest(book: NewBook): AddBookRequestDto {
  return {
    openLibraryKey: book.openLibraryKey,
    title: book.title,
    author: book.author,
    isbn: book.isbn,
    publishedYear: book.publishedYear,
    coverUrl: book.coverUrl,
    ...toUpdateBookRequest(book),
  };
}

/** An unknown genre fails the call (it becomes an `unexpected` error) instead of reaching the grid as `undefined`. */
function toGenre(value: string): Genre {
  const genre = parseGenre(value);
  if (genre === null) {
    throw new Error(`The API sent an unknown genre: '${value}'.`);
  }
  return genre;
}

/** The API needs the key: an empty description is sent as `null`, never left out. */
function toDescription(description: string | null): string | null {
  return description === null || description.trim() === '' ? null : description;
}
