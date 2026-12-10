import { inject, Injectable } from '@angular/core';
import { Book, NewBook, StoreDetails } from '@domain/books/book';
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

/** The book was deleted meanwhile (404). Not a failure: the lists reload, so the grid stops showing it. */
interface Gone {
  status: 'gone';
}

export type AddOutcome = { status: 'added'; book: Book } | Failed;
export type UpdateOutcome = { status: 'saved'; book: Book } | Gone | Failed;
export type RemoveOutcome = { status: 'removed' } | Gone | Failed;

type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };

/**
 * The "add, edit and delete books" use cases. After a write, or a 404 that shows the list is out of date, the grid and
 * the genre counts load again: no row is patched in place, so the server's filter, sort and paging stay right.
 * The outcome is the write's own: a reload that fails afterwards shows in the grid, never as a failed save.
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

  /**
   * Sends the store details only: the Open Library fields never change after an add. An edit that keeps the genre
   * can't change any genre count, so only the list reloads.
   */
  async update(book: Book, details: StoreDetails): Promise<UpdateOutcome> {
    const result = await this.run(this.repository.update(book.id, details), {
      genreCounts: details.genre !== book.genre,
    });
    return result.ok ? { status: 'saved', book: result.value } : goneOrFailed(result.error);
  }

  async remove(id: string): Promise<RemoveOutcome> {
    const result = await this.run(this.repository.remove(id));
    return result.ok ? { status: 'removed' } : goneOrFailed(result.error);
  }

  private async run<T>(command: Observable<T>, reload = { genreCounts: true }): Promise<Result<T>> {
    try {
      const value = await firstValueFrom(command);
      this.reloadLists(reload.genreCounts);
      return { ok: true, value };
    } catch (caught) {
      const error = caught as AppError;
      if (error.kind === 'not-found') this.reloadLists();
      return { ok: false, error };
    }
  }

  private reloadLists(genreCounts = true): void {
    this.bookList.reload();
    if (genreCounts) this.genreCounts.refresh();
  }
}

function failed(error: AppError): Failed {
  return { status: 'failed', error };
}

function goneOrFailed(error: AppError): Gone | Failed {
  return error.kind === 'not-found' ? { status: 'gone' } : failed(error);
}
