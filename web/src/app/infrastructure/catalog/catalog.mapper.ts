import { CatalogResult, CatalogSearchResult } from '@domain/catalog/catalog-result';
import { CatalogResultDto, CatalogSearchResultDto } from './catalog-result.dto';

export function toCatalogSearchResult(dto: CatalogSearchResultDto): CatalogSearchResult {
  return { items: dto.items.map(toCatalogResult), totalFound: dto.totalFound };
}

function toCatalogResult(dto: CatalogResultDto): CatalogResult {
  return {
    openLibraryKey: dto.openLibraryKey,
    title: dto.title,
    author: dto.author,
    isbn: dto.isbn,
    publishedYear: dto.publishedYear,
    coverUrl: dto.coverUrl,
    alreadyInStore: dto.alreadyInStore,
  };
}
