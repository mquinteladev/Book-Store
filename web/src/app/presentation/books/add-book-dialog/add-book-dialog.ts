import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ManageBooks } from '@application/books/manage-books';
import { CatalogSearch } from '@application/catalog/catalog-search';
import { Book, NewBook, StoreDetails } from '@domain/books/book';
import { BOOK_RULES } from '@domain/books/book-rules';
import { AppError } from '@domain/common/app-error';
import { CatalogResult } from '@domain/catalog/catalog-result';
import { formatCount } from '@presentation/books/book-count';
import { CoverImage } from '@presentation/common/cover-image/cover-image';
import { ErrorMessage } from '@presentation/common/error-message/error-message';
import { errorText } from '@presentation/common/error-text/error-text';
import {
  BOOK_DIALOG_CLASS,
  StoreDetailsForm,
} from '@presentation/books/store-details-form/store-details-form';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { ListboxModule } from 'primeng/listbox';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';

const SLOW_TEXT = 'Open Library is slow, still trying…';
const SKELETON_ROWS = [0, 1, 2];
/** PrimeNG 21 always marks the listbox multi-select; only one book can be picked here. */
const RESULTS_LIST_PT = { list: { 'aria-multiselectable': 'false' } };

/**
 * Adding a book in two steps: find it in Open Library, then set the store details. The search state is
 * this dialog's own: Body creates the dialog only while it is open, so closing it drops the results and cancels
 * a running search. `closed` sends the added book, or `null` when nothing was added.
 */
@Component({
  selector: 'app-add-book-dialog',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    ListboxModule,
    SkeletonModule,
    TagModule,
    CoverImage,
    ErrorMessage,
    StoreDetailsForm,
  ],
  providers: [CatalogSearch],
  templateUrl: './add-book-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddBookDialog {
  readonly closed = output<Book | null>();

  protected readonly search = inject(CatalogSearch);
  private readonly manage = inject(ManageBooks);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly form = viewChild(StoreDetailsForm);
  private readonly duplicateMessage = viewChild<ElementRef<HTMLElement>>('duplicateMessage');
  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');

  protected readonly dialogClass = BOOK_DIALOG_CLASS;
  protected readonly skeletonRows = SKELETON_ROWS;
  protected readonly minSearchLength = BOOK_RULES.minSearchLength;
  protected readonly maxSearchLength = BOOK_RULES.maxSearchLength;
  protected readonly slowText = SLOW_TEXT;
  protected readonly resultsListPt = RESULTS_LIST_PT;

  protected readonly step = signal<1 | 2>(1);
  protected readonly term = signal('');
  /** The chosen result. Cleared by every change to the term, so a stale result can never be added. */
  protected readonly selected = signal<CatalogResult | null>(null);
  /** The 409 text after a save. Then Back searches again, so the result shows "In store". */
  protected readonly duplicate = signal<string | null>(null);
  protected readonly saving = computed(() => this.form()?.saving() ?? false);
  /**
   * The results with the name each option is read by: everything the option shows, so the spoken name matches the
   * visible text (WCAG 2.5.3).
   */
  protected readonly options = computed(() =>
    this.search.items().map((result) => ({ ...result, label: optionLabel(result) })),
  );

  protected readonly title = computed(() =>
    this.step() === 1
      ? 'Add book · 1 of 2: Find it in Open Library'
      : 'Add book · 2 of 2: Store details',
  );
  protected readonly emptyText = computed(
    () => `No books found for '${this.search.searchedTerm()}'. Try the author's name or an ISBN.`,
  );
  protected readonly failedText = computed(() => {
    const error = this.search.error();
    return error ? errorText(error) : '';
  });
  /** "Showing 10 of 1,243. Refine your search." when Open Library has more than it returned. */
  protected readonly moreText = computed(() => {
    const shown = this.search.items().length;
    const total = this.search.totalFound();
    return total > shown
      ? `Showing ${formatCount(shown)} of ${formatCount(total)}. Refine your search.`
      : null;
  });
  /** What the dialog's live region says. */
  protected readonly announcement = computed(() => {
    if (this.step() === 2) return 'Step 2 of 2: Store details';
    switch (this.search.status()) {
      case 'searching':
        return 'Searching…';
      case 'slow':
        return SLOW_TEXT;
      case 'results': {
        const found = this.search.items().length;
        return found === 1 ? '1 result' : `${formatCount(found)} results`;
      }
      case 'empty':
        return this.emptyText();
      case 'failed':
        return this.failedText();
      case 'idle':
        return '';
    }
  });

  protected onTermInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.term.set(value);
    this.selected.set(null);
    this.search.setTerm(value);
  }

  protected next(): void {
    if (!this.selected()) return;
    this.step.set(2);
    afterNextRender(() => this.form()?.focus(), { injector: this.injector });
  }

  /** Try again goes with the error, so the focus returns to the search box, ready for another term. */
  protected retrySearch(): void {
    this.search.retry();
    this.searchBox()?.nativeElement.focus();
  }

  /** Back to the results with the term and the selection kept; after a 409, the search runs again instead. */
  protected back(): void {
    if (this.saving()) return;
    if (this.duplicate()) {
      this.duplicate.set(null);
      this.selected.set(null);
      this.search.searchNow();
    }
    this.step.set(1);
    afterNextRender(
      () => {
        // The list keeps the focus itself and marks the selected option active (PrimeNG).
        const target =
          this.host.nativeElement.querySelector<HTMLElement>('[role="listbox"]') ??
          this.searchBox()?.nativeElement;
        target?.focus();
      },
      { injector: this.injector },
    );
  }

  protected save(): void {
    const result = this.selected();
    const form = this.form();
    if (!result || !form) return;
    void form.submit((details) => this.add(result, details));
  }

  protected close(): void {
    if (!this.saving()) this.closed.emit(null);
  }

  private async add(result: CatalogResult, details: StoreDetails): Promise<AppError | null> {
    const book: NewBook = {
      openLibraryKey: result.openLibraryKey,
      title: result.title,
      author: result.author,
      isbn: result.isbn,
      publishedYear: result.publishedYear,
      coverUrl: result.coverUrl,
      ...details,
    };
    const outcome = await this.manage.add(book);
    if (outcome.status === 'added') {
      this.closed.emit(outcome.book);
      return null;
    }
    if (outcome.error.kind === 'duplicate') {
      this.duplicate.set(errorText(outcome.error));
      afterNextRender(
        () => this.duplicateMessage()?.nativeElement.querySelector('button')?.focus(),
        { injector: this.injector },
      );
      return null;
    }
    return outcome.error;
  }
}

function optionLabel({ title, author, publishedYear, alreadyInStore }: CatalogResult): string {
  const parts = [title, author, publishedYear?.toString() ?? 'Year unknown'];
  if (alreadyInStore) parts.push('In store');
  return parts.join(', ');
}
