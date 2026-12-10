import { TestBed } from '@angular/core/testing';
import { NewBook, StoreDetails } from '@domain/books/book';
import { BookRepository } from '@domain/books/book-repository';
import { DUPLICATE_ERROR, NETWORK_ERROR, NOT_FOUND_ERROR } from '@testing/app-errors';
import { aBook, someBooks } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { BookListStore } from './book-list.store';
import { GenreCountsStore } from './genre-counts.store';
import { ManageBooks } from './manage-books';

const NEW_DETAILS: StoreDetails = {
  genre: 'History',
  price: 12.5,
  stock: 7,
  description: 'Updated.',
};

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
      fake.failing.add = DUPLICATE_ERROR;

      const outcome = await manage.add(DUNE);
      TestBed.tick();

      expect(outcome).toEqual({ status: 'failed', error: DUPLICATE_ERROR });
      expect(fake.calls('list')).toHaveLength(1);
      expect(fake.calls('genreCounts')).toHaveLength(1);
    });
  });

  describe('update', () => {
    it('sends the store details only, then reloads the list and the genre counts once each', async () => {
      const book = aBook().withGenre('SciFi').build();
      const { manage, fake } = setUp(new FakeBookRepository([book]));

      const outcome = await manage.update(book, NEW_DETAILS);
      TestBed.tick();

      expect(outcome).toEqual({ status: 'saved', book: expect.objectContaining(NEW_DETAILS) });
      expect(fake.calls('update').map((call) => call.args)).toEqual([[book.id, NEW_DETAILS]]);
      expect(fake.calls('list')).toHaveLength(2);
      expect(fake.calls('genreCounts')).toHaveLength(2);
    });

    it('reloads only the list when the edit keeps the genre, since no count can change', async () => {
      const book = aBook().withGenre('History').build();
      const { manage, fake } = setUp(new FakeBookRepository([book]));

      await manage.update(book, NEW_DETAILS);
      TestBed.tick();

      expect(fake.calls('list')).toHaveLength(2);
      expect(fake.calls('genreCounts')).toHaveLength(1);
    });

    it('takes a book moved to another genre out of the filtered list', async () => {
      const book = aBook().withGenre('SciFi').build();
      const { manage, bookList } = setUp(
        new FakeBookRepository([book, aBook().withGenre('SciFi').build()]),
      );
      bookList.selectGenre('SciFi');
      TestBed.tick();
      expect(bookList.books().map(({ id }) => id)).toContain(book.id);

      await manage.update(book, NEW_DETAILS);
      TestBed.tick();

      expect(bookList.books().map(({ id }) => id)).not.toContain(book.id);
      expect(bookList.totalCount()).toBe(1);
    });

    it('reports a book deleted meanwhile as gone, not as a failure, and reloads the lists', async () => {
      const { manage, fake } = setUp();

      const outcome = await manage.update(aBook().withGenre('History').build(), NEW_DETAILS);
      TestBed.tick();

      expect(outcome).toEqual({ status: 'gone' });
      expect(fake.calls('list')).toHaveLength(2);
      expect(fake.calls('genreCounts')).toHaveLength(2);
    });

    it('returns any other error and reloads nothing', async () => {
      const { manage, fake } = setUp();
      fake.failing.update = NETWORK_ERROR;

      const outcome = await manage.update(aBook().build(), NEW_DETAILS);
      TestBed.tick();

      expect(outcome).toEqual({ status: 'failed', error: NETWORK_ERROR });
      expect(fake.calls('list')).toHaveLength(1);
    });
  });

  describe('remove', () => {
    it('deletes the book, then reloads the list and the genre counts once each', async () => {
      const [book, ...others] = someBooks(3);
      const { manage, bookList, fake } = setUp(new FakeBookRepository([book, ...others]));

      const outcome = await manage.remove(book.id);
      TestBed.tick();

      expect(outcome).toEqual({ status: 'removed' });
      expect(fake.calls('remove').map((call) => call.args)).toEqual([[book.id]]);
      expect(fake.calls('genreCounts')).toHaveLength(2);
      expect(bookList.books().map(({ id }) => id)).toEqual(others.map(({ id }) => id));
    });

    it('loads page 2 after the only book on page 3 is deleted', async () => {
      const books = someBooks(21);
      const { manage, bookList } = setUp(new FakeBookRepository(books));
      bookList.changePage(3);
      TestBed.tick();
      expect(bookList.books()).toHaveLength(1);

      await manage.remove(books[20].id);
      TestBed.tick();
      TestBed.tick();

      expect(bookList.query().page).toBe(2);
      expect(bookList.books()).toHaveLength(10);
      expect(bookList.totalCount()).toBe(20);
    });

    it('reports a book deleted meanwhile as gone, not as a failure, and reloads the lists', async () => {
      const { manage, fake } = setUp();
      fake.failing.remove = NOT_FOUND_ERROR;

      const outcome = await manage.remove('deleted-id');
      TestBed.tick();

      expect(outcome).toEqual({ status: 'gone' });
      expect(fake.calls('list')).toHaveLength(2);
      expect(fake.calls('genreCounts')).toHaveLength(2);
    });

    it('returns any other error and keeps the book listed', async () => {
      const [book] = someBooks(1);
      const { manage, bookList, fake } = setUp(new FakeBookRepository([book]));
      fake.failing.remove = NETWORK_ERROR;

      const outcome = await manage.remove(book.id);
      TestBed.tick();

      expect(outcome).toEqual({ status: 'failed', error: NETWORK_ERROR });
      expect(fake.calls('list')).toHaveLength(1);
      expect(bookList.books()).toEqual([book]);
    });
  });
});
