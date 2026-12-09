import { Book, NewBook, StoreDetails } from '@domain/books/book';
import { BookQuery } from '@domain/books/book-query';
import { BookRepository } from '@domain/books/book-repository';
import { GENRES } from '@domain/books/genre';
import { GenreCount } from '@domain/books/genre-count';
import { AppError } from '@domain/common/app-error';
import { Page } from '@domain/common/page';
import { Observable, Subscriber } from 'rxjs';

/** What each port method answers with, and the arguments it was called with. */
interface Answers {
  list: Page<Book>;
  genreCounts: GenreCount[];
  add: Book;
  update: Book;
  remove: void;
}
interface Args {
  list: [query: BookQuery];
  genreCounts: [];
  add: [book: NewBook];
  update: [id: string, details: StoreDetails];
  remove: [id: string];
}
export type BookRepositoryMethod = keyof Answers;

/**
 * One call to the fake, made when the caller subscribes (like an HTTP request). In manual mode it waits until the
 * test calls `respond` or `fail`, in any order across calls.
 */
export class RepositoryCall<M extends BookRepositoryMethod> {
  private state: 'waiting' | 'settled' | 'cancelled' = 'waiting';

  constructor(
    readonly method: M,
    readonly args: Args[M],
    private readonly subscriber: Subscriber<Answers[M]>,
    private readonly answer: () => Answers[M],
  ) {}

  get waiting(): boolean {
    return this.state === 'waiting';
  }

  /** The caller unsubscribed before an answer came (e.g. `switchMap` moved on to a newer call). */
  get cancelled(): boolean {
    return this.state === 'cancelled';
  }

  /**
   * Answers with `value`, or with what the in-memory store gives at this moment (applying a write). A late answer to a
   * cancelled call reaches nobody, like an HTTP response after an unsubscribe.
   */
  respond(value?: Answers[M]): void {
    let result: Answers[M];
    try {
      result = value === undefined ? this.answer() : value;
    } catch (error) {
      this.fail(error as AppError);
      return;
    }
    this.settle();
    this.subscriber.next(result);
    this.subscriber.complete();
  }

  fail(error: AppError): void {
    this.settle();
    this.subscriber.error(error);
  }

  /** Called by the fake when the caller unsubscribes. */
  unsubscribed(): void {
    if (this.state === 'waiting') this.state = 'cancelled';
  }

  private settle(): void {
    if (this.state === 'waiting') this.state = 'settled';
  }
}

/**
 * `BookRepository` over an in-memory list that filters, sorts (case-insensitive, like the API's NOCASE) and pages like
 * the API. Auto mode answers at once. `hold(...)` switches methods to manual mode; `failing` makes them fail at once.
 *
 * ```ts
 * const fake = new FakeBookRepository(someBooks(12));
 * fake.hold('list');
 * fake.pending('list')[1].respond();       // the second waiting list call answers first
 * fake.failing.genreCounts = networkError;
 * ```
 */
export class FakeBookRepository extends BookRepository {
  /** Methods whose calls wait for the test (manual mode). */
  private readonly held = new Set<BookRepositoryMethod>();
  /** Methods that fail at once with this error. Delete the key to recover. */
  readonly failing: Partial<Record<BookRepositoryMethod, AppError>> = {};
  private readonly log: RepositoryCall<BookRepositoryMethod>[] = [];
  private books: Book[];
  private added = 0;

  constructor(books: readonly Book[] = []) {
    super();
    this.books = [...books];
  }

  /** Switches `methods` to manual mode. */
  hold(...methods: BookRepositoryMethod[]): this {
    methods.forEach((method) => this.held.add(method));
    return this;
  }

  /** Every call to `method` so far, in call order. */
  calls<M extends BookRepositoryMethod>(method: M): RepositoryCall<M>[] {
    return this.log.filter((call): call is RepositoryCall<M> => call.method === method);
  }

  /** The calls to `method` still waiting for an answer (manual mode), in call order. */
  pending<M extends BookRepositoryMethod>(method: M): RepositoryCall<M>[] {
    return this.calls(method).filter((call) => call.waiting);
  }

  /** The query of the latest `list` call. */
  lastQuery(): BookQuery | undefined {
    return this.calls('list').at(-1)?.args[0];
  }

  /** The books the fake holds now. */
  all(): Book[] {
    return [...this.books];
  }

  override list(query: BookQuery): Observable<Page<Book>> {
    return this.call('list', [query], () => pageOf(this.books, query));
  }

  override genreCounts(): Observable<GenreCount[]> {
    return this.call('genreCounts', [], () =>
      GENRES.map((genre) => ({
        genre,
        count: this.books.filter((book) => book.genre === genre).length,
      })),
    );
  }

  override add(book: NewBook): Observable<Book> {
    return this.call('add', [book], () => {
      const now = new Date();
      const added: Book = { ...book, id: `added-${++this.added}`, createdAt: now, updatedAt: now };
      this.books = [...this.books, added];
      return added;
    });
  }

  override update(id: string, details: StoreDetails): Observable<Book> {
    return this.call('update', [id, details], () => {
      const updated = { ...this.find(id), ...details };
      this.books = this.books.map((book) => (book.id === id ? updated : book));
      return updated;
    });
  }

  override remove(id: string): Observable<void> {
    return this.call('remove', [id], () => {
      this.find(id);
      this.books = this.books.filter((book) => book.id !== id);
    });
  }

  private find(id: string): Book {
    const book = this.books.find((candidate) => candidate.id === id);
    if (!book) {
      const error: AppError = { kind: 'not-found', message: `Fake: no book with id ${id}.` };
      throw error;
    }
    return book;
  }

  private call<M extends BookRepositoryMethod>(
    method: M,
    args: Args[M],
    answer: () => Answers[M],
  ): Observable<Answers[M]> {
    return new Observable<Answers[M]>((subscriber) => {
      const call = new RepositoryCall(method, args, subscriber, answer);
      this.log.push(call);
      if (!this.held.has(method)) {
        const error = this.failing[method];
        if (error) call.fail(error);
        else call.respond();
      }
      return () => call.unsubscribed();
    });
  }
}

/** Filter, sort and page like the API: strings ignore case, a missing year sorts first, ties keep insertion order. */
function pageOf(books: readonly Book[], query: BookQuery): Page<Book> {
  const direction = query.sortDirection === 'asc' ? 1 : -1;
  const key = (book: Book): string | number => {
    const value = book[query.sortBy];
    if (value === null) return Number.NEGATIVE_INFINITY;
    return typeof value === 'string' ? value.toLowerCase() : value;
  };
  const matching = books
    .filter((book) => query.genre === null || book.genre === query.genre)
    .map((book, index) => ({ book, index }))
    .sort((a, b) => {
      const [left, right] = [key(a.book), key(b.book)];
      if (left === right) return a.index - b.index;
      return (left < right ? -1 : 1) * direction;
    })
    .map(({ book }) => book);
  const start = (query.page - 1) * query.pageSize;
  return {
    items: matching.slice(start, start + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    totalCount: matching.length,
  };
}
