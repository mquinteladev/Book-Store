import { bookRows } from './fixtures/grid';
import { checkA11y, expect, test, uniqueTerm } from './fixtures/test';
import type { PagedBooksDto } from '../src/app/infrastructure/books/book.dto';

/** Every book in the store, as the API counts them now (the footer's count with "All genres"). */
async function totalBooks(api: { get<T>(path: string): Promise<T> }): Promise<number> {
  return (await api.get<PagedBooksDto>('/api/books?page=1&pageSize=10')).totalCount;
}

test('edits a book and deletes another after a confirmation, and the focus lands where it should', async ({
  page,
  api,
}) => {
  // Titles starting with "0" sort before the stub's "AAA" titles, so both books are on the first page.
  const edited = await api.addTitled(`0 Edit ${uniqueTerm()}`, { price: 9.99 });
  const deleted = await api.addTitled(`0 Delete ${uniqueTerm()}`);
  await page.goto('/');

  const editButton = page.getByRole('button', { name: `Edit ${edited.title}` });
  await editButton.click();
  const editDialog = page.getByRole('dialog', { name: `Edit '${edited.title}'` });
  const price = editDialog.getByRole('spinbutton', { name: 'Price (USD)' });
  await price.selectText();
  await price.pressSequentially('24.50');
  await checkA11y(page);
  await editDialog.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText(`'${edited.title}' saved.`)).toBeVisible();
  await expect(editDialog).toBeHidden();
  const editedRow = bookRows(page).filter({ hasText: edited.title });
  await expect(editedRow).toContainText('$24.50');
  await expect(editButton).toBeFocused();
  await page.reload();
  await expect(editedRow).toContainText('$24.50');

  const total = await totalBooks(api);
  const deleteButton = page.getByRole('button', { name: `Delete ${deleted.title}` });
  const confirm = page.getByRole('alertdialog', { name: 'Delete book' });
  const cancel = confirm.getByRole('button', { name: 'Cancel' });
  await deleteButton.click();
  await expect(confirm).toContainText(`Delete '${deleted.title}'? This can't be undone.`);
  await expect(cancel).toBeFocused();
  // axe checks the colours once the dialog has faded in.
  await expect(confirm).toHaveCSS('opacity', '1');
  await checkA11y(page);
  await cancel.click();
  await expect(confirm).toBeHidden();
  await expect(deleteButton).toBeFocused();
  await expect(bookRows(page).filter({ hasText: deleted.title })).toHaveCount(1);

  await deleteButton.click();
  // As a user would: once the dialog is open, with the focus on Cancel again.
  await expect(cancel).toBeFocused();
  await confirm.getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByText(`'${deleted.title}' deleted.`)).toBeVisible();
  await expect(bookRows(page).filter({ hasText: deleted.title })).toHaveCount(0);
  await expect(page.getByRole('contentinfo')).toContainText(`${total - 1} books`);
  await expect(page.getByRole('heading', { name: 'Books' })).toBeFocused();
  expect(await totalBooks(api)).toBe(total - 1);
});

test('a delete confirmed before the confirm has finished opening still leaves the focus on the heading', async ({
  page,
  api,
}) => {
  const deleted = await api.addTitled(`0 Fast ${uniqueTerm()}`);
  await page.goto('/');
  const confirm = page.getByRole('alertdialog', { name: 'Delete book' });
  const heading = page.getByRole('heading', { name: 'Books' });

  await page.getByRole('button', { name: `Delete ${deleted.title}` }).click();
  await expect(confirm).toBeVisible();
  // A quick user: Delete is pressed while the confirm is still fading in, before PrimeNG has focused Cancel.
  await page.waitForTimeout(200);
  await confirm.getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByText(`'${deleted.title}' deleted.`)).toBeVisible();
  await expect(heading).toBeFocused();
  // PrimeNG's late focus would land about half a second after the confirm opened, so check again after that.
  await page.waitForTimeout(1_000);
  await expect(heading).toBeFocused();
});
