import { CatalogResult, CatalogSearchResult } from '@domain/catalog/catalog-result';

let nextId = 1;

/** A catalog result with valid defaults and a unique key; each test sets only the fields it cares about. */
export function aCatalogResult(): CatalogResultBuilder {
  return new CatalogResultBuilder();
}

/** A search answer with the given results. `totalFound` defaults to the number of results. */
export function aCatalogSearchResult(
  items: CatalogResult[],
  totalFound = items.length,
): CatalogSearchResult {
  return { items, totalFound };
}

export class CatalogResultBuilder {
  private result: CatalogResult;

  constructor() {
    const id = nextId++;
    this.result = {
      openLibraryKey: `/works/OL${id}W`,
      title: `Book ${id}`,
      author: 'Some Author',
      isbn: null,
      publishedYear: 2000,
      coverUrl: null,
      alreadyInStore: false,
    };
  }

  withTitle(title: string): this {
    this.result = { ...this.result, title };
    return this;
  }

  inStore(): this {
    this.result = { ...this.result, alreadyInStore: true };
    return this;
  }

  build(): CatalogResult {
    return { ...this.result };
  }
}
