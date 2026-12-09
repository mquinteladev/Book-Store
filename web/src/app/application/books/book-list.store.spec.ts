import { TestBed } from '@angular/core/testing';
import { DEFAULT_BOOK_QUERY } from '@domain/books/book-query';
import { BookRepository } from '@domain/books/book-repository';
import { AppError } from '@domain/common/app-error';
import { aBook, someBooks } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { BookListStore } from './book-list.store';

const NETWORK_ERROR: AppError = { kind: 'network', message: "Can't reach the Book Store API." };

function setUp(fake = new FakeBookRepository(someBooks(25))) {
  TestBed.configureTestingModule({ providers: [{ provide: BookRepository, useValue: fake }] });
  const store = TestBed.inject(BookListStore);
  // Runs the store's `toObservable`, which loads the current query.
  TestBed.tick();
  return { store, fake };
}

describe('BookListStore', () => {
  it('loads the first page with the default query', () => {
    const { store, fake } = setUp();

    expect(fake.lastQuery()).toEqual(DEFAULT_BOOK_QUERY);
    expect(store.status()).toBe('loaded');
    expect(store.books()).toHaveLength(10);
    expect(store.totalCount()).toBe(25);
  });

  it('sends the page and the sort the user chose', () => {
    const { store, fake } = setUp();

    store.changePage(2);
    TestBed.tick();
    expect(fake.lastQuery()).toEqual({ ...DEFAULT_BOOK_QUERY, page: 2 });

    store.changeSort('price', 'desc');
    TestBed.tick();
    expect(fake.lastQuery()).toEqual({
      ...DEFAULT_BOOK_QUERY,
      sortBy: 'price',
      sortDirection: 'desc',
    });
  });

  it('goes back to page 1 when the page size changes', () => {
    const { store, fake } = setUp();
    store.changePage(3);
    TestBed.tick();

    store.changePageSize(20);
    TestBed.tick();

    expect(fake.lastQuery()).toMatchObject({ page: 1, pageSize: 20 });
  });

  it('goes back to page 1 when the sort changes, as the paginator does', () => {
    const { store, fake } = setUp();
    store.changePage(3);
    TestBed.tick();

    store.changeSort('price', 'desc');
    TestBed.tick();

    expect(fake.lastQuery()).toMatchObject({ page: 1, sortBy: 'price', sortDirection: 'desc' });
    expect(store.query().page).toBe(1);
  });

  it('loads the last page when a page past the end comes back empty while books exist', () => {
    const { store, fake } = setUp();

    store.changePage(5);
    TestBed.tick();
    TestBed.tick();

    expect(fake.calls('list').map((call) => call.args[0].page)).toEqual([1, 5, 3]);
    expect(store.query().page).toBe(3);
    expect(store.status()).toBe('loaded');
    expect(store.books()).toHaveLength(5);
  });

  it('loads page 1 when the store is emptied while on a later page', () => {
    const fake = new FakeBookRepository(someBooks(15));
    const { store } = setUp(fake);
    store.changePage(2);
    TestBed.tick();

    fake.hold('list');
    store.reload();
    TestBed.tick();
    fake.pending('list')[0].respond({ items: [], page: 2, pageSize: 10, totalCount: 0 });
    TestBed.tick();

    expect(fake.lastQuery()).toMatchObject({ page: 1 });
  });

  it('shows only the latest query when an older answer arrives last', () => {
    const fake = new FakeBookRepository(someBooks(25)).hold('list');
    const { store } = setUp(fake);
    store.changePage(2);
    TestBed.tick();

    const [first, second] = fake.calls('list');
    second.respond();
    first.respond();

    expect(store.query().page).toBe(2);
    expect(store.books()).toEqual(fake.all().slice(10, 20));
  });

  it('cancels the older request when a newer query starts', () => {
    const fake = new FakeBookRepository(someBooks(25)).hold('list');
    const { store } = setUp(fake);

    store.changePage(2);
    TestBed.tick();

    expect(fake.calls('list')[0].cancelled).toBe(true);
    expect(store.status()).toBe('loading');
  });

  it('reports an error, recovers on reload, and keeps loading later queries', () => {
    const fake = new FakeBookRepository(someBooks(25));
    fake.failing.list = NETWORK_ERROR;
    const { store } = setUp(fake);

    expect(store.status()).toBe('error');
    expect(store.error()).toEqual(NETWORK_ERROR);
    expect(store.books()).toEqual([]);

    delete fake.failing.list;
    store.reload();
    TestBed.tick();
    expect(store.status()).toBe('loaded');
    expect(store.error()).toBeNull();

    store.changePage(2);
    TestBed.tick();
    expect(store.books()).toEqual(fake.all().slice(10, 20));
  });

  it('keeps the current rows while the next page loads', () => {
    const books = [aBook().withTitle('Dune').build()];
    const fake = new FakeBookRepository(books);
    const { store } = setUp(fake);

    fake.hold('list');
    store.reload();
    TestBed.tick();

    expect(store.status()).toBe('loading');
    expect(store.books()).toEqual(books);
  });

  it('filters by genre from page 1', () => {
    const { store, fake } = setUp();
    store.changePage(3);
    TestBed.tick();

    store.selectGenre('SciFi');
    TestBed.tick();

    expect(fake.lastQuery()).toMatchObject({ genre: 'SciFi', page: 1 });
    expect(store.genre()).toBe('SciFi');
  });

  it('asks for every genre again after "All genres"', () => {
    const { store, fake } = setUp();
    store.selectGenre('SciFi');
    TestBed.tick();

    store.selectGenre(null);
    TestBed.tick();

    expect(fake.lastQuery()?.genre).toBeNull();
    expect(store.genre()).toBeNull();
  });
});
