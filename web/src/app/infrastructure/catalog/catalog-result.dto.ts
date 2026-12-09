/** The API's JSON shapes for a catalog search (`GET /api/catalog/search`), exactly as they travel. */

export interface CatalogResultDto {
  openLibraryKey: string;
  title: string;
  author: string;
  isbn: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  alreadyInStore: boolean;
}

export interface CatalogSearchResultDto {
  items: CatalogResultDto[];
  totalFound: number;
}
