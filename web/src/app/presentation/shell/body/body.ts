import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { BookListStore } from '@application/books/book-list.store';
import { ManageBooks } from '@application/books/manage-books';
import { Book } from '@domain/books/book';
import { AddBookDialog } from '@presentation/books/add-book-dialog/add-book-dialog';
import { BookGrid } from '@presentation/books/book-grid/book-grid';
import { EditBookDialog } from '@presentation/books/edit-book-dialog/edit-book-dialog';
// Type only, so the dialog stays in its deferred chunk.
import type { EditResult } from '@presentation/books/edit-book-dialog/edit-book-dialog';
import { errorText } from '@presentation/common/error-text/error-text';
import { ConfirmationService, MessageService, ToastMessageOptions } from 'primeng/api';
import { Button } from 'primeng/button';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Toast } from 'primeng/toast';

/** Below `sm` the toasts span the full width at the top. */
const TOAST_BREAKPOINTS = { '639px': { width: '100%', left: '0', right: '0' } };

/**
 * Fixes two accessibility gaps in PrimeNG 21's confirm dialog (axe): its inner `p-dialog` element repeats the role
 * `alertdialog` without a name (the named one is inside it), and its close button has no name.
 */
const CONFIRM_DIALOG_PT = {
  host: { role: null },
  pcCloseButton: { root: { 'aria-label': 'Close' } },
};

type BookAction = 'edit' | 'delete';

/** Longer than the delete confirm's open and close animations (about 0.5 s each). */
const CONFIRM_SETTLE_MS = 1_500;

/**
 * The page's main content: the "Books" heading, the toolbar and the grid, plus the add and edit dialogs, the delete
 * confirmation and the toasts. A dialog exists only while it is open. Toasts and the confirmation live here, so
 * the root keeps exactly three children; their services come from Body's own providers, so `app.config.ts`
 * doesn't change for them. After a dialog, the focus goes back to the button that opened it, or to the
 * nearest one left once the grid has reloaded.
 */
@Component({
  selector: 'app-body',
  imports: [BookGrid, AddBookDialog, EditBookDialog, Button, ConfirmDialog, Toast],
  providers: [MessageService, ConfirmationService],
  templateUrl: './body.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex-1' },
})
export class Body {
  private readonly bookList = inject(BookListStore);
  private readonly manage = inject(ManageBooks);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly addButton = viewChild<string, ElementRef<HTMLElement>>('addButton', {
    read: ElementRef,
  });

  protected readonly toastBreakpoints = TOAST_BREAKPOINTS;
  protected readonly confirmDialogPt = CONFIRM_DIALOG_PT;
  protected readonly adding = signal(false);
  protected readonly editing = signal<Book | null>(null);
  protected readonly removingId = signal<string | null>(null);

  /** Where the focus goes once the reload after a write has settled. Not a signal: only read below. */
  private focusAfterLoad: (() => void) | null = null;

  constructor() {
    afterRenderEffect(() => {
      if (this.bookList.status() === 'loading' || !this.focusAfterLoad) return;
      const focus = this.focusAfterLoad;
      this.focusAfterLoad = null;
      focus();
    });
  }

  /** The add dialog closed: a toast for an added book, then the focus goes back to "Add book". */
  protected addClosed(book: Book | null): void {
    this.adding.set(false);
    if (book) this.notify('success', this.addedText(book));
    this.afterRender(() => this.focusAddButton());
  }

  /** The edit dialog closed: a toast for a saved or vanished book, then the focus goes back to its Edit button. */
  protected editClosed(book: Book, result: EditResult): void {
    this.editing.set(null);
    if (result === null) {
      this.afterRender(() => this.focusBook(book.id, 'edit'));
      return;
    }
    if (result.status === 'saved') {
      this.notify('success', this.savedText(result.book));
    } else {
      this.notify('warn', `'${book.title}' no longer exists. It may have been deleted.`);
    }
    this.focusAfterLoad = () => this.focusBook(book.id, 'edit');
  }

  /** Delete asks first; Cancel (or Esc) sends nothing and puts the focus back on the row's Delete button. */
  protected confirmDelete(book: Book): void {
    this.confirmation.confirm({
      header: 'Delete book',
      message: `Delete '${book.title}'? This can't be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonProps: { severity: 'danger' },
      // Aura's danger red (500) with white text is 3.8:1; red 700 is 6.5:1 (WCAG 1.4.3, as for the primary colour).
      acceptButtonStyleClass: 'border-red-700 bg-red-700 hover:border-red-800 hover:bg-red-800',
      // The focus starts on Cancel: the dialog focuses its first button, and Cancel comes first.
      // `defaultFocus: 'reject'` would do nothing: PrimeNG 21.2 never reads it.
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => void this.remove(book),
      reject: () => this.afterRender(() => this.focusBook(book.id, 'delete')),
    });
  }

  private async remove(book: Book): Promise<void> {
    this.removingId.set(book.id);
    // The row's buttons are disabled while the delete runs.
    this.afterRender(() => this.focusHeading());
    this.keepFocusOutOfClosingConfirm();
    const outcome = await this.manage.remove(book.id);
    this.removingId.set(null);

    switch (outcome.status) {
      case 'removed':
        this.notify('success', `'${book.title}' deleted.`);
        break;
      case 'gone':
        this.notify('info', `'${book.title}' was already deleted.`);
        break;
      case 'failed':
        this.notify('error', `Couldn't delete '${book.title}'. ${errorText(outcome.error)}`, true);
        this.afterRender(() => this.focusBook(book.id, 'delete'));
        return;
    }
    this.focusAfterLoad = () => this.focusBook(book.id, 'edit');
  }

  /** Errors stay until closed; the rest go after 5 s. */
  private notify(severity: ToastMessageOptions['severity'], detail: string, sticky = false): void {
    this.messages.add({ severity, detail, sticky });
  }

  /** Says where to find a book that the current genre filter hides. */
  private addedText({ title, genre }: Book): string {
    return this.hiddenByFilter(genre)
      ? `'${title}' added to ${genre}. Choose ${genre} or All genres to see it.`
      : `'${title}' added to the store.`;
  }

  private savedText({ title, genre }: Book): string {
    return this.hiddenByFilter(genre)
      ? `'${title}' saved and moved to ${genre}.`
      : `'${title}' saved.`;
  }

  private hiddenByFilter(genre: Book['genre']): boolean {
    const filter = this.bookList.genre();
    return filter !== null && filter !== genre;
  }

  /**
   * PrimeNG focuses the confirm's first button when its opening animation ends, even if Delete was pressed before
   * that. The button then disappears and the focus falls to the page. Until the confirm has gone, focus that lands
   * in it goes back to the heading.
   */
  private keepFocusOutOfClosingConfirm(): void {
    const document = this.host.nativeElement.ownerDocument;
    const backToHeading = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.closest('.p-confirmdialog')) {
        this.focusHeading();
      }
    };
    document.addEventListener('focusin', backToHeading);
    setTimeout(() => document.removeEventListener('focusin', backToHeading), CONFIRM_SETTLE_MS);
  }

  /** The "Books" heading is always there, so it is where the focus goes when its button is gone. */
  protected focusHeading(): void {
    this.heading().nativeElement.focus();
  }

  private afterRender(action: () => void): void {
    afterNextRender(action, { injector: this.injector });
  }

  /**
   * The row's button if the book is still on the page; otherwise the "Books" heading. The heading is always
   * there, so no third fallback is needed.
   */
  private focusBook(id: string, action: BookAction): void {
    const button = [
      ...this.host.nativeElement.querySelectorAll<HTMLElement>('[data-book-action]'),
    ].find((element) => element.dataset['bookAction'] === `${action}-${id}`);
    const target = button?.querySelector('button');
    if (target) target.focus();
    else this.focusHeading();
  }

  private focusAddButton(): void {
    this.addButton()?.nativeElement.querySelector('button')?.focus();
  }
}
