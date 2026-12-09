import { TestBed } from '@angular/core/testing';
import { BookRepository } from '@domain/books/book-repository';
import { aBook } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { GenreCountsStore } from './genre-counts.store';
import { NETWORK_ERROR } from '@testing/app-errors';

function setUp(fake: FakeBookRepository) {
  TestBed.configureTestingModule({ providers: [{ provide: BookRepository, useValue: fake }] });
  const store = TestBed.inject(GenreCountsStore);
  TestBed.tick();
  return store;
}

describe('GenreCountsStore', () => {
  it('loads the number of books in each genre', () => {
    const store = setUp(
      new FakeBookRepository([
        aBook().withGenre('SciFi').build(),
        aBook().withGenre('SciFi').build(),
        aBook().withGenre('History').build(),
      ]),
    );

    expect(store.status()).toBe('loaded');
    expect(store.counts().get('SciFi')).toBe(2);
    expect(store.counts().get('History')).toBe(1);
    expect(store.counts().get('Mystery')).toBe(0);
  });

  it('has no counts while they load', () => {
    const store = setUp(new FakeBookRepository().hold('genreCounts'));

    expect(store.status()).toBe('loading');
    expect(store.counts().size).toBe(0);
  });

  it('reports a failure without counts, and refresh loads them again', () => {
    const fake = new FakeBookRepository([aBook().withGenre('SciFi').build()]);
    fake.failing.genreCounts = NETWORK_ERROR;
    const store = setUp(fake);

    expect(store.status()).toBe('error');
    expect(store.counts().size).toBe(0);

    delete fake.failing.genreCounts;
    store.refresh();
    TestBed.tick();

    expect(store.status()).toBe('loaded');
    expect(store.counts().get('SciFi')).toBe(1);
  });
});
