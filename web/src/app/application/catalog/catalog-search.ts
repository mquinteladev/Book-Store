import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BOOK_RULES } from '@domain/books/book-rules';
import { AppError } from '@domain/common/app-error';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { CatalogResult } from '@domain/catalog/catalog-result';
import {
  catchError,
  concat,
  defer,
  EMPTY,
  ignoreElements,
  map,
  merge,
  Observable,
  of,
  Subject,
  switchMap,
  takeWhile,
  timer,
} from 'rxjs';

/** Typing pauses this long before a search starts (Enter starts it at once). */
const SEARCH_DEBOUNCE_MS = 400;
/** A search still running after this long is shown as slow. */
const SLOW_SEARCH_MS = 2_000;

type CatalogSearchStatus = 'idle' | 'searching' | 'slow' | 'results' | 'empty' | 'failed';

type State =
  | { status: 'idle' }
  | { status: 'searching' | 'slow' | 'empty'; term: string }
  | { status: 'results'; term: string; items: CatalogResult[]; totalFound: number }
  | { status: 'failed'; term: string; error: AppError };

interface Search {
  term: string;
  now: boolean;
}

const IDLE: State = { status: 'idle' };

/**
 * The add dialog's Open Library search. Not a root service: the dialog provides it, so closing the dialog
 * destroys the state and cancels any running request.
 */
@Injectable()
export class CatalogSearch {
  private readonly repository = inject(CatalogRepository);
  private readonly searches = new Subject<Search>();
  private readonly state = signal<State>(IDLE);
  private term = '';

  readonly status = computed<CatalogSearchStatus>(() => this.state().status);
  /** The trimmed term the shown state is for; empty when idle. */
  readonly searchedTerm = computed(() => {
    const state = this.state();
    return state.status === 'idle' ? '' : state.term;
  });
  readonly items = computed(() => {
    const state = this.state();
    return state.status === 'results' ? state.items : [];
  });
  /** How many matches Open Library has in total; more than `items` when the search should be refined. */
  readonly totalFound = computed(() => {
    const state = this.state();
    return state.status === 'results' ? state.totalFound : 0;
  });
  readonly error = computed(() => {
    const state = this.state();
    return state.status === 'failed' ? state.error : null;
  });

  constructor() {
    // switchMap: every new input drops the pending timer and the running request at once.
    this.searches
      .pipe(
        switchMap((search) => this.run(search)),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));
  }

  /** The input changed: search after a typing pause, or go back to idle for a term too short to search. */
  setTerm(term: string): void {
    this.term = term.trim();
    this.searches.next({ term: this.term, now: false });
  }

  /** Enter: search the current term at once, without waiting for the pause. */
  searchNow(): void {
    this.searches.next({ term: this.term, now: true });
  }

  /** Try again: the same term, at once. */
  retry(): void {
    this.searchNow();
  }

  private run({ term, now }: Search): Observable<State> {
    if (term.length < BOOK_RULES.minSearchLength) {
      return of(IDLE);
    }
    const answer = defer(() => this.repository.search(term)).pipe(
      map((result): State =>
        result.items.length > 0
          ? { status: 'results', term, items: result.items, totalFound: result.totalFound }
          : { status: 'empty', term },
      ),
      catchError((error: AppError) => of<State>({ status: 'failed', term, error })),
    );
    const slow = timer(SLOW_SEARCH_MS).pipe(map((): State => ({ status: 'slow', term })));
    // The answer ends the search; the slow notice only shows if the answer is still out.
    const request = merge(slow, answer).pipe(takeWhile((state) => state.status === 'slow', true));
    const pause = now ? EMPTY : timer(SEARCH_DEBOUNCE_MS).pipe(ignoreElements());

    return concat(of<State>({ status: 'searching', term }), pause, request);
  }
}
