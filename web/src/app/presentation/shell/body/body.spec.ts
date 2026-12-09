import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { BookListStore } from '@application/books/book-list.store';
import { BookRepository } from '@domain/books/book-repository';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { aBook } from '@testing/book-builder';
import {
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

async function renderBody({
  books = new FakeBookRepository([aBook().withTitle('Emma').withGenre('Fiction').build()]),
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

describe('Body', () => {
  useDialogFriendlyQueries();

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
});
