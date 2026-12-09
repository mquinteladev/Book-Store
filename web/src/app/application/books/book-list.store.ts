import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { LoadStatus } from '@application/common/load-status';
import { Book } from '@domain/books/book';
import { BookQuery, DEFAULT_BOOK_QUERY, SortDirection, SortField } from '@domain/books/book-query';
import { BookRepository } from '@domain/books/book-repository';
import { Genre } from '@domain/books/genre';
import { AppError } from '@domain/common/app-error';
import { Page } from '@domain/common/page';
import { catchError, map, Observable, of, switchMap, tap } from 'rxjs';

type LoadResult = { query: BookQuery; page: Page<Book> } | { query: BookQuery; error: AppError };

function sameQuery(a: BookQuery, b: BookQuery): boolean {
  return (
    a.genre === b.genre &&
    a.page === b.page &&
    a.pageSize === b.pageSize &&
    a.sortBy === b.sortBy &&
    a.sortDirection === b.sortDirection
  );
}

/**
 * The "list books" use case and the one owner of the grid's state. Header, Body and Footer are siblings: they
 * read these signals and call the intent methods, never each other. Every query change loads its page; only the
 * latest query's answer is ever shown (`switchMap`), and one failed load doesn't stop later ones.
 */
@Injectable({ providedIn: 'root' })
export class BookListStore {
  private readonly repository = inject(BookRepository);

  private readonly _query = signal<BookQuery>(DEFAULT_BOOK_QUERY, { equal: sameQuery });
  private readonly reloads = signal(0);
  private readonly _books = signal<Book[]>([]);
  private readonly _totalCount = signal(0);
  private readonly _status = signal<LoadStatus>('loading');
  private readonly _error = signal<AppError | null>(null);

  readonly query = this._query.asReadonly();
  readonly genre = computed(() => this._query().genre);
  readonly books = this._books.asReadonly();
  readonly totalCount = this._totalCount.asReadonly();
  readonly status = this._status.asReadonly();
  readonly error = this._error.asReadonly();

  constructor() {
    toObservable(computed(() => ({ query: this._query(), reload: this.reloads() })))
      .pipe(
        tap(() => this._status.set('loading')),
        switchMap(({ query }) => this.load(query)),
        takeUntilDestroyed(),
      )
      .subscribe((result) => this.apply(result));
  }

  /** Shows one genre, or all with `null`. Back to page 1: the filtered list may be shorter. */
  selectGenre(genre: Genre | null): void {
    this._query.update((query) => ({ ...query, genre, page: 1 }));
  }

  changePage(page: number): void {
    this._query.update((query) => ({ ...query, page }));
  }

  /** Back to page 1: the current page may not exist at the new size. */
  changePageSize(pageSize: number): void {
    this._query.update((query) => ({ ...query, pageSize, page: 1 }));
  }

  /** Back to page 1, as the table's paginator does on sort. */
  changeSort(sortBy: SortField, sortDirection: SortDirection): void {
    this._query.update((query) => ({ ...query, sortBy, sortDirection, page: 1 }));
  }

  /** Loads the current query again (Try again, or after a change to the store's books). */
  reload(): void {
    this.reloads.update((count) => count + 1);
  }

  private load(query: BookQuery): Observable<LoadResult> {
    return this.repository.list(query).pipe(
      map((page) => ({ query, page })),
      catchError((error: AppError) => of({ query, error })),
    );
  }

  private apply(result: LoadResult): void {
    if ('error' in result) {
      this._books.set([]);
      this._error.set(result.error);
      this._status.set('error');
      return;
    }

    const { query, page } = result;
    // An empty page while books exist (a delete, an edit, another user): load the last page instead.
    const lastPage = Math.max(1, Math.ceil(page.totalCount / query.pageSize));
    if (page.items.length === 0 && query.page > lastPage) {
      this.changePage(lastPage);
      return;
    }
    this._books.set(page.items);
    this._totalCount.set(page.totalCount);
    this._error.set(null);
    this._status.set('loaded');
  }
}
