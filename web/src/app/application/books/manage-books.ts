import { inject, Injectable } from '@angular/core';
import { Book, NewBook } from '@domain/books/book';
import { BookRepository } from '@domain/books/book-repository';
import { AppError } from '@domain/common/app-error';
import { firstValueFrom, Observable } from 'rxjs';
import { BookListStore } from './book-list.store';
import { GenreCountsStore } from './genre-counts.store';

/** The command failed and changed nothing; the error says why. */
interface Failed {
  status: 'failed';
  error: AppError;
}

export type AddOutcome = { status: 'added'; book: Book } | Failed;

type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };

/**
 * The "add books" use case. After a write the grid and the genre counts load again: no row is patched in
 * place, so the server's filter, sort and paging stay right. The outcome is the write's own: a reload that fails
 * afterwards shows in the grid, never as a failed save.
 */
@Injectable({ providedIn: 'root' })
export class ManageBooks {
  private readonly repository = inject(BookRepository);
  private readonly bookList = inject(BookListStore);
  private readonly genreCounts = inject(GenreCountsStore);

  async add(book: NewBook): Promise<AddOutcome> {
    const result = await this.run(this.repository.add(book));
    return result.ok ? { status: 'added', book: result.value } : failed(result.error);
  }

  private async run<T>(command: Observable<T>): Promise<Result<T>> {
    try {
      const value = await firstValueFrom(command);
      this.reloadLists();
      return { ok: true, value };
    } catch (error) {
      return { ok: false, error: error as AppError };
    }
  }

  private reloadLists(): void {
    this.bookList.reload();
    this.genreCounts.refresh();
  }
}

function failed(error: AppError): Failed {
  return { status: 'failed', error };
}
