import { BookRepository } from '@domain/books/book-repository';
import { NETWORK_ERROR } from '@testing/app-errors';
import { aBook } from '@testing/book-builder';
import {
  SLOW_SPEC_OPTIONS,
  dialog,
  fillStoreDetails,
  useDialogFriendlyQueries,
  user,
} from '@testing/book-dialogs';
import { COUNT_FORMAT_MESSAGE } from '@presentation/books/store-details-form/count-input/count-input';
import { PRICE_FORMAT_MESSAGE } from '@presentation/books/store-details-form/price-input/price-input';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { render, screen, waitFor, within } from '@testing-library/angular';
import { EditBookDialog } from './edit-book-dialog';

const DUNE = aBook()
  .withTitle('Dune')
  .withGenre('SciFi')
  .withPrice(19.99)
  .withStock(2)
  .with({ author: 'Frank Herbert', publishedYear: 1965, isbn: '9780441172719', description: null })
  .build();

async function renderDialog(books = new FakeBookRepository([DUNE])) {
  const closed = vi.fn();
  const view = await render(EditBookDialog, {
    providers: [{ provide: BookRepository, useValue: books }],
    inputs: { book: DUNE },
    on: { closed },
  });
  await view.fixture.whenStable();
  return { ...view, books, closed };
}

const editDialog = () => dialog("Edit 'Dune'");
const field = (role: string, name: string) => within(editDialog()).getByRole(role, { name });
const save = () => user.click(within(editDialog()).getByRole('button', { name: 'Save' }));

describe('EditBookDialog', SLOW_SPEC_OPTIONS, () => {
  useDialogFriendlyQueries();

  it('shows the book and its store details, prefilled from the row', async () => {
    await renderDialog();

    const summary = editDialog().textContent ?? '';
    expect(summary).toContain('Frank Herbert');
    expect(summary).toContain('1965');
    expect(summary).toContain('9780441172719');
    expect(field('combobox', 'Genre').textContent).toContain('SciFi');
    expect((field('textbox', 'Price (USD)') as HTMLInputElement).value).toBe('19.99');
    expect((field('textbox', 'Stock') as HTMLInputElement).value).toBe('2');
    expect((field('textbox', 'Description') as HTMLTextAreaElement).value).toBe('');
  });

  it('sends the store details only, then closes with the saved book', async () => {
    const { books, closed, fixture } = await renderDialog();
    await fillStoreDetails(fixture, { price: 24.5, description: 'A desert planet.' });

    await save();

    expect(books.calls('update').map((call) => call.args)).toEqual([
      [DUNE.id, { genre: 'SciFi', price: 24.5, stock: 2, description: 'A desert planet.' }],
    ]);
    await waitFor(() =>
      expect(closed).toHaveBeenCalledWith({
        status: 'saved',
        book: expect.objectContaining({ id: DUNE.id, price: 24.5 }),
      }),
    );
  });

  it('refuses a retyped price in European notation, and saves it once written with a point', async () => {
    const { books, closed } = await renderDialog();
    const price = field('textbox', 'Price (USD)');
    await user.clear(price);
    await user.type(price, '24,50');

    await save();

    expect(editDialog().textContent).toContain(PRICE_FORMAT_MESSAGE);
    expect(books.calls('update')).toHaveLength(0);
    expect(closed).not.toHaveBeenCalled();

    await user.clear(price);
    await user.type(price, '24.50');
    await save();

    expect(books.calls('update').map((call) => call.args[1].price)).toEqual([24.5]);
  });

  it('shows a stock of 1250 with its thousands separator', async () => {
    const book = { ...DUNE, stock: 1250 };
    const view = await render(EditBookDialog, {
      providers: [{ provide: BookRepository, useValue: new FakeBookRepository([book]) }],
      inputs: { book },
    });
    await view.fixture.whenStable();

    expect((field('textbox', 'Stock') as HTMLInputElement).value).toBe('1,250');
  });

  it('refuses a retyped stock of "2.5", and saves it once written as a whole number', async () => {
    const { books, closed } = await renderDialog();
    const stock = field('textbox', 'Stock');
    await user.clear(stock);
    await user.type(stock, '2.5');

    await save();

    expect(editDialog().textContent).toContain(COUNT_FORMAT_MESSAGE);
    expect(books.calls('update')).toHaveLength(0);
    expect(closed).not.toHaveBeenCalled();

    await user.clear(stock);
    await user.type(stock, '1,250');
    await save();

    expect(books.calls('update').map((call) => call.args[1].stock)).toEqual([1250]);
  });

  it('closes without a request when nothing was changed', async () => {
    const { books, closed, fixture } = await renderDialog();
    // Changed and changed back: the values are what count.
    await fillStoreDetails(fixture, { price: 30 });
    await fillStoreDetails(fixture, { price: 19.99 });

    await save();

    expect(books.calls('update')).toHaveLength(0);
    expect(closed).toHaveBeenCalledWith(null);
  });

  it('shows the API error under the field it names, and stays open', async () => {
    const books = new FakeBookRepository([DUNE]);
    books.failing.update = {
      kind: 'validation',
      message: 'One or more validation errors occurred.',
      fieldErrors: { stock: ['Stock must be at most 100000.'] },
    };
    const { closed, fixture } = await renderDialog(books);
    await fillStoreDetails(fixture, { stock: 5 });

    await save();

    await waitFor(() =>
      expect(editDialog().textContent).toContain('Stock must be at most 100000.'),
    );
    expect(closed).not.toHaveBeenCalled();
  });

  it('closes as gone when the book was deleted meanwhile', async () => {
    const { closed, fixture } = await renderDialog(new FakeBookRepository());
    await fillStoreDetails(fixture, { price: 24.5 });

    await save();

    await waitFor(() => expect(closed).toHaveBeenCalledWith({ status: 'gone' }));
  });

  it('shows a network error in the dialog and keeps the form filled', async () => {
    const books = new FakeBookRepository([DUNE]);
    books.failing.update = NETWORK_ERROR;
    const { closed, fixture } = await renderDialog(books);
    await fillStoreDetails(fixture, { price: 24.5 });

    await save();

    expect((await within(editDialog()).findByRole('alert')).textContent).toContain(
      NETWORK_ERROR.message,
    );
    expect((field('textbox', 'Price (USD)') as HTMLInputElement).value).toBe('24.50');
    expect(closed).not.toHaveBeenCalled();
  });

  it('sends one request when Save is pressed again or Enter is hit while saving', async () => {
    const books = new FakeBookRepository([DUNE]).hold('update');
    const { fixture } = await renderDialog(books);
    await fillStoreDetails(fixture, { price: 24.5 });

    await save();
    await user.type(field('textbox', 'Price (USD)'), '{Enter}');
    await save();

    expect(books.calls('update')).toHaveLength(1);
  });

  it('Cancel closes without a request', async () => {
    const { books, closed } = await renderDialog();

    await user.click(within(editDialog()).getByRole('button', { name: 'Cancel' }));

    expect(closed).toHaveBeenCalledWith(null);
    expect(books.calls('update')).toHaveLength(0);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
