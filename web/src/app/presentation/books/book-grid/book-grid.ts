import { BreakpointObserver } from '@angular/cdk/layout';
import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BookListStore } from '@application/books/book-list.store';
import { Book } from '@domain/books/book';
import { SortField } from '@domain/books/book-query';
import { CoverImage } from '@presentation/common/cover-image/cover-image';
import { ErrorMessage } from '@presentation/common/error-message/error-message';
import { errorText } from '@presentation/common/error-text/error-text';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { map } from 'rxjs';
import { bookCountText, emptyGenreText } from '@presentation/books/book-count';

/** The columns the API can sort by, as the table names them. */
const SORT_FIELDS: readonly SortField[] = [
  'title',
  'author',
  'publishedYear',
  'genre',
  'price',
  'stock',
];

/** Rows shown while the first page loads. */
const SKELETON_ROWS = 10;

/**
 * The store's books: a lazy `p-table` whose page, size and sort live in `BookListStore`, so paging and
 * sorting run on the server. Shows skeleton rows on the first load, an overlay on later loads, and the shared
 * empty / error block. A hidden live region tells screen readers what each load found. The empty store's
 * "Add book" and each row's Edit and Delete ask Body to open a dialog; Body says which book is being deleted.
 */
@Component({
  selector: 'app-book-grid',
  imports: [
    CurrencyPipe,
    ButtonModule,
    TableModule,
    TagModule,
    SkeletonModule,
    CoverImage,
    ErrorMessage,
  ],
  templateUrl: './book-grid.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookGrid {
  /** The book whose delete is running: its Delete button spins and its row's actions are disabled. */
  readonly removingId = input<string | null>(null);
  readonly addBook = output<void>();
  readonly edit = output<Book>();
  readonly remove = output<Book>();
  /** The button just pressed (Try again, Show all genres) is gone with its state: Body moves the focus. */
  readonly focusLost = output<void>();

  protected readonly store = inject(BookListStore);

  protected readonly pageSizes = [10, 20, 50];
  protected readonly skeletonRows = Array.from({ length: SKELETON_ROWS }, (_, index) => index);
  /** Column visibility by width, on both the header and the body cell. */
  protected readonly fromSm = 'hidden sm:table-cell';
  protected readonly fromMd = 'hidden md:table-cell';

  /** At `md` and up: 5 page links and the rows-per-page select; below it, 3 links and no select. */
  protected readonly wide = toSignal(
    inject(BreakpointObserver)
      .observe('(min-width: 768px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  protected readonly view = computed(() => {
    const status = this.store.status();
    if (status === 'error') return 'error';
    if (status === 'loaded' && this.store.books().length === 0) return 'empty';
    return 'table';
  });
  /** No rows yet: the first load, or a load after an error. */
  protected readonly firstLoad = computed(() => this.store.books().length === 0);
  /** The table's overlay: a load after the first, or a delete running. */
  protected readonly reloading = computed(
    () => (this.store.status() === 'loading' && !this.firstLoad()) || this.removingId() !== null,
  );
  protected readonly first = computed(() => {
    const { page, pageSize } = this.store.query();
    return (page - 1) * pageSize;
  });
  protected readonly sortOrder = computed(() =>
    this.store.query().sortDirection === 'asc' ? 1 : -1,
  );
  protected readonly errorMessage = computed(() => {
    const error = this.store.error();
    return error ? errorText(error) : '';
  });
  /** The empty state's text with a genre selected; `null` for "All genres". */
  protected readonly emptyGenreMessage = computed(() => {
    const genre = this.store.genre();
    return genre ? emptyGenreText(genre) : null;
  });
  protected readonly announcement = computed(() => {
    switch (this.store.status()) {
      case 'loaded':
        return bookCountText(this.store.totalCount(), this.store.genre());
      case 'error':
        return this.errorMessage();
      default:
        return '';
    }
  });

  /** The table asks for a page, a page size or a sort; the store decides what to load. */
  protected onLazyLoad(event: TableLazyLoadEvent): void {
    const query = this.store.query();
    const sortBy = SORT_FIELDS.find((field) => field === event.sortField) ?? query.sortBy;
    const sortDirection = event.sortOrder === -1 ? 'desc' : 'asc';
    const pageSize = event.rows ?? query.pageSize;

    if (sortBy !== query.sortBy || sortDirection !== query.sortDirection) {
      this.store.changeSort(sortBy, sortDirection);
    } else if (pageSize !== query.pageSize) {
      this.store.changePageSize(pageSize);
    } else {
      this.store.changePage(Math.floor((event.first ?? 0) / pageSize) + 1);
    }
  }

  protected retry(): void {
    this.store.reload();
    this.focusLost.emit();
  }

  protected showAllGenres(): void {
    this.store.selectGenre(null);
    this.focusLost.emit();
  }
}
