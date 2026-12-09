import { checkA11y, expect, stubResults, test, uniqueTerm } from './fixtures/test';
import { GENRES } from '../src/app/domain/books/genre';
import type { GenreCountDto } from '../src/app/infrastructure/books/book.dto';
import type { CatalogSearchResultDto } from '../src/app/infrastructure/catalog/catalog-result.dto';

test('the app boots on the E2E stack, and the real API reaches the fake Open Library', async ({
  page,
  api,
}) => {
  await page.goto('/');

  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Book Store' })).toBeVisible();

  const genres = await api.get<GenreCountDto[]>('/api/books/genres');
  expect(genres.map((genreCount) => genreCount.genre)).toEqual([...GENRES]);
  for (const { count } of genres) expect(count).toEqual(expect.any(Number));

  // Through the real API: the stub's books come back mapped, and the API's own database marks the one just added.
  const term = uniqueTerm();
  const expected = stubResults(term);
  const before = await api.get<CatalogSearchResultDto>(`/api/catalog/search?q=${term}`);
  expect(before.items).toEqual(expected.map((result) => ({ ...result, alreadyInStore: false })));
  expect(before.items.at(-1)).toMatchObject({
    author: 'Unknown author',
    isbn: null,
    coverUrl: null,
  });

  await api.addFromStub(term, { genre: 'SciFi' });
  const after = await api.get<CatalogSearchResultDto>(`/api/catalog/search?q=${term}`);
  expect(after.items.map((result) => result.alreadyInStore)).toEqual([true, false, false, false]);

  await checkA11y(page);
});
