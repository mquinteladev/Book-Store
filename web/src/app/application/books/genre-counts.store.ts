import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { LoadStatus } from '@application/common/load-status';
import { BookRepository } from '@domain/books/book-repository';
import { Genre } from '@domain/books/genre';
import { GenreCount } from '@domain/books/genre-count';
import { catchError, map, Observable, of, switchMap, tap } from 'rxjs';

/**
 * How many books each genre has, for the header filter. Counts are extra information: while they load or when they
 * fail, the filter still works without them.
 */
@Injectable({ providedIn: 'root' })
export class GenreCountsStore {
  private readonly repository = inject(BookRepository);

  private readonly refreshes = signal(0);
  private readonly _counts = signal<ReadonlyMap<Genre, number>>(new Map());
  private readonly _status = signal<LoadStatus>('loading');

  /** Books per genre; empty until the counts arrive. */
  readonly counts = this._counts.asReadonly();
  readonly status = this._status.asReadonly();

  constructor() {
    toObservable(this.refreshes)
      .pipe(
        tap(() => this._status.set('loading')),
        switchMap(() => this.load()),
        takeUntilDestroyed(),
      )
      .subscribe((counts) => {
        this._counts.set(counts ?? new Map());
        this._status.set(counts ? 'loaded' : 'error');
      });
  }

  /** Loads the counts again (after the store's books change). */
  refresh(): void {
    this.refreshes.update((count) => count + 1);
  }

  /** The counts, or `null` when they could not be loaded. */
  private load(): Observable<ReadonlyMap<Genre, number> | null> {
    return this.repository.genreCounts().pipe(
      map((counts: GenreCount[]) => new Map(counts.map(({ genre, count }) => [genre, count]))),
      catchError(() => of(null)),
    );
  }
}
