import { HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import addBookRequest from '@contracts/add-book-request.json';
import bookJson from '@contracts/book.json';
import genreCountsJson from '@contracts/genre-counts.json';
import pagedBooksJson from '@contracts/paged-books.json';
import problem409 from '@contracts/problem-409.json';
import { Book, NewBook } from '@domain/books/book';
import { DEFAULT_BOOK_QUERY } from '@domain/books/book-query';
import { BookRepository } from '@domain/books/book-repository';
import { GENRES } from '@domain/books/genre';
import { AppError } from '@domain/common/app-error';
import { firstValueFrom, Observable } from 'rxjs';
import { provideInfrastructure } from '../provide-infrastructure';

const API = 'http://api.test';

describe('HttpBookRepository', () => {
  let repository: BookRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideInfrastructure(API), provideHttpClientTesting()],
    });
    repository = TestBed.inject(BookRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  /** Subscribes, answers the one request with `body`, and returns what the call produced. */
  async function respond<T>(call: Observable<T>, body: object): Promise<T> {
    const result = firstValueFrom(call);
    http.expectOne(() => true).flush(body);
    return result;
  }

  async function failureOf(call: Observable<unknown>, answer: () => void): Promise<unknown> {
    const result = firstValueFrom(call).then(
      () => 'no error',
      (error: unknown) => error,
    );
    answer();
    return result;
  }

  describe('list', () => {
    it('sends the paging and sorting, and leaves genre out for "All genres"', () => {
      repository
        .list({ ...DEFAULT_BOOK_QUERY, page: 2, sortBy: 'price', sortDirection: 'desc' })
        .subscribe();

      const request = http.expectOne((r) => r.url === `${API}/api/books`);
      expect(request.request.method).toBe('GET');
      expect(request.request.urlWithParams).toBe(
        `${API}/api/books?page=2&pageSize=10&sortBy=price&sortDirection=desc`,
      );
      expect(request.request.params.has('genre')).toBe(false);
      request.flush(pagedBooksJson);
    });

    it('sends the genre when one is selected', () => {
      repository.list({ ...DEFAULT_BOOK_QUERY, genre: 'SciFi' }).subscribe();

      const request = http.expectOne((r) => r.url === `${API}/api/books`);
      expect(request.request.params.get('genre')).toBe('SciFi');
      request.flush(pagedBooksJson);
    });

    it('reads the API page (contract fixture) into a Page<Book>, with UTC dates', async () => {
      const page = await respond(repository.list(DEFAULT_BOOK_QUERY), pagedBooksJson);

      expect(page).toEqual({
        items: [
          {
            id: '<guid>',
            title: "Charlotte's Web",
            author: 'E. B. White',
            isbn: '9780606045551',
            publishedYear: 1952,
            coverUrl: 'https://covers.openlibrary.org/b/id/8461797-M.jpg',
            openLibraryKey: '/works/OL483391W',
            description: null,
            genre: 'Children',
            price: 8.99,
            stock: 15,
            createdAt: new Date('2026-12-09T10:00:00Z'),
            updatedAt: new Date('2026-12-09T10:00:00Z'),
          },
          expect.objectContaining({ title: 'Dune', genre: 'SciFi' }),
          expect.objectContaining({ title: 'Sapiens', genre: 'NonFiction' }),
        ],
        page: 1,
        pageSize: 3,
        totalCount: 8,
      });
      expect(page.items[0].createdAt.toISOString()).toBe('2026-12-09T10:00:00.000Z');
    });

    it('fails with an unexpected error when the API sends a genre the app does not know', async () => {
      const dto = { ...pagedBooksJson, items: [{ ...pagedBooksJson.items[0], genre: 'Poetry' }] };

      const error = await failureOf(repository.list(DEFAULT_BOOK_QUERY), () =>
        http.expectOne(() => true).flush(dto),
      );

      expect(error).toMatchObject({ kind: 'unexpected', correlationId: null });
    });
  });

  it('reads the book the API returns from add and update (contract fixture)', async () => {
    const book = await respond(
      repository.update('<guid>', { genre: 'SciFi', price: 15.99, stock: 4, description: null }),
      bookJson,
    );

    expect(book).toEqual<Book>({
      id: '<guid>',
      title: 'Foundation',
      author: 'Isaac Asimov',
      isbn: '0007270429',
      publishedYear: 1951,
      coverUrl: 'https://covers.openlibrary.org/b/id/14612610-M.jpg',
      openLibraryKey: '/works/OL46125W',
      description: null,
      genre: 'SciFi',
      price: 15.99,
      stock: 4,
      createdAt: new Date('2026-12-09T10:00:00Z'),
      updatedAt: new Date('2026-12-09T10:00:00Z'),
    });
  });

  it('reads the genre counts (contract fixture): all 8, in the API order, counts as numbers', async () => {
    const counts = await respond(repository.genreCounts(), genreCountsJson);

    expect(counts.map((c) => c.genre)).toEqual([...GENRES]);
    expect(counts.every((c) => typeof c.count === 'number')).toBe(true);
    expect(counts[0]).toEqual({ genre: 'Fiction', count: 1 });
  });

  it('calls GET /api/books/genres for the counts', () => {
    repository.genreCounts().subscribe();
    http.expectOne({ method: 'GET', url: `${API}/api/books/genres` }).flush(genreCountsJson);
  });

  describe('add', () => {
    it('posts exactly the body the API proves it accepts (contract fixture)', () => {
      // Built the way the add dialog does: a catalog result spread into the new book, with its extra flag.
      const catalogPick = { ...addBookRequest, alreadyInStore: false };
      const newBook: NewBook = catalogPick as NewBook;

      repository.add(newBook).subscribe();

      const request = http.expectOne({ method: 'POST', url: `${API}/api/books` });
      expect(request.request.body).toEqual(addBookRequest);
      request.flush(bookJson, { status: 201, statusText: 'Created' });
    });

    it('fails with a duplicate error, not an HttpErrorResponse, on a 409', async () => {
      const error = await failureOf(repository.add(addBookRequest as NewBook), () =>
        http.expectOne(() => true).flush(problem409, { status: 409, statusText: 'Conflict' }),
      );

      expect(error).not.toBeInstanceOf(HttpErrorResponse);
      expect(error).toEqual<AppError>({
        kind: 'duplicate',
        message: 'This book is already in the store.',
      });
    });
  });

  describe('update', () => {
    it('puts only the four store details, even when given a whole book', () => {
      const wholeBook = { ...bookJson, description: 'A classic.' };

      repository.update('book-1', wholeBook as unknown as Book).subscribe();

      const request = http.expectOne({ method: 'PUT', url: `${API}/api/books/book-1` });
      expect(request.request.body).toEqual({
        genre: 'SciFi',
        price: 15.99,
        stock: 4,
        description: 'A classic.',
      });
      request.flush(bookJson);
    });

    it.each(['', '   ', null])(
      'sends an empty description (%j) as null, never leaves it out',
      (description) => {
        repository
          .update('book-1', { genre: 'Fiction', price: 1, stock: 0, description })
          .subscribe();

        const body = http.expectOne(() => true).request.body as Record<string, unknown>;
        expect(Object.keys(body).sort()).toEqual(['description', 'genre', 'price', 'stock']);
        expect(body['description']).toBeNull();
      },
    );
  });

  it('deletes /api/books/{id} and completes on 204', async () => {
    const done = firstValueFrom(repository.remove('book-1'));

    http
      .expectOne({ method: 'DELETE', url: `${API}/api/books/book-1` })
      .flush(null, { status: 204, statusText: 'No Content' });

    await expect(done).resolves.toBeUndefined();
  });

  it('reports a call with no answer after 15 s as a network error and cancels it', async () => {
    vi.useFakeTimers();
    let error: unknown;
    repository.genreCounts().subscribe({ error: (e: unknown) => (error = e) });
    const request = http.expectOne(() => true);

    await vi.advanceTimersByTimeAsync(14_999);
    expect(error).toBeUndefined();

    await vi.advanceTimersByTimeAsync(1);
    expect(error).toEqual<AppError>({
      kind: 'network',
      message: `Can't reach the Book Store API at ${API}. Check that it's running, then try again.`,
    });
    expect(request.cancelled).toBe(true);
  });
});
