import { Book } from '@domain/books/book';
import { Genre } from '@domain/books/genre';

let sequence = 0;

/** Builds a valid `Book`; each test sets only the fields it cares about. Every book gets its own id and title. */
export class BookBuilder {
  private book: Book;

  constructor() {
    const n = ++sequence;
    const created = new Date('2026-01-01T00:00:00Z');
    this.book = {
      id: `book-${n}`,
      title: `Book ${n}`,
      author: `Author ${n}`,
      isbn: null,
      publishedYear: 2000,
      coverUrl: null,
      openLibraryKey: `/works/OL${n}W`,
      description: null,
      genre: 'Fiction',
      price: 10,
      stock: 1,
      createdAt: created,
      updatedAt: created,
    };
  }

  withTitle(title: string): this {
    return this.with({ title });
  }

  withGenre(genre: Genre): this {
    return this.with({ genre });
  }

  withPrice(price: number): this {
    return this.with({ price });
  }

  withStock(stock: number): this {
    return this.with({ stock });
  }

  with(fields: Partial<Book>): this {
    this.book = { ...this.book, ...fields };
    return this;
  }

  build(): Book {
    return { ...this.book };
  }
}

export function aBook(): BookBuilder {
  return new BookBuilder();
}

/** `count` books, each built by `customize` (default: as `aBook()` makes them). */
export function someBooks(
  count: number,
  customize: (builder: BookBuilder, index: number) => BookBuilder = (builder) => builder,
): Book[] {
  return Array.from({ length: count }, (_, index) => customize(aBook(), index).build());
}
