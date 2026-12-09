import { searchToAdd, toolbarAddBook } from './fixtures/add-book';
import { COLUMN, columnCells } from './fixtures/grid';
import { checkA11y, expect, stubResults, test, uniqueTerm } from './fixtures/test';
import type { GenreCountDto } from '../src/app/infrastructure/books/book.dto';

async function sciFiCount(api: { get<T>(path: string): Promise<T> }): Promise<number> {
  const counts = await api.get<GenreCountDto[]>('/api/books/genres');
  return counts.find((count) => count.genre === 'SciFi')?.count ?? 0;
}

test('adds a book found in Open Library, and it is still listed after a reload', async ({
  page,
  api,
}) => {
  const term = uniqueTerm();
  const [result] = stubResults(term);
  const sciFiBefore = await sciFiCount(api);
  await page.goto('/');

  const step1 = await searchToAdd(page, term);
  await step1.getByRole('option', { name: result.title }).click();
  await checkA11y(page);
  await step1.getByRole('button', { name: 'Next' }).click();

  const step2 = page.getByRole('dialog', { name: 'Add book · 2 of 2: Store details' });
  const genre = step2.getByRole('combobox', { name: 'Genre' });
  await expect(genre).toBeFocused();
  await genre.click();
  const sciFi = page.getByRole('option', { name: 'SciFi', exact: true });
  await sciFi.click();
  // The list fades out for a moment; axe below checks the form, not a closing list.
  await expect(sciFi).toBeHidden();
  await step2.getByRole('spinbutton', { name: 'Price (USD)' }).pressSequentially('19.99');
  const stock = step2.getByRole('spinbutton', { name: 'Stock' });
  await stock.selectText();
  await stock.pressSequentially('2');
  await checkA11y(page);
  await step2.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText(`'${result.title}' added to the store.`)).toBeVisible();
  await expect(step2).toBeHidden();
  await expect(toolbarAddBook(page)).toBeFocused();
  // The stub's titles start with "AAA", so the book is on the first page.
  const titles = columnCells(page, COLUMN.title);
  await expect(titles.filter({ hasText: result.title })).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Genre' }).click();
  await expect(page.getByRole('option', { name: `SciFi (${sciFiBefore + 1})` })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.reload();
  await expect(titles.filter({ hasText: result.title })).toHaveCount(1);
  await expect(columnCells(page, COLUMN.price).filter({ hasText: '$19.99' }).first()).toBeVisible();
});

test('shows a book already in the store as "In store", and it cannot be chosen', async ({
  page,
  api,
}) => {
  const term = uniqueTerm();
  const added = await api.addFromStub(term);
  await page.goto('/');

  const step1 = await searchToAdd(page, term);
  const option = step1.getByRole('option', { name: added.title });
  await expect(option).toContainText('In store');
  await expect(option).toHaveAttribute('aria-disabled', 'true');

  await option.click({ force: true });

  await expect(option).toHaveAttribute('aria-selected', 'false');
  await expect(step1.getByRole('button', { name: 'Next' })).toBeDisabled();
});
