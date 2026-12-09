import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { BookListStore } from '@application/books/book-list.store';
import { bookCountText } from '@presentation/books/book-count';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Footer {
  private readonly store = inject(BookListStore);

  /** Only for a loaded list: while loading or after an error there is no count to trust. */
  protected readonly count = computed(() =>
    this.store.status() === 'loaded'
      ? bookCountText(this.store.totalCount(), this.store.genre())
      : null,
  );
}
