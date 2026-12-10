import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { searchResponse, type OpenLibraryDoc } from '../open-library-stub/search-response.mjs';
import { urls } from '../ports.mjs';
import type { Genre } from '../../src/app/domain/books/genre';
import type { AddBookRequestDto, BookDto } from '../../src/app/infrastructure/books/book.dto';
import type { CatalogResultDto } from '../../src/app/infrastructure/catalog/catalog-result.dto';

export { expect };

/** Chromium logs every 4xx / 5xx and aborted request like this. Expected API errors are asserted through the UI. */
const ALLOWED_CONSOLE_ERROR = /^Failed to load resource/;

/** Stands in for every cover, so tests stay offline; the requested URL can still be asserted. */
const PLACEHOLDER_COVER =
  '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="270"><rect width="180" height="270" fill="#d4d4d8"/></svg>';

const COVERS_HOST = 'covers.openlibrary.org';
const COVERS_BASE_URL = `https://${COVERS_HOST}/`;

/** The store details `addFromStub` may override; the rest of the request comes from the stub's book. */
export type StoreDetails = Partial<
  Pick<AddBookRequestDto, 'price' | 'stock' | 'description'> & { genre: Genre }
>;

/** A search term no other test uses, so the stub's per-term hit counters and the books it returns are this test's own. */
export function uniqueTerm(prefix = 'e2e'): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

/**
 * What the API makes of one stub doc (its Open Library mapper): authors joined or "Unknown author", the first ISBN,
 * the cover from `cover_i`. Kept to the stub's docs, which are always valid.
 */
function toCatalogResult(doc: OpenLibraryDoc): Omit<CatalogResultDto, 'alreadyInStore'> {
  const isbn = doc.isbn?.[0] ?? null;
  return {
    openLibraryKey: doc.key,
    title: doc.title,
    author: doc.author_name?.join(', ') || 'Unknown author',
    isbn,
    publishedYear: doc.first_publish_year ?? null,
    coverUrl:
      doc.cover_i !== undefined
        ? `${COVERS_BASE_URL}b/id/${doc.cover_i}-M.jpg`
        : isbn !== null
          ? `${COVERS_BASE_URL}b/isbn/${isbn}-M.jpg`
          : null,
  };
}

/** The catalog results a search for `term` returns through the API, in order (without `alreadyInStore`). */
export function stubResults(term: string): Omit<CatalogResultDto, 'alreadyInStore'>[] {
  return searchResponse(term).docs.map(toCatalogResult);
}

/** Talks to the E2E API directly, to arrange data and read totals. The UI is used only for the step under test. */
export class Api {
  constructor(private readonly request: APIRequestContext) {}

  async get<T>(path: string): Promise<T> {
    const response = await this.request.get(path);
    expect(response.status(), `GET ${path}: ${await response.text()}`).toBe(200);
    return (await response.json()) as T;
  }

  /**
   * Adds the `index`-th book a search for `term` returns, exactly as the UI would send it, so its key and ISBN match
   * that search's results.
   */
  async addFromStub(term: string, details: StoreDetails = {}, index = 0): Promise<BookDto> {
    const result = stubResults(term)[index];
    if (!result) throw new Error(`The stub returns no book ${index} for "${term}".`);
    return this.addBook(result, details);
  }

  /** Adds a book from a fresh stub term under `title`, for tests that need a title that sorts in a known place. */
  async addTitled(title: string, details: StoreDetails = {}): Promise<BookDto> {
    const [result] = stubResults(uniqueTerm());
    return this.addBook({ ...result, title }, details);
  }

  /** POSTs a catalog result plus store details (defaults: Fiction, 9.99, 1 copy, no description); expects 201. */
  private async addBook(
    result: Omit<CatalogResultDto, 'alreadyInStore'>,
    details: StoreDetails,
  ): Promise<BookDto> {
    const body: AddBookRequestDto = {
      ...result,
      genre: details.genre ?? 'Fiction',
      price: details.price ?? 9.99,
      stock: details.stock ?? 1,
      description: details.description ?? null,
    };
    const response = await this.request.post('/api/books', { data: body });
    expect(response.status(), `POST /api/books: ${await response.text()}`).toBe(201);
    return (await response.json()) as BookDto;
  }
}

/** axe: zero serious or critical violations. Any exclusion must be a PrimeNG-internal node, with a comment why. */
/**
 * The one known false alarm: axe wants an open select's scrolling list to be a Tab stop, but PrimeNG's select is the
 * ARIA combobox pattern, where the arrow keys move through the options from the select itself (aria-activedescendant).
 * Only that rule, and only when every node it names is that list, is ignored.
 */
type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

function isSelectListFalseAlarm(violation: Violation): boolean {
  return (
    violation.id === 'scrollable-region-focusable' &&
    violation.nodes.every((node) => node.target.join(' ').endsWith('.p-select-list-container'))
  );
}

/** Scans once every animation has finished: mid-fade, text is half transparent and fails the contrast rule. */
export async function checkA11y(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== 'running'),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .filter((violation) => !isSelectListFalseAlarm(violation))
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    }));
  expect(blocking, 'serious or critical accessibility violations').toEqual([]);
}

function isOpenLibraryHost(hostname: string): boolean {
  return hostname === 'openlibrary.org' || hostname.endsWith('.openlibrary.org');
}

export const test = base.extend<{ api: Api; browserGuards: void }>({
  api: async ({ playwright }, use) => {
    const request = await playwright.request.newContext({ baseURL: urls.api });
    await use(new Api(request));
    await request.dispose();
  },

  // Runs for every test: console guard, network guard and the cover route.
  browserGuards: [
    async ({ context }, use) => {
      const problems: string[] = [];

      context.on('weberror', (error) => problems.push(`page error: ${error.error().message}`));
      context.on('console', (message) => {
        if (message.type() === 'error' && !ALLOWED_CONSOLE_ERROR.test(message.text())) {
          problems.push(`console.error: ${message.text()}`);
        }
      });

      // The browser must never call Open Library itself (the API does); only cover images may load.
      await context.route(
        (url) => isOpenLibraryHost(url.hostname),
        async (route) => {
          const url = new URL(route.request().url());
          if (url.hostname === COVERS_HOST) {
            await route.fulfill({ contentType: 'image/svg+xml', body: PLACEHOLDER_COVER });
          } else {
            problems.push(`browser called Open Library: ${url.href}`);
            await route.abort('blockedbyclient');
          }
        },
      );

      await use();

      expect(problems, 'browser errors or forbidden requests during the test').toEqual([]);
    },
    { auto: true },
  ],
});
