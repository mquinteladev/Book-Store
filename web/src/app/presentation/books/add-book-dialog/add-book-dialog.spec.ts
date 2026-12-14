import { BookRepository } from '@domain/books/book-repository';
import { AppError } from '@domain/common/app-error';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { CatalogResult } from '@domain/catalog/catalog-result';
import {
  SLOW_SPEC_OPTIONS,
  chooseCatalogResult,
  dialog,
  fillStoreDetails,
  goToStoreDetails,
  StoreDetailsInput,
  useDialogFriendlyQueries,
  user,
} from '@testing/book-dialogs';
import { COUNT_FORMAT_MESSAGE } from '@presentation/books/store-details-form/count-input/count-input';
import { PRICE_FORMAT_MESSAGE } from '@presentation/books/store-details-form/price-input/price-input';
import { DUPLICATE_ERROR, NETWORK_ERROR } from '@testing/app-errors';
import { aCatalogResult, aCatalogSearchResult } from '@testing/catalog-result-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { FakeCatalogRepository } from '@testing/fake-catalog-repository';
import { render, screen, waitFor, within } from '@testing-library/angular';
import { AddBookDialog } from './add-book-dialog';

const UNAVAILABLE: AppError = {
  kind: 'catalog-unavailable',
  message: 'Open Library is unavailable right now. Please try again in a moment.',
};

const DUNE = aCatalogResult().withTitle('Dune').build();
const DUNE_MESSIAH: CatalogResult = aCatalogResult().withTitle('Dune Messiah').build();
/** Text queries skip the live region, which repeats the visible state for screen readers. */
const VISIBLE_ONLY = 'script, style, [aria-live]';
const VALID: StoreDetailsInput = { genre: 'SciFi', price: 19.99, stock: 2 };

async function renderDialog({
  catalog = new FakeCatalogRepository().withResults(aCatalogSearchResult([DUNE])),
  books = new FakeBookRepository(),
}: { catalog?: FakeCatalogRepository; books?: FakeBookRepository } = {}) {
  const closed = vi.fn();
  const view = await render(AddBookDialog, {
    providers: [
      { provide: CatalogRepository, useValue: catalog },
      { provide: BookRepository, useValue: books },
    ],
    on: { closed },
  });
  // The dialog's own live region (PrimeNG's list has one too).
  const liveRegion = () =>
    view.container.querySelector('p[aria-live="polite"]')?.textContent?.trim();
  return { ...view, closed, catalog, books, liveRegion };
}

const searchBox = () => screen.getByRole('textbox', { name: 'Search Open Library' });
const step2 = () => dialog(/2 of 2/);
const save = () => user.click(within(step2()).getByRole('button', { name: 'Save' }));
/** The error shown under a field: the control names it with `aria-describedby`. */
function fieldError(control: HTMLElement): string | undefined {
  const ids = control.getAttribute('aria-describedby')?.split(' ') ?? [];
  return ids
    .map((id) => document.getElementById(id))
    .find((element) => element?.id.endsWith('-error'))
    ?.textContent?.trim();
}
const price = () => within(step2()).getByRole('textbox', { name: 'Price (USD)' });
const stock = () => within(step2()).getByRole('textbox', { name: 'Stock' }) as HTMLInputElement;
/** Replaces what Stock shows (0 for a new book) with `typed`, as a user would. */
async function typeStock(typed: string): Promise<void> {
  await user.clear(stock());
  if (typed !== '') await user.type(stock(), typed);
}

describe('AddBookDialog', SLOW_SPEC_OPTIONS, () => {
  useDialogFriendlyQueries();

  describe('step 1: search', () => {
    it('starts with the hint and no results', async () => {
      const { catalog, liveRegion } = await renderDialog();

      expect(dialog('Add book · 1 of 2: Find it in Open Library')).toBeTruthy();
      expect(searchBox().getAttribute('aria-describedby')).toBe('catalog-search-hint');
      expect(screen.getByText('Title, author or ISBN. At least 3 characters.')).toBeTruthy();
      expect(screen.queryByRole('listbox')).toBeNull();
      expect(catalog.terms).toEqual([]);
      expect(liveRegion()).toBe('');
    });

    it('shows skeleton rows while searching, then says Open Library is slow', async () => {
      const { container, liveRegion } = await renderDialog({
        catalog: new FakeCatalogRepository().manual(),
      });

      await user.type(searchBox(), 'dune{Enter}');

      expect(container.querySelectorAll('.p-skeleton').length).toBeGreaterThan(0);
      expect(liveRegion()).toBe('Searching…');
      // Real timers: the slow notice comes after 2 s.
      expect(
        await screen.findByText(
          'Open Library is slow, still trying…',
          { ignore: VISIBLE_ONLY },
          { timeout: 3_000 },
        ),
      ).toBeTruthy();
      expect(liveRegion()).toBe('Open Library is slow, still trying…');
    });

    it('lists the results and says how many there are, and when to refine the search', async () => {
      const results = [aCatalogResult().withTitle('Dune').build(), aCatalogResult().build()];
      const { liveRegion } = await renderDialog({
        catalog: new FakeCatalogRepository().withResults(aCatalogSearchResult(results, 1243)),
      });

      await user.type(searchBox(), 'dune{Enter}');

      const list = await screen.findByRole('listbox', { name: 'Search results' });
      expect(within(list).getAllByRole('option')).toHaveLength(2);
      expect(screen.getByText('Showing 2 of 1,243. Refine your search.')).toBeTruthy();
      expect(liveRegion()).toBe('2 results');
    });

    it('says when nothing was found', async () => {
      const { liveRegion } = await renderDialog({
        catalog: new FakeCatalogRepository().withResults(aCatalogSearchResult([])),
      });

      await user.type(searchBox(), 'xyzzy{Enter}');

      const text = "No books found for 'xyzzy'. Try the author's name or an ISBN.";
      expect(await screen.findByText(text, { ignore: VISIBLE_ONLY })).toBeTruthy();
      expect(liveRegion()).toBe(text);
    });

    it('shows a failed search with Try again, which searches the same term again', async () => {
      const catalog = new FakeCatalogRepository().failWith(UNAVAILABLE);
      const { liveRegion } = await renderDialog({ catalog });
      await user.type(searchBox(), 'dune{Enter}');

      expect((await screen.findByRole('alert')).textContent).toContain(UNAVAILABLE.message);
      expect(liveRegion()).toBe(UNAVAILABLE.message);

      catalog.withResults(aCatalogSearchResult([DUNE]));
      await user.click(screen.getByRole('button', { name: 'Try again' }));

      expect(await screen.findByRole('option', { name: /^Dune,/ })).toBeTruthy();
      expect(catalog.terms).toEqual(['dune', 'dune']);
      // Try again is gone with the error, so the focus waits in the search box.
      expect(document.activeElement).toBe(searchBox());
    });

    it('shows an item already in the store as "In store", and it can be chosen by neither click nor keyboard', async () => {
      const inStore = aCatalogResult().withTitle('Dune').inStore().build();
      await renderDialog({
        catalog: new FakeCatalogRepository().withResults(aCatalogSearchResult([inStore])),
      });
      await user.type(searchBox(), 'dune{Enter}');
      const option = await screen.findByRole('option', { name: /^Dune,/ });

      expect(within(option).getByText('In store')).toBeTruthy();
      expect(option.getAttribute('aria-disabled')).toBe('true');

      await user.click(option);
      screen.getByRole('listbox', { name: 'Search results' }).focus();
      await user.keyboard('{ArrowDown}{Enter}');

      expect(option.getAttribute('aria-selected')).toBe('false');
      expect(nextButton().hasAttribute('disabled')).toBe(true);
    });

    it('selects a result by click or Enter without leaving the step', async () => {
      const results = [DUNE, DUNE_MESSIAH];
      await renderDialog({
        catalog: new FakeCatalogRepository().withResults(aCatalogSearchResult(results)),
      });
      expect(nextButton().hasAttribute('disabled')).toBe(true);

      await chooseCatalogResult('dune', 'Dune');
      // Options by position from here: jsdom can't compute the name of the option PrimeNG marks as focused.
      const list = screen.getByRole('listbox', { name: 'Search results' });
      const [dune, messiah] = within(list).getAllByRole('option');
      expect(dune.getAttribute('aria-selected')).toBe('true');

      list.focus();
      await user.keyboard('{ArrowDown}{Enter}');

      expect(messiah.getAttribute('aria-selected')).toBe('true');
      expect(dune.getAttribute('aria-selected')).toBe('false');
      expect(dialog(/1 of 2/)).toBeTruthy();
      expect(nextButton().hasAttribute('disabled')).toBe(false);
    });

    it('drops the selection when the term changes', async () => {
      await renderDialog();
      await chooseCatalogResult('dune', 'Dune');

      await user.type(searchBox(), 's');

      expect(nextButton().hasAttribute('disabled')).toBe(true);
    });
  });

  describe('moving between the steps', () => {
    it('Next shows the store details with the focus on Genre, and says so', async () => {
      const { liveRegion } = await renderDialog();

      await goToStoreDetails('dune', 'Dune');

      expect(dialog('Add book · 2 of 2: Store details')).toBeTruthy();
      expect(within(step2()).getByText('Dune')).toBeTruthy();
      expect(document.activeElement).toBe(within(step2()).getByRole('combobox', { name: 'Genre' }));
      expect(liveRegion()).toBe('Step 2 of 2: Store details');
    });

    it('Back keeps the term, the results and the selection', async () => {
      const { catalog } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');

      await user.click(within(step2()).getByRole('button', { name: 'Back' }));

      expect((searchBox() as HTMLInputElement).value).toBe('dune');
      expect(screen.getByRole('option', { name: /^Dune,/ }).getAttribute('aria-selected')).toBe(
        'true',
      );
      expect(nextButton().hasAttribute('disabled')).toBe(false);
      expect(catalog.terms).toEqual(['dune']);
    });
  });

  describe('step 2: saving', () => {
    it('sends the chosen result with the store details, then closes with the added book', async () => {
      const { books, closed, fixture } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, { ...VALID, description: 'A desert planet.' });

      await save();

      const found = {
        openLibraryKey: DUNE.openLibraryKey,
        title: DUNE.title,
        author: DUNE.author,
        isbn: DUNE.isbn,
        publishedYear: DUNE.publishedYear,
        coverUrl: DUNE.coverUrl,
      };
      expect(books.calls('add').map((call) => call.args[0])).toEqual([
        { ...found, genre: 'SciFi', price: 19.99, stock: 2, description: 'A desert planet.' },
      ]);
      await waitFor(() => expect(closed).toHaveBeenCalledWith(expect.objectContaining(found)));
    });

    it('shows every error, focuses the first invalid field and sends nothing when Save is pressed with invalid fields', async () => {
      const { books, closed } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');

      await save();

      const genre = within(step2()).getByRole('combobox', { name: 'Genre' });
      expect(fieldError(genre)).toBe('Choose a genre.');
      expect(genre.getAttribute('aria-invalid')).toBe('true');
      expect(fieldError(price())).toBe('Enter a price.');
      expect(price().getAttribute('aria-invalid')).toBe('true');
      expect(document.activeElement).toBe(genre);
      expect(books.calls('add')).toEqual([]);
      expect(closed).not.toHaveBeenCalled();
    });

    it.each<[string, StoreDetailsInput, string, string]>([
      ['price 0', { price: 0 }, 'Price (USD)', 'Enter a price from $0.01 to $10,000.00.'],
      ['price 0.001', { price: 0.001 }, 'Price (USD)', 'Use at most 2 decimal places.'],
      [
        'price 10,000.01',
        { price: 10_000.01 },
        'Price (USD)',
        'Enter a price from $0.01 to $10,000.00.',
      ],
      ['stock -1', { stock: -1 }, 'Stock', 'Enter a whole number from 0 to 100,000.'],
      ['stock 100,001', { stock: 100_001 }, 'Stock', 'Enter a whole number from 0 to 100,000.'],
      ['no genre', { genre: null }, 'Genre', 'Choose a genre.'],
    ])('rejects %s and sends nothing', async (_case, values, label, message) => {
      const { books, fixture } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, { ...VALID, ...values });

      await save();

      const role = label === 'Genre' ? 'combobox' : 'textbox';
      expect(fieldError(within(step2()).getByRole(role, { name: label }))).toBe(message);
      expect(books.calls('add')).toEqual([]);
    });

    // Typed, as a user would. A number box dropped the comma and saved these as 1,999 or 9.99 without a word.
    it.each(['19,99', '9.999,34', '10.000,34', '1,23', '12 euros'])(
      'refuses the typed price %j with the notation hint and sends nothing',
      async (typed) => {
        const { books, fixture } = await renderDialog();
        await goToStoreDetails('dune', 'Dune');
        await fillStoreDetails(fixture, { genre: 'SciFi', stock: 2 });
        await user.type(price(), typed);

        await save();

        expect(fieldError(price())).toBe(PRICE_FORMAT_MESSAGE);
        expect(price().getAttribute('aria-invalid')).toBe('true');
        expect((price() as HTMLInputElement).value).toBe(typed);
        expect(document.activeElement).toBe(price());
        expect(books.calls('add')).toEqual([]);
      },
    );

    it('reports a typed third decimal instead of cutting it off', async () => {
      const { books, fixture } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, { genre: 'SciFi', stock: 2 });
      await user.type(price(), '9.999');

      await save();

      expect(fieldError(price())).toBe('Use at most 2 decimal places.');
      expect(books.calls('add')).toEqual([]);
    });

    // A number can't hold these: they are 25 and 19.99 as numbers, and were saved as such without a word.
    it.each(['24.999999999999999999', '19.9900000000000001'])(
      'refuses the typed price %j, whose extra decimals a number would round away',
      async (typed) => {
        const { books, fixture } = await renderDialog();
        await goToStoreDetails('dune', 'Dune');
        await fillStoreDetails(fixture, { genre: 'SciFi', stock: 2 });
        await user.type(price(), typed);

        await save();

        expect(fieldError(price())).toBe('Use at most 2 decimal places.');
        expect((price() as HTMLInputElement).value).toBe(typed);
        expect(books.calls('add')).toEqual([]);
      },
    );

    // Reformatting refused text could show "∞" or a rounded number instead of what the user has to fix.
    it.each([
      '19.990000000000001',
      '9'.repeat(400),
      '9'.repeat(30),
      '-5',
      '0',
      '10000.01',
      '19,99',
    ])('keeps the refused price %j as typed after leaving the field', async (typed) => {
      await renderDialog();
      await goToStoreDetails('dune', 'Dune');
      await user.type(price(), typed);
      await user.tab();

      expect((price() as HTMLInputElement).value).toBe(typed);
      expect(fieldError(price())).toBeDefined();
    });

    it.each([
      ['19.9900', 19.99, '19.99'],
      ['1,250.5', 1250.5, '1,250.50'],
      ['$19.99', 19.99, '19.99'],
      ['1500', 1500, '1,500.00'],
    ])(
      'saves the typed price %j as %d, shown as %j once the field is left',
      async (typed, saved, shown) => {
        const { books, fixture } = await renderDialog();
        await goToStoreDetails('dune', 'Dune');
        await fillStoreDetails(fixture, { genre: 'SciFi', stock: 2 });
        await user.type(price(), typed);
        await user.tab();

        expect((price() as HTMLInputElement).value).toBe(shown);
        expect(fieldError(price())).toBeUndefined();
        await save();
        expect(books.calls('add').map((call) => call.args[0].price)).toEqual([saved]);
      },
    );

    it('clears the notation hint once the typed price is fixed', async () => {
      const { books, fixture } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, { genre: 'SciFi', stock: 2 });
      await user.type(price(), '19,99');
      await user.tab();
      expect(fieldError(price())).toBe(PRICE_FORMAT_MESSAGE);

      await user.clear(price());
      await user.type(price(), '19.99');

      expect(fieldError(price())).toBeUndefined();
      await save();
      expect(books.calls('add').map((call) => call.args[0].price)).toEqual([19.99]);
    });

    it('rejects a description over 4,000 characters and sends nothing', async () => {
      const { books, fixture } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, { ...VALID, description: 'x'.repeat(4001) });

      await save();

      const description = within(step2()).getByRole('textbox', { name: 'Description' });
      expect(fieldError(description)).toBe('Keep the description to 4,000 characters or fewer.');
      expect(description.getAttribute('aria-describedby')).toBe(
        'book-description-hint book-description-error',
      );
      expect(screen.getByText('4,001 / 4,000')).toBeTruthy();
      expect(books.calls('add')).toEqual([]);
    });

    it('sends 0 copies when Stock is left blank', async () => {
      const { books, fixture } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, { ...VALID, stock: null });

      await save();

      expect(books.calls('add')[0].args[0].stock).toBe(0);
    });

    // Typed, as a user would. A number box dropped the point or the comma and saved these as 25, 25, 12345 and 13.
    it.each(['2,5', '2.5', '12.345', '1e3', '2 copies'])(
      'refuses the typed stock %j with the whole-number hint and sends nothing',
      async (typed) => {
        const { books, fixture } = await renderDialog();
        await goToStoreDetails('dune', 'Dune');
        await fillStoreDetails(fixture, { genre: 'SciFi', price: 19.99 });
        await typeStock(typed);

        await save();

        expect(fieldError(stock())).toBe(COUNT_FORMAT_MESSAGE);
        expect(stock().getAttribute('aria-invalid')).toBe('true');
        expect(stock().value).toBe(typed);
        expect(document.activeElement).toBe(stock());
        expect(books.calls('add')).toEqual([]);
      },
    );

    it.each(['-3', '100001', '9'.repeat(400), '2.5'])(
      'keeps the refused stock %j as typed after leaving the field',
      async (typed) => {
        await renderDialog();
        await goToStoreDetails('dune', 'Dune');
        await typeStock(typed);
        await user.tab();

        expect(stock().value).toBe(typed);
        expect(fieldError(stock())).toBeDefined();
      },
    );

    it.each([
      ['2', 2, '2'],
      ['1000', 1000, '1,000'],
      ['1,000', 1000, '1,000'],
      ['007', 7, '7'],
      ['100,000', 100_000, '100,000'],
      ['', 0, ''],
    ])(
      'saves the typed stock %j as %d, shown as %j once the field is left',
      async (typed, saved, shown) => {
        const { books, fixture } = await renderDialog();
        await goToStoreDetails('dune', 'Dune');
        await fillStoreDetails(fixture, { genre: 'SciFi', price: 19.99 });
        await typeStock(typed);
        await user.tab();

        expect(stock().value).toBe(shown);
        expect(fieldError(stock())).toBeUndefined();
        await save();
        expect(books.calls('add').map((call) => call.args[0].stock)).toEqual([saved]);
      },
    );

    it('clears the whole-number hint once the typed stock is fixed', async () => {
      const { books, fixture } = await renderDialog();
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, { genre: 'SciFi', price: 19.99 });
      await typeStock('2,5');
      await user.tab();
      expect(fieldError(stock())).toBe(COUNT_FORMAT_MESSAGE);

      await typeStock('25');

      expect(fieldError(stock())).toBeUndefined();
      await save();
      expect(books.calls('add').map((call) => call.args[0].stock)).toEqual([25]);
    });

    it('sends one request when Save is pressed again or Enter is hit while saving', async () => {
      const books = new FakeBookRepository().hold('add');
      const { fixture } = await renderDialog({ books });
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, VALID);

      await save();
      await user.type(price(), '{Enter}');
      await user.click(within(step2()).getByRole('button', { name: 'Save' }));

      expect(books.calls('add')).toHaveLength(1);
      expect(price().hasAttribute('readonly')).toBe(true);
    });

    it('shows a 409 with Back to search, which searches again so the book shows "In store"', async () => {
      const catalog = new FakeCatalogRepository().withResults(aCatalogSearchResult([DUNE]));
      const books = new FakeBookRepository();
      books.failing.add = DUPLICATE_ERROR;
      const { fixture, closed } = await renderDialog({ catalog, books });
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, VALID);

      await save();

      const alert = await within(step2()).findByRole('alert');
      expect(alert.textContent).toContain('This book is already in the store.');
      expect(closed).not.toHaveBeenCalled();

      catalog.withResults(aCatalogSearchResult([{ ...DUNE, alreadyInStore: true }]));
      await user.click(within(alert).getByRole('button', { name: 'Back to search' }));

      const option = await screen.findByRole('option', { name: /^Dune,/ });
      expect(within(option).getByText('In store')).toBeTruthy();
      expect(option.getAttribute('aria-selected')).toBe('false');
      expect(catalog.terms).toEqual(['dune', 'dune']);
      expect(nextButton().hasAttribute('disabled')).toBe(true);
    });

    it('shows the API error under Price, and saves once Price is fixed', async () => {
      const books = new FakeBookRepository();
      books.failing.add = {
        kind: 'validation',
        message: 'One or more validation errors occurred.',
        fieldErrors: { price: ['Price must be at most 10000.'] },
      };
      const { fixture, closed } = await renderDialog({ books });
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, VALID);

      await save();

      await waitFor(() => expect(fieldError(price())).toBe('Price must be at most 10000.'));
      expect(document.activeElement).toBe(price());
      expect(within(step2()).queryByRole('alert')).toBeNull();

      delete books.failing.add;
      await fillStoreDetails(fixture, { price: 18.5 });
      expect(fieldError(price())).toBeUndefined();
      await save();

      expect(books.calls('add').map((call) => call.args[0].price)).toEqual([19.99, 18.5]);
      await waitFor(() => expect(closed).toHaveBeenCalled());
    });

    it('shows API errors for no field above the buttons', async () => {
      const books = new FakeBookRepository();
      books.failing.add = {
        kind: 'validation',
        message: 'One or more validation errors occurred.',
        fieldErrors: { title: ['Title is too long.'] },
      };
      const { fixture } = await renderDialog({ books });
      await goToStoreDetails('dune', 'Dune');
      await fillStoreDetails(fixture, VALID);

      await save();

      expect((await within(step2()).findByRole('alert')).textContent).toContain(
        'Title is too long.',
      );
    });

    it.each<[string, AppError, string]>([
      [
        'a 400 without field errors',
        { kind: 'validation', message: 'The request was not accepted.', fieldErrors: {} },
        'The request was not accepted.',
      ],
      ['a network error', NETWORK_ERROR, NETWORK_ERROR.message],
    ])(
      'shows %s above the buttons with the focus on it, and keeps the form filled',
      async (_case, error, text) => {
        const books = new FakeBookRepository();
        books.failing.add = error;
        const { fixture, closed } = await renderDialog({ books });
        await goToStoreDetails('dune', 'Dune');
        await fillStoreDetails(fixture, VALID);

        await save();

        const alert = await within(step2()).findByRole('alert');
        expect(alert.textContent).toContain(text);
        await waitFor(() => expect(document.activeElement?.contains(alert)).toBe(true));
        expect((price() as HTMLInputElement).value).toBe('19.99');
        expect(closed).not.toHaveBeenCalled();
      },
    );
  });

  it('Cancel closes without adding anything', async () => {
    const { books, closed } = await renderDialog();

    await user.click(within(dialog(/1 of 2/)).getByRole('button', { name: 'Cancel' }));

    expect(closed).toHaveBeenCalledWith(null);
    expect(books.calls('add')).toEqual([]);
  });
});

function nextButton(): HTMLElement {
  return within(dialog(/1 of 2/)).getByRole('button', { name: 'Next' });
}
