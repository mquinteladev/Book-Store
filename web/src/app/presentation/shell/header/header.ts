import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BookListStore } from '@application/books/book-list.store';
import { GenreCountsStore } from '@application/books/genre-counts.store';
import { Genre, GENRES } from '@domain/books/genre';
import { SelectModule } from 'primeng/select';

interface GenreOption {
  label: string;
  value: Genre | null;
}

/**
 * The page title and the genre filter. The filter's value is the list store's genre, so a reset from
 * Body ("Show all genres") shows here too. The genres show at once; their counts are added when they arrive.
 */
@Component({
  selector: 'app-header',
  imports: [FormsModule, SelectModule],
  templateUrl: './header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Header {
  protected readonly bookList = inject(BookListStore);
  private readonly genreCounts = inject(GenreCountsStore);

  protected readonly countsFailed = computed(() => this.genreCounts.status() === 'error');
  protected readonly options = computed<GenreOption[]>(() => {
    const counts = this.genreCounts.counts();
    return [
      { label: 'All genres', value: null },
      ...GENRES.map((genre) => {
        const count = counts.get(genre);
        return { label: count === undefined ? genre : `${genre} (${count})`, value: genre };
      }),
    ];
  });

  /** Counts that failed (the API was down at start) get another try each time the filter opens. */
  protected retryFailedCounts(): void {
    if (this.countsFailed()) {
      this.genreCounts.refresh();
    }
  }
}
