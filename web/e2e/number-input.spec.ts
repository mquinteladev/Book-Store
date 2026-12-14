import type { Locator, Page } from '@playwright/test';
import type { BookDto } from '../src/app/infrastructure/books/book.dto';
import { bookRows } from './fixtures/grid';
import { checkA11y, expect, test, uniqueTerm } from './fixtures/test';

const FORMAT_MESSAGE =
  'Enter the price with a point before the cents, for example 19.99 or 1,250.00.';
const COUNT_MESSAGE = 'Enter whole copies, for example 2 or 1,250.';

/** Opens a book's edit dialog and waits until it has opened: the dialog focuses Genre then, which would take keys. */
async function openEdit(page: Page, title: string): Promise<Locator> {
  await page.getByRole('button', { name: `Edit ${title}` }).click();
  const editDialog = page.getByRole('dialog', { name: `Edit '${title}'` });
  await expect(editDialog.getByRole('combobox', { name: 'Genre' })).toBeFocused();
  return editDialog;
}

// European notation, which a number box used to save as $10.00, $9.99 and $1,999.00 without a word.
const REFUSED = ['10.000,34', '9.999,34', '19,99'];

test('refuses a price in European notation, typed or pasted, and saves one written with a point', async ({
  page,
  api,
}) => {
  // A title starting with "0" sorts before the stub's titles, so the book is on the first page.
  const book = await api.addTitled(`0 Price ${uniqueTerm()}`, { price: 9.99 });
  await page.goto('/');
  const editDialog = await openEdit(page, book.title);
  const price = editDialog.getByRole('textbox', { name: 'Price (USD)' });
  const error = editDialog.getByText(FORMAT_MESSAGE);

  for (const text of REFUSED) {
    await price.selectText();
    await price.pressSequentially(text);
    await expect(price).toHaveValue(text);
    await editDialog.getByRole('button', { name: 'Save' }).click();

    await expect(error, `typed ${text}`).toBeVisible();
    await expect(price).toHaveAttribute('aria-invalid', 'true');
    await expect(price).toBeFocused();
  }
  await checkA11y(page);

  // A paste arrives all at once, not key by key.
  await price.fill('1,999.00');
  await expect(error).toBeHidden();
  await price.fill('9.999,34');
  await expect(error, 'pasted 9.999,34').toBeVisible();
  await editDialog.getByRole('button', { name: 'Save' }).click();
  await expect(price).toBeFocused();

  // Nothing above reached the API.
  expect((await api.get<BookDto>(`/api/books/${book.id}`)).price).toBe(9.99);

  await price.selectText();
  await price.pressSequentially('1,250.5');
  await expect(error).toBeHidden();
  await editDialog.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText(`'${book.title}' saved.`)).toBeVisible();
  await expect(bookRows(page).filter({ hasText: book.title })).toContainText('$1,250.50');
  expect((await api.get<BookDto>(`/api/books/${book.id}`)).price).toBe(1250.5);
});

test('reports a third decimal, or one only the text can show, instead of cutting it off', async ({
  page,
  api,
}) => {
  const book = await api.addTitled(`0 Decimals ${uniqueTerm()}`, { price: 9.99 });
  await page.goto('/');
  const editDialog = await openEdit(page, book.title);
  const price = editDialog.getByRole('textbox', { name: 'Price (USD)' });

  await price.selectText();
  await price.pressSequentially('9.999');
  await expect(price).toHaveValue('9.999');
  await editDialog.getByRole('button', { name: 'Save' }).click();

  await expect(editDialog.getByText('Use at most 2 decimal places.')).toBeVisible();
  expect((await api.get<BookDto>(`/api/books/${book.id}`)).price).toBe(9.99);

  // 25 as a number, which a check on the number would let through as $25.00.
  const tooPrecise = '24.999999999999999999';
  await price.selectText();
  await price.pressSequentially(tooPrecise);
  await expect(price).toHaveValue(tooPrecise);
  await editDialog.getByRole('button', { name: 'Save' }).click();

  await expect(editDialog.getByText('Use at most 2 decimal places.')).toBeVisible();
  await expect(price).toHaveValue(tooPrecise);
  await expect(price).toBeFocused();
  expect((await api.get<BookDto>(`/api/books/${book.id}`)).price).toBe(9.99);
});

// A number box dropped the point or the comma and saved these as 25, 25, 12345 and 13 copies without a word.
test('refuses a stock that is not a whole number, and saves one written with a thousands comma', async ({
  page,
  api,
}) => {
  const book = await api.addTitled(`0 Stock ${uniqueTerm()}`, { stock: 3 });
  await page.goto('/');
  const editDialog = await openEdit(page, book.title);
  const stock = editDialog.getByRole('textbox', { name: 'Stock' });
  const error = editDialog.getByText(COUNT_MESSAGE);

  for (const text of ['2,5', '2.5', '12.345', '1e3']) {
    await stock.selectText();
    await stock.pressSequentially(text);
    await expect(stock).toHaveValue(text);
    await editDialog.getByRole('button', { name: 'Save' }).click();

    await expect(error, `typed ${text}`).toBeVisible();
    await expect(stock).toHaveAttribute('aria-invalid', 'true');
    await expect(stock).toBeFocused();
  }
  await checkA11y(page);
  expect((await api.get<BookDto>(`/api/books/${book.id}`)).stock).toBe(3);

  await stock.selectText();
  await stock.pressSequentially('1,000');
  await expect(error).toBeHidden();
  await editDialog.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText(`'${book.title}' saved.`)).toBeVisible();
  expect((await api.get<BookDto>(`/api/books/${book.id}`)).stock).toBe(1000);
});
