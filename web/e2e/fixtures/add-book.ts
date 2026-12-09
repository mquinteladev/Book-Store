import { expect, type Locator, type Page } from '@playwright/test';

/** The toolbar's "Add book" (an empty store shows a second one in the grid). */
export function toolbarAddBook(page: Page): Locator {
  return page.getByRole('main').getByRole('button', { name: 'Add book' }).first();
}

/** Opens the add dialog from the toolbar and searches Open Library for `term`; returns step 1. */
export async function searchToAdd(page: Page, term: string): Promise<Locator> {
  await toolbarAddBook(page).click();
  const step1 = page.getByRole('dialog', { name: 'Add book · 1 of 2: Find it in Open Library' });
  await step1.getByRole('textbox', { name: 'Search Open Library' }).fill(term);
  await expect(step1).toBeVisible();
  return step1;
}
