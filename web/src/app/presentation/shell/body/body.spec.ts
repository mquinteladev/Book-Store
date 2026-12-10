import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { BookListStore } from '@application/books/book-list.store';
import { BookRepository } from '@domain/books/book-repository';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { NETWORK_ERROR, NOT_FOUND_ERROR } from '@testing/app-errors';
import { aBook } from '@testing/book-builder';
import {
  DIALOG_SPEC_OPTIONS,
  dialog,
  fillStoreDetails,
  goToStoreDetails,
  useDialogFriendlyQueries,
  user,
} from '@testing/book-dialogs';
import { aCatalogResult, aCatalogSearchResult } from '@testing/catalog-result-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { FakeCatalogRepository } from '@testing/fake-catalog-repository';
import { render, screen, waitFor, within } from '@testing-library/angular';
import { Body } from './body';

const DUNE = aCatalogResult().withTitle('Dune').build();
const EMMA = aBook().withTitle('Emma').withGenre('Fiction').withPrice(9.5).build();

async function renderBody({
  books = new FakeBookRepository([EMMA]),
  catalog = new FakeCatalogRepository().withResults(aCatalogSearchResult([DUNE])),
}: { books?: FakeBookRepository; catalog?: FakeCatalogRepository } = {}) {
  const view = await render(Body, {
    // Lets the deferred toolbar, grid and dialogs load as they do in the browser.
    deferBlockBehavior: DeferBlockBehavior.Playthrough,
    providers: [
      { provide: BookRepository, useValue: books },
      { provide: CatalogRepository, useValue: catalog },
    ],
  });
  await view.fixture.whenStable();
  return { ...view, books, catalog };
}

/** The toolbar's "Add book" (the empty store shows a second one). */
const toolbarAddBook = () =>
  screen.findAllByRole('button', { name: 'Add book' }).then(([first]) => first);
const searchBox = () =>
  within(dialog(/1 of 2/)).getByRole('textbox', { name: 'Search Open Library' });

describe('Body', DIALOG_SPEC_OPTIONS, () => {
  useDialogFriendlyQueries();

  it('puts the focus on the "Books" heading when Try again leaves with the grid\'s error', async () => {
    const books = new FakeBookRepository([EMMA]);
    books.failing.list = NETWORK_ERROR;
    const { fixture } = await renderBody({ books });

    delete books.failing.list;
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    await fixture.whenStable();

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Books' }));
    expect(await screen.findByRole('cell', { name: /Emma/ })).toBeTruthy();
  });

  it('opens the add dialog from the toolbar, and closing it drops the search', async () => {
    await renderBody();

    await user.click(await toolbarAddBook());
    await waitFor(() => dialog('Add book · 1 of 2: Find it in Open Library'));
    await user.type(searchBox(), 'dune{Enter}');
    expect(await screen.findByRole('option', { name: /^Dune,/ })).toBeTruthy();

    await user.click(within(dialog(/1 of 2/)).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(await toolbarAddBook());
    await waitFor(() => dialog(/1 of 2/));
    expect((searchBox() as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('cancels a running search when the dialog closes, and its late answer changes nothing', async () => {
    const catalog = new FakeCatalogRepository().manual();
    await renderBody({ catalog });
    await user.click(await toolbarAddBook());
    await waitFor(() => dialog(/1 of 2/));
    await user.type(searchBox(), 'dune{Enter}');

    await user.click(within(dialog(/1 of 2/)).getByRole('button', { name: 'Cancel' }));
    expect(catalog.pending[0].cancelled).toBe(true);
    catalog.pending[0].respond(aCatalogSearchResult([DUNE]));

    await user.click(await toolbarAddBook());
    await waitFor(() => dialog(/1 of 2/));
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('opens the add dialog from the empty store', async () => {
    await renderBody({ books: new FakeBookRepository() });
    const empty = (await screen.findByText('No books in the store yet.')).parentElement;

    await user.click(within(empty as HTMLElement).getByRole('button', { name: 'Add book' }));

    await waitFor(() => dialog(/1 of 2/));
  });

  it('closes the dialog after an add, says so in a toast, and lists the book', async () => {
    const { fixture } = await renderBody();
    await user.click(await toolbarAddBook());
    await waitFor(() => dialog(/1 of 2/));
    await goToStoreDetails('dune', 'Dune');
    await fillStoreDetails(fixture, { genre: 'SciFi', price: 19.99 });

    await user.click(within(dialog(/2 of 2/)).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText("'Dune' added to the store.")).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findByRole('cell', { name: /Dune/ })).toBeTruthy();
  });

  it('says where to find a book the genre filter hides', async () => {
    const { fixture } = await renderBody();
    TestBed.inject(BookListStore).selectGenre('Mystery');
    await user.click(await toolbarAddBook());
    await waitFor(() => dialog(/1 of 2/));
    await goToStoreDetails('dune', 'Dune');
    await fillStoreDetails(fixture, { genre: 'SciFi', price: 19.99 });

    await user.click(within(dialog(/2 of 2/)).getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText("'Dune' added to SciFi. Choose SciFi or All genres to see it."),
    ).toBeTruthy();
  });

  describe('edit', () => {
    const editDialog = () => dialog("Edit 'Emma'");

    async function editEmma(price: number) {
      const view = await renderBody();
      await user.click(await screen.findByRole('button', { name: 'Edit Emma' }));
      await waitFor(editDialog);
      await fillStoreDetails(view.fixture, { price });
      await user.click(within(editDialog()).getByRole('button', { name: 'Save' }));
      return view;
    }

    it('saves, says so in a toast, shows the new price and puts the focus back on Edit', async () => {
      await editEmma(12);

      expect(await screen.findByText("'Emma' saved.")).toBeTruthy();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(await screen.findByRole('cell', { name: '$12.00' })).toBeTruthy();
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Emma' })),
      );
    });

    it('says where a book went when the edit moves it out of the selected genre', async () => {
      const { fixture } = await renderBody();
      TestBed.inject(BookListStore).selectGenre('Fiction');
      await user.click(await screen.findByRole('button', { name: 'Edit Emma' }));
      await waitFor(editDialog);
      await fillStoreDetails(fixture, { genre: 'Mystery' });

      await user.click(within(editDialog()).getByRole('button', { name: 'Save' }));

      expect(await screen.findByText("'Emma' saved and moved to Mystery.")).toBeTruthy();
      expect(await screen.findByText('No Fiction books yet.')).toBeTruthy();
      // The row is gone, so the focus falls back to the heading.
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Books' })),
      );
    });

    it('warns, without an error, when the book was deleted meanwhile, and reloads the list', async () => {
      const books = new FakeBookRepository([EMMA]);
      const { fixture } = await renderBody({ books });
      await user.click(await screen.findByRole('button', { name: 'Edit Emma' }));
      await waitFor(editDialog);
      await books.remove(EMMA.id).toPromise();
      await fillStoreDetails(fixture, { price: 12 });

      await user.click(within(editDialog()).getByRole('button', { name: 'Save' }));

      expect(
        await screen.findByText("'Emma' no longer exists. It may have been deleted."),
      ).toBeTruthy();
      expect(await screen.findByText('No books in the store yet.')).toBeTruthy();
    });
  });

  describe('delete', () => {
    const confirmDialog = () => dialog('Delete book', 'alertdialog');

    async function askToDelete(books: FakeBookRepository) {
      await renderBody({ books });
      await user.click(await screen.findByRole('button', { name: 'Delete Emma' }));
      await waitFor(confirmDialog);
    }

    it('asks first, with Cancel first; Cancel sends nothing and goes back to Delete', async () => {
      const books = new FakeBookRepository([EMMA]);
      await askToDelete(books);

      expect(confirmDialog().textContent).toContain("Delete 'Emma'? This can't be undone.");
      // The dialog focuses its first button when it opens. jsdom has no layout, so PrimeNG finds nothing to focus
      // here; E2E checks that the focus is on Cancel.
      const [cancel, remove] = within(confirmDialog()).getAllByRole('button').slice(-2);
      expect(cancel.textContent?.trim()).toBe('Cancel');
      expect(remove.textContent?.trim()).toBe('Delete');

      await user.click(cancel);

      expect(books.calls('remove')).toHaveLength(0);
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete Emma' })),
      );
    });

    it('treats Esc as Cancel', async () => {
      const books = new FakeBookRepository([EMMA]);
      await askToDelete(books);

      await user.keyboard('{Escape}');

      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete Emma' })),
      );
      expect(books.calls('remove')).toHaveLength(0);
    });

    it('shows the row busy while the delete runs, then removes it and says so', async () => {
      const books = new FakeBookRepository([EMMA]).hold('remove');
      await askToDelete(books);

      await user.click(within(confirmDialog()).getByRole('button', { name: 'Delete' }));

      const deleteEmma = screen.getByRole('button', { name: 'Delete Emma' });
      await waitFor(() => expect(deleteEmma.hasAttribute('disabled')).toBe(true));
      expect(screen.getByRole('button', { name: 'Edit Emma' }).hasAttribute('disabled')).toBe(true);
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Books' })),
      );

      books.pending('remove')[0].respond();

      expect(await screen.findByText("'Emma' deleted.")).toBeTruthy();
      expect(await screen.findByText('No books in the store yet.')).toBeTruthy();
    });

    it('blocks every row while a delete runs, so a second delete cannot start', async () => {
      const persuasion = aBook().withTitle('Persuasion').withGenre('Fiction').build();
      const books = new FakeBookRepository([EMMA, persuasion]).hold('remove');
      await askToDelete(books);

      await user.click(within(confirmDialog()).getByRole('button', { name: 'Delete' }));

      const otherRow = ['Edit Persuasion', 'Delete Persuasion'].map((name) =>
        screen.getByRole('button', { name }),
      );
      await waitFor(() =>
        otherRow.forEach((button) => expect(button.hasAttribute('disabled')).toBe(true)),
      );

      books.pending('remove')[0].respond();

      expect(await screen.findByText("'Emma' deleted.")).toBeTruthy();
      expect(books.calls('remove')).toHaveLength(1);
    });

    it('keeps the row and shows an error toast when the delete fails', async () => {
      const books = new FakeBookRepository([EMMA]);
      books.failing.remove = NETWORK_ERROR;
      await askToDelete(books);

      await user.click(within(confirmDialog()).getByRole('button', { name: 'Delete' }));

      expect(
        await screen.findByText(`Couldn't delete 'Emma'. ${NETWORK_ERROR.message}`, {
          exact: false,
        }),
      ).toBeTruthy();
      const deleteEmma = screen.getByRole('button', { name: 'Delete Emma' });
      await waitFor(() => expect(deleteEmma.hasAttribute('disabled')).toBe(false));
      await waitFor(() => expect(document.activeElement).toBe(deleteEmma));
      expect(books.calls('list')).toHaveLength(1);
    });

    it('tells, without an error, that a book deleted meanwhile is gone, and reloads the list', async () => {
      const books = new FakeBookRepository([EMMA]);
      books.failing.remove = NOT_FOUND_ERROR;
      await askToDelete(books);

      await user.click(within(confirmDialog()).getByRole('button', { name: 'Delete' }));

      expect(await screen.findByText("'Emma' was already deleted.")).toBeTruthy();
      await waitFor(() => expect(books.calls('list')).toHaveLength(2));
    });
  });
});
