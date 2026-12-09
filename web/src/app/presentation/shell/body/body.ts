import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { BookListStore } from '@application/books/book-list.store';
import { Book } from '@domain/books/book';
import { AddBookDialog } from '@presentation/books/add-book-dialog/add-book-dialog';
import { BookGrid } from '@presentation/books/book-grid/book-grid';
import { MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Toast } from 'primeng/toast';

/** Below `sm` the toasts span the full width at the top. */
const TOAST_BREAKPOINTS = { '639px': { width: '100%', left: '0', right: '0' } };

/**
 * The page's main content: the "Books" heading, the toolbar and the grid, plus the add dialog and the toasts. The
 * dialog exists only while it is open. Toasts live here, so the root keeps exactly three children;
 * their service comes from Body's own providers, so `app.config.ts` doesn't change for them.
 */
@Component({
  selector: 'app-body',
  imports: [BookGrid, AddBookDialog, Button, Toast],
  providers: [MessageService],
  templateUrl: './body.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex-1' },
})
export class Body {
  private readonly bookList = inject(BookListStore);
  private readonly messages = inject(MessageService);
  private readonly injector = inject(Injector);
  private readonly addButton = viewChild<string, ElementRef<HTMLElement>>('addButton', {
    read: ElementRef,
  });

  protected readonly toastBreakpoints = TOAST_BREAKPOINTS;
  protected readonly adding = signal(false);

  /** The add dialog closed: a toast for an added book, then the focus goes back to "Add book". */
  protected addClosed(book: Book | null): void {
    this.adding.set(false);
    if (book) {
      this.messages.add({ severity: 'success', detail: this.addedText(book) });
    }
    afterNextRender(() => this.addButton()?.nativeElement.querySelector('button')?.focus(), {
      injector: this.injector,
    });
  }

  /** Says where to find a book that the current genre filter hides. */
  private addedText({ title, genre }: Book): string {
    const filter = this.bookList.genre();
    return filter !== null && filter !== genre
      ? `'${title}' added to ${genre}. Choose ${genre} or All genres to see it.`
      : `'${title}' added to the store.`;
  }
}
