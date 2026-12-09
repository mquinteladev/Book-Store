import { BreakpointObserver } from '@angular/cdk/layout';
import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BookListStore } from '@application/books/book-list.store';
import { SortField } from '@domain/books/book-query';
import { CoverImage } from '@presentation/common/cover-image/cover-image';
import { ErrorMessage } from '@presentation/common/error-message/error-message';
import { errorText } from '@presentation/common/error-text/error-text';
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
 * "Add book" asks Body to open the add dialog.
 */
@Component({
  selector: 'app-book-grid',
  imports: [CurrencyPipe, TableModule, TagModule, SkeletonModule, CoverImage, ErrorMessage],
  templateUrl: './book-grid.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookGrid {
  readonly addBook = output<void>();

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
  protected readonly reloading = computed(
    () => this.store.status() === 'loading' && !this.firstLoad(),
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
}
