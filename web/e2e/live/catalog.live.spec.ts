import { expect, test, type CatalogSearch } from '../fixtures/test';

// Real Open Library: optional and manual (`npm run e2e:live`), never a gate, because the service can be down.
test('a search for "dune" on the real Open Library returns books with a title and an author', async ({
  api,
}) => {
  const result = await api.get<CatalogSearch>('/api/catalog/search?q=dune');

  expect(result.totalFound).toBeGreaterThan(0);
  expect(
    result.items.some((item) => item.title.length > 0 && item.author !== 'Unknown author'),
  ).toBe(true);
});
