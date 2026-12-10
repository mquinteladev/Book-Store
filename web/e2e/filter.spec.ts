import { COLUMN, columnCells } from './fixtures/grid';
import { checkA11y, expect, test, uniqueTerm } from './fixtures/test';
import type { PagedBooksDto } from '../src/app/infrastructure/books/book.dto';

test('the genre chosen in the Header filters the Body from page 1, and the Footer agrees', async ({
  page,
  api,
}) => {
  const terms = [uniqueTerm(), uniqueTerm(), uniqueTerm()];
  const arranged = terms.flatMap((term) => [0, 1, 2, 3].map((index) => ({ term, index })));
  for (const { term, index } of arranged.slice(0, 11)) {
    await api.addFromStub(term, { genre: 'SciFi' }, index);
  }

  await page.goto('/');
  await page.getByRole('button', { name: '2', exact: true }).click();
  await expect(page.getByText(/^11–\d+ of \d+$/)).toBeVisible();

  const genre = page.getByRole('combobox', { name: 'Genre' });
  await genre.click();
  // Open, the list is a scrolling region: axe needs it reachable by keyboard.
  await expect(page.getByRole('listbox')).toBeVisible();
  await checkA11y(page);
  await page.getByRole('option', { name: /^SciFi \(\d+\)$/ }).click();

  // Compare with the API at this moment: other tests share the database.
  const sciFi = await api.get<PagedBooksDto>('/api/books?genre=SciFi&page=1&pageSize=10');
  expect(sciFi.totalCount).toBeGreaterThanOrEqual(11);
  await expect(page.getByText(`1–10 of ${sciFi.totalCount}`)).toBeVisible();
  const genres = columnCells(page, COLUMN.genre);
  await expect(genres).toHaveCount(10);
  await expect(genres).toHaveText(Array<string>(10).fill('SciFi'));
  await expect(page.getByRole('contentinfo')).toContainText(`${sciFi.totalCount} SciFi books`);
  await expect(genre).toHaveText(`SciFi (${sciFi.totalCount})`);
});
