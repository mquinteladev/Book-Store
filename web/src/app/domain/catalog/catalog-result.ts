/** A book found in Open Library. Transient: it becomes a store book only when the user adds it. */
export interface CatalogResult {
  openLibraryKey: string;
  title: string;
  author: string;
  isbn: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  /** Same work key or ISBN as a store book: the API would reject adding it again. */
  alreadyInStore: boolean;
}

export interface CatalogSearchResult {
  items: CatalogResult[];
  /** How many matches Open Library has in total; only the first few are returned. */
  totalFound: number;
}
