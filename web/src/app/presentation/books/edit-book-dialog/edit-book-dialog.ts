import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { ManageBooks, UpdateOutcome } from '@application/books/manage-books';
import { Book, StoreDetails } from '@domain/books/book';
import { AppError } from '@domain/common/app-error';
import {
  BOOK_DIALOG_CLASS,
  StoreDetailsForm,
} from '@presentation/books/store-details-form/store-details-form';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

/** How the edit ended: saved, found deleted (404), or closed with nothing sent (`null`). */
export type EditResult = Exclude<UpdateOutcome, { status: 'failed' }> | null;

/**
 * Editing a book's store details: the add dialog's form, prefilled from the row. Save with nothing
 * changed closes without a request. Field and general errors stay in the dialog; a saved or deleted book
 * closes it, and Body shows the toast.
 */
@Component({
  selector: 'app-edit-book-dialog',
  imports: [ButtonModule, DialogModule, StoreDetailsForm],
  templateUrl: './edit-book-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditBookDialog {
  readonly book = input.required<Book>();
  readonly closed = output<EditResult>();

  private readonly manage = inject(ManageBooks);
  private readonly form = viewChild(StoreDetailsForm);

  protected readonly dialogClass = BOOK_DIALOG_CLASS;
  protected readonly title = computed(() => `Edit '${this.book().title}'`);
  protected readonly initial = computed(() => {
    const { genre, price, stock, description } = this.book();
    return { genre, price, stock, description };
  });
  protected readonly saving = computed(() => this.form()?.saving() ?? false);

  protected save(): void {
    void this.form()?.submit((details) => this.update(details));
  }

  protected close(): void {
    if (!this.saving()) this.closed.emit(null);
  }

  private async update(details: StoreDetails): Promise<AppError | null> {
    if (sameDetails(details, this.initial())) {
      this.closed.emit(null);
      return null;
    }
    const outcome = await this.manage.update(this.book().id, details);
    if (outcome.status === 'failed') return outcome.error;
    this.closed.emit(outcome);
    return null;
  }
}

/** A blank description and a missing one are the same. */
function sameDetails(a: StoreDetails, b: StoreDetails): boolean {
  return (
    a.genre === b.genre &&
    a.price === b.price &&
    a.stock === b.stock &&
    (a.description ?? '') === (b.description ?? '')
  );
}
