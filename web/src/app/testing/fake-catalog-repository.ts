import { AppError } from '@domain/common/app-error';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { CatalogSearchResult } from '@domain/catalog/catalog-result';
import { Observable, of, Subject, throwError } from 'rxjs';

/** One search the test answers by hand (manual mode), in any order. */
export class PendingSearch {
  private readonly answer = new Subject<CatalogSearchResult>();
  private unsubscribed = false;
  private settled = false;

  /** Hot, so a late answer after the caller let go goes nowhere, as with a real cancelled request. */
  readonly result$ = new Observable<CatalogSearchResult>((subscriber) => {
    const subscription = this.answer.subscribe(subscriber);
    return () => {
      subscription.unsubscribe();
      this.unsubscribed = true;
    };
  });

  constructor(readonly term: string) {}

  /** The caller unsubscribed before an answer came: the request was cancelled. */
  get cancelled(): boolean {
    return this.unsubscribed && !this.settled;
  }

  respond(result: CatalogSearchResult): void {
    this.settled = true;
    this.answer.next(result);
    this.answer.complete();
  }

  fail(error: AppError): void {
    this.settled = true;
    this.answer.error(error);
  }
}

/**
 * In-memory `CatalogRepository`. By default every search answers at once with the results set by `withResults`
 * (or fails with the error set by `failWith`). `manual()` switches to one `PendingSearch` per call instead.
 */
export class FakeCatalogRepository extends CatalogRepository {
  /** Every term searched for, in order. */
  readonly terms: string[] = [];
  /** Manual mode only: one entry per call, in order. */
  readonly pending: PendingSearch[] = [];

  private isManual = false;
  private answer: CatalogSearchResult = { items: [], totalFound: 0 };
  private failure: AppError | null = null;

  manual(): this {
    this.isManual = true;
    return this;
  }

  withResults(result: CatalogSearchResult): this {
    this.answer = result;
    this.failure = null;
    return this;
  }

  failWith(error: AppError): this {
    this.failure = error;
    return this;
  }

  override search(term: string): Observable<CatalogSearchResult> {
    this.terms.push(term);
    if (this.isManual) {
      const pending = new PendingSearch(term);
      this.pending.push(pending);
      return pending.result$;
    }
    const failure = this.failure;
    return failure ? throwError(() => failure) : of(this.answer);
  }
}
