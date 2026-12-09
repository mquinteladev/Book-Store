import { expect, test } from '../fixtures/test';
import type { CatalogSearchResultDto } from '../../src/app/infrastructure/catalog/catalog-result.dto';

// Real Open Library: optional and manual (`npm run e2e:live`), never a gate, because the service can be down.
test('a search for "dune" on the real Open Library returns books with a title and an author', async ({
  api,
}) => {
  const result = await api.get<CatalogSearchResultDto>('/api/catalog/search?q=dune');

  expect(result.totalFound).toBeGreaterThan(0);
  expect(
    result.items.some((item) => item.title.length > 0 && item.author !== 'Unknown author'),
  ).toBe(true);
});
