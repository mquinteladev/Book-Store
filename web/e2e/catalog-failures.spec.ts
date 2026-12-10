import { searchToAdd } from './fixtures/add-book';
import { checkA11y, expect, stubResults, test, uniqueTerm } from './fixtures/test';

const UNAVAILABLE = 'Open Library is unavailable right now. Please try again in a moment.';

test('a failed search says Open Library is unavailable, and Try again recovers', async ({
  page,
}) => {
  await page.goto('/');

  // Always down: the API's 503 (and its CORS headers) reach the browser, so the catalog message shows, not "can't reach".
  const step1 = await searchToAdd(page, uniqueTerm('__down'));
  const alert = step1.getByRole('alert');
  await expect(alert).toContainText(UNAVAILABLE);
  await expect(alert).not.toContainText("Can't reach");
  // The error text must keep its contrast on the message's tinted background, once the message has faded in.
  await expect(page.locator('.p-message-enter-active')).toHaveCount(0);
  await checkA11y(page);

  // Down for one API request, then up.
  const flaky = uniqueTerm('__flaky');
  await step1.getByRole('textbox', { name: 'Search Open Library' }).fill(flaky);
  await expect(alert).toBeHidden();
  await expect(alert).toContainText(UNAVAILABLE);
  await alert.getByRole('button', { name: 'Try again' }).click();

  const [first] = stubResults(flaky);
  await expect(step1.getByRole('option', { name: first.title })).toBeVisible();
});
