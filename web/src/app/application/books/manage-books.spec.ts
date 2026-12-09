import { TestBed } from '@angular/core/testing';
import { NewBook } from '@domain/books/book';
import { BookRepository } from '@domain/books/book-repository';
import { AppError } from '@domain/common/app-error';
import { someBooks } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { BookListStore } from './book-list.store';
import { GenreCountsStore } from './genre-counts.store';
import { ManageBooks } from './manage-books';

const NETWORK_ERROR: AppError = { kind: 'network', message: "Can't reach the Book Store API." };

const DUNE: NewBook = {
  openLibraryKey: '/works/OL893415W',
  title: 'Dune',
  author: 'Frank Herbert',
  isbn: '9780441172719',
  publishedYear: 1965,
  coverUrl: null,
  genre: 'SciFi',
  price: 19.99,
  stock: 2,
  description: null,
};

function setUp(fake = new FakeBookRepository(someBooks(3))) {
  TestBed.configureTestingModule({ providers: [{ provide: BookRepository, useValue: fake }] });
  const bookList = TestBed.inject(BookListStore);
  TestBed.inject(GenreCountsStore);
  const manage = TestBed.inject(ManageBooks);
  // The stores load once on start.
  TestBed.tick();
  return { manage, bookList, fake };
}

describe('ManageBooks', () => {
  describe('add', () => {
    it('adds the book, then reloads the list and the genre counts once each', async () => {
      const { manage, bookList, fake } = setUp();

      const outcome = await manage.add(DUNE);
      TestBed.tick();

      expect(outcome).toEqual({ status: 'added', book: expect.objectContaining(DUNE) });
      expect(fake.calls('add').map((call) => call.args[0])).toEqual([DUNE]);
      expect(fake.calls('list')).toHaveLength(2);
      expect(fake.calls('genreCounts')).toHaveLength(2);
      expect(bookList.books().map((book) => book.title)).toContain('Dune');
    });

    it('reports a save that worked as added when the reload fails, and never sends it again', async () => {
      const { manage, bookList, fake } = setUp();
      fake.failing.list = NETWORK_ERROR;

      const outcome = await manage.add(DUNE);
      TestBed.tick();

      expect(outcome.status).toBe('added');
      expect(bookList.status()).toBe('error');
      expect(fake.calls('add')).toHaveLength(1);
    });

    it('returns the error and reloads nothing when the add fails', async () => {
      const { manage, fake } = setUp();
      const duplicate: AppError = {
        kind: 'duplicate',
        message: 'This book is already in the store.',
      };
      fake.failing.add = duplicate;

      const outcome = await manage.add(DUNE);
      TestBed.tick();

      expect(outcome).toEqual({ status: 'failed', error: duplicate });
      expect(fake.calls('list')).toHaveLength(1);
      expect(fake.calls('genreCounts')).toHaveLength(1);
    });
  });
});
