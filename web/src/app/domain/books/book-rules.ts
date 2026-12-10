/**
 * The limits the API enforces (`BookRules` and the catalog search validator), used by the forms for instant feedback.
 * The API stays the authority. A test compares this object with `contracts/book-rules.json`, which the API tests
 * generate, so the two can't drift apart.
 */
export const BOOK_RULES = {
  maxTitleLength: 300,
  maxAuthorLength: 300,
  maxDescriptionLength: 4000,
  maxPrice: 10_000,
  priceDecimals: 2,
  maxStock: 100_000,
  minSearchLength: 3,
  maxSearchLength: 100,
} as const;
