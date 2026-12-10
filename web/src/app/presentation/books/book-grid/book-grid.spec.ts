import { TestBed } from '@angular/core/testing';
import { BookListStore } from '@application/books/book-list.store';
import { BookRepository } from '@domain/books/book-repository';
import { AppError } from '@domain/common/app-error';
import { aBook, someBooks } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { BookGrid } from './book-grid';

const UNEXPECTED: AppError = {
  kind: 'unexpected',
  message: 'Something went wrong. Please try again.\nReference: abc-123',
  correlationId: 'abc-123',
};

async function renderGrid(fake: FakeBookRepository, removingId: string | null = null) {
  const [addBook, edit, remove, focusLost] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
  const view = await render(BookGrid, {
    providers: [{ provide: BookRepository, useValue: fake }],
    inputs: { removingId },
    on: { addBook, edit, remove, focusLost },
  });
  await view.fixture.whenStable();
  const liveRegion = () => view.container.querySelector('[aria-live="polite"]');
  return { ...view, liveRegion, addBook, edit, remove, focusLost };
}

/** The paginator's report, "{first}–{last} of {total}": the paginator has no landmark role of its own. */
const PAGE_REPORT = /^\d+–\d+ of \d+$/;

/** Titles that sort in creation order. */
const numbered = (count: number) =>
  someBooks(count, (book, index) => book.withTitle(`Book ${String(index + 1).padStart(2, '0')}`));

/** The data rows (the header row has column headers, not cells). */
function bookRows(): HTMLElement[] {
  return screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length);
}

describe('BookGrid', () => {
  it('shows skeleton rows and no paginator while the first page loads', async () => {
    const { container } = await renderGrid(new FakeBookRepository(someBooks(3)).hold('list'));

    expect(bookRows()).toEqual([]);
    // Skeletons have no role (they are hidden from screen readers), so they are found by PrimeNG's class.
    expect(container.querySelectorAll('tr[aria-hidden="true"]')).toHaveLength(10);
    expect(container.querySelectorAll('.p-skeleton').length).toBeGreaterThan(0);
    expect(screen.queryByText(PAGE_REPORT)).toBeNull();
  });

  it('shows one row per book with its title, author, year, genre, price and stock', async () => {
    const fake = new FakeBookRepository([
      aBook()
        .withTitle('Dune')
        .withGenre('SciFi')
        .withPrice(19.99)
        .withStock(0)
        .with({ author: 'Frank Herbert', publishedYear: null })
        .build(),
    ]);
    const { liveRegion } = await renderGrid(fake);

    const [row] = bookRows();
    const cells = within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent?.trim());
    expect(cells[1]).toContain('Dune');
    expect(cells.slice(2, 7)).toEqual(['Frank Herbert', '—', 'SciFi', '$19.99', 'Out of stock']);
    // The cover is decorative: the title is read from the next cell.
    expect(within(row).getByRole('presentation').getAttribute('alt')).toBe('');
    expect(liveRegion()?.textContent?.trim()).toBe('1 book');
  });

  it('pages through the books with the paginator', async () => {
    const fake = new FakeBookRepository(numbered(25));
    const { fixture } = await renderGrid(fake);
    expect(bookRows()).toHaveLength(10);
    expect(screen.getByText('1–10 of 25')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await fixture.whenStable();

    expect(fake.lastQuery()).toMatchObject({ page: 2, pageSize: 10 });
    expect(screen.getByText('11–20 of 25')).toBeTruthy();
    expect(bookRows().map((row) => within(row).getAllByRole('cell')[1].textContent)).toEqual(
      fake
        .all()
        .slice(10, 20)
        .map((book) => expect.stringContaining(book.title)),
    );
  });

  it.each([
    ['Title', 'title'],
    ['Author', 'author'],
    ['Year', 'publishedYear'],
    ['Genre', 'genre'],
    ['Price', 'price'],
    ['Stock', 'stock'],
  ])('sorts by %s with the API name "%s"', async (header, sortBy) => {
    const fake = new FakeBookRepository(someBooks(3));
    const { fixture } = await renderGrid(fake);

    await userEvent.click(screen.getByRole('columnheader', { name: header }));
    await fixture.whenStable();

    // Title starts sorted ascending, so a click on it turns the order around.
    const sortDirection = sortBy === 'title' ? 'desc' : 'asc';
    expect(fake.lastQuery()).toMatchObject({ sortBy, sortDirection, page: 1 });
  });

  it.each(['Cover', 'Actions'])('does not sort by %s', async (header) => {
    const fake = new FakeBookRepository(someBooks(3));
    const { fixture } = await renderGrid(fake);

    await userEvent.click(screen.getByRole('columnheader', { name: header }));
    await fixture.whenStable();

    expect(fake.calls('list')).toHaveLength(1);
    expect(screen.getByRole('columnheader', { name: header }).hasAttribute('aria-sort')).toBe(
      false,
    );
  });

  it("asks to edit or delete a row's book with buttons named after it", async () => {
    const [dune, emma] = [aBook().withTitle('Dune').build(), aBook().withTitle('Emma').build()];
    const { edit, remove } = await renderGrid(new FakeBookRepository([dune, emma]));

    await userEvent.click(screen.getByRole('button', { name: 'Edit Emma' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete Dune' }));

    expect(edit.mock.calls).toEqual([[emma]]);
    expect(remove.mock.calls).toEqual([[dune]]);
  });

  it("disables every row's actions, spins the deleting one and shows the overlay while a delete runs", async () => {
    const [dune, emma] = [aBook().withTitle('Dune').build(), aBook().withTitle('Emma').build()];
    const { container } = await renderGrid(new FakeBookRepository([dune, emma]), dune.id);

    const deleteDune = screen.getByRole('button', { name: 'Delete Dune' });
    expect(deleteDune.hasAttribute('disabled')).toBe(true);
    expect(deleteDune.querySelector('.p-button-loading-icon')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Edit Dune' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Delete Emma' }).hasAttribute('disabled')).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Delete Emma' }).querySelector('.p-button-loading-icon'),
    ).toBeNull();
    expect(container.querySelector('.p-datatable-mask')).not.toBeNull();
  });

  it('keeps the rows on screen while the next page loads', async () => {
    const fake = new FakeBookRepository(someBooks(25));
    const { fixture } = await renderGrid(fake);

    fake.hold('list');
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await fixture.whenStable();

    expect(bookRows()).toHaveLength(10);
    expect(screen.getByText(PAGE_REPORT)).toBeTruthy();
  });

  it('shows the empty state when the store has no books, with Add book', async () => {
    const { liveRegion, addBook } = await renderGrid(new FakeBookRepository());

    expect(screen.getByText('No books in the store yet.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(liveRegion()?.textContent?.trim()).toBe('No books');

    await userEvent.click(screen.getByRole('button', { name: 'Add book' }));
    expect(addBook).toHaveBeenCalledTimes(1);
  });

  it('shows the error with Try again, which loads the list again', async () => {
    const fake = new FakeBookRepository(someBooks(3));
    fake.failing.list = UNEXPECTED;
    const { fixture, liveRegion, focusLost } = await renderGrid(fake);

    expect(screen.getByRole('alert').textContent).toContain(
      'Something went wrong. Please try again.\nReference: abc-123',
    );
    expect(screen.queryByRole('table')).toBeNull();
    expect(liveRegion()?.textContent).toContain('Reference: abc-123');

    delete fake.failing.list;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await fixture.whenStable();

    expect(fake.calls('list')).toHaveLength(2);
    expect(bookRows()).toHaveLength(3);
    expect(liveRegion()?.textContent?.trim()).toBe('3 books');
    // Try again is gone with the error: Body moves the focus.
    expect(focusLost).toHaveBeenCalledOnce();
  });

  it('shows the empty-genre state, and "Show all genres" lists every book again', async () => {
    const fake = new FakeBookRepository(someBooks(3, (book) => book.withGenre('SciFi')));
    const { fixture, liveRegion, focusLost } = await renderGrid(fake);
    TestBed.inject(BookListStore).selectGenre('Mystery');
    await fixture.whenStable();

    expect(screen.getByText('No Mystery books yet.')).toBeTruthy();
    expect(liveRegion()?.textContent?.trim()).toBe('No Mystery books');

    await userEvent.click(screen.getByRole('button', { name: 'Show all genres' }));
    await fixture.whenStable();

    expect(fake.lastQuery()?.genre).toBeNull();
    expect(bookRows()).toHaveLength(3);
    expect(focusLost).toHaveBeenCalledOnce();
  });
});
