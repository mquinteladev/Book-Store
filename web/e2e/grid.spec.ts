import { bookRows, COLUMN, columnCells } from './fixtures/grid';
import { checkA11y, expect, test, uniqueTerm } from './fixtures/test';
import type { PagedBooksDto } from '../src/app/infrastructure/books/book.dto';

test('pages through the books on the server', async ({ page, api }) => {
  const terms = [uniqueTerm(), uniqueTerm(), uniqueTerm()];
  for (const term of terms) {
    for (const index of [0, 1, 2, 3]) await api.addFromStub(term, {}, index);
  }

  await page.goto('/');
  await expect(bookRows(page)).toHaveCount(10);
  await page.getByRole('button', { name: '2', exact: true }).click();

  // Compare with the API at this moment: other tests share the database, so totals are never assumed.
  const expected = await api.get<PagedBooksDto>(
    '/api/books?page=2&pageSize=10&sortBy=title&sortDirection=asc',
  );
  await expect(columnCells(page, COLUMN.title)).toContainText(
    expected.items.map((book) => book.title),
  );
  await expect(bookRows(page)).toHaveCount(expected.items.length);
  await expect(page.getByRole('contentinfo')).toContainText(`${expected.totalCount} books`);
});

test('sorts titles without regard to case and prices as numbers', async ({ page, api }) => {
  const id = uniqueTerm();
  await api.addTitled(`aardvark ${id}`, { price: 5 });
  await api.addTitled(`Zebra ${id}`, { price: 9999 });

  await page.goto('/');
  await expect(columnCells(page, COLUMN.title).first()).toBeVisible();
  // Every book on one page, so both new titles are in view (other books may sit between them).
  await page.getByRole('combobox', { name: 'Rows per page' }).click();
  await page.getByRole('option', { name: '50' }).click();

  const titles = columnCells(page, COLUMN.title);
  await expect(titles.filter({ hasText: id })).toHaveCount(2);
  // The seeded books are listed too.
  await expect(titles.getByText('Dune', { exact: true })).toHaveCount(1);
  const shown = await titles.allInnerTexts();
  const aardvark = shown.findIndex((title) => title.startsWith(`aardvark ${id}`));
  const zebra = shown.findIndex((title) => title.startsWith(`Zebra ${id}`));
  expect(aardvark).toBeGreaterThanOrEqual(0);
  expect(aardvark).toBeLessThan(zebra);

  await page.getByRole('columnheader', { name: 'Price' }).click();
  await page.getByRole('columnheader', { name: 'Price' }).click();
  await expect(page.getByRole('columnheader', { name: 'Price' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await expect(columnCells(page, COLUMN.price).first()).toHaveText('$9,999.00');
  const prices = (await columnCells(page, COLUMN.price).allInnerTexts()).map((text) =>
    Number(text.replace(/[$,]/g, '')),
  );
  expect(prices).toEqual([...prices].sort((a, b) => b - a));

  await checkA11y(page);
});
