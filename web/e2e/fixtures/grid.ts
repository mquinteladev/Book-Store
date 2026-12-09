import type { Locator, Page } from '@playwright/test';

/** The grid's columns, left to right. */
export const COLUMN = {
  cover: 0,
  title: 1,
  author: 2,
  year: 3,
  genre: 4,
  price: 5,
  stock: 6,
} as const;

/** The grid's data rows: the header row has column headers, not cells. */
export function bookRows(page: Page): Locator {
  return page.getByRole('row').filter({ has: page.getByRole('cell') });
}

/** One column's cell in every data row. By position, because a cell has no name of its own. */
export function columnCells(page: Page, column: (typeof COLUMN)[keyof typeof COLUMN]): Locator {
  return bookRows(page).locator(`td:nth-child(${column + 1})`);
}
