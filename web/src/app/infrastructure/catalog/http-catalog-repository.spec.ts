import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import catalogSearchJson from '@contracts/catalog-search.json';
import problem503 from '@contracts/problem-503.json';
import { AppError } from '@domain/common/app-error';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { CatalogSearchResult } from '@domain/catalog/catalog-result';
import { firstValueFrom } from 'rxjs';
import { provideInfrastructure } from '../provide-infrastructure';

const API = 'http://api.test';
const SEARCH_URL = `${API}/api/catalog/search`;

describe('HttpCatalogRepository', () => {
  let repository: CatalogRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideInfrastructure(API), provideHttpClientTesting()],
    });
    repository = TestBed.inject(CatalogRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends the trimmed term as q', () => {
    repository.search('  dune ').subscribe();

    const request = http.expectOne((r) => r.url === SEARCH_URL);
    expect(request.request.method).toBe('GET');
    expect(request.request.urlWithParams).toBe(`${SEARCH_URL}?q=dune`);
    request.flush(catalogSearchJson);
  });

  it('reads the API search (contract fixture), keeping alreadyInStore and totalFound', async () => {
    const result = firstValueFrom(repository.search('dune'));
    http.expectOne(() => true).flush(catalogSearchJson);

    expect(await result).toEqual<CatalogSearchResult>({
      items: [
        {
          openLibraryKey: '/works/OL893414W',
          title: 'Dune',
          author: 'Frank Herbert',
          isbn: '9780441013593',
          publishedYear: 1965,
          coverUrl: 'https://covers.openlibrary.org/b/id/11481354-M.jpg',
          alreadyInStore: true,
        },
        {
          openLibraryKey: '/works/OL893461W',
          title: 'Dune Messiah',
          author: 'Frank Herbert',
          isbn: null,
          publishedYear: null,
          coverUrl: null,
          alreadyInStore: false,
        },
      ],
      totalFound: 48461,
    });
  });

  it('fails with catalog-unavailable on a 503 (contract fixture)', async () => {
    const failure = firstValueFrom(repository.search('dune')).then(
      () => 'no error',
      (error: unknown) => error,
    );
    http
      .expectOne(() => true)
      .flush(problem503, { status: 503, statusText: 'Service Unavailable' });

    expect(await failure).toEqual<AppError>({
      kind: 'catalog-unavailable',
      message: 'Open Library is unavailable right now. Please try again in a moment.',
    });
  });
});
