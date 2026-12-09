import { provideHttpClient } from '@angular/common/http';
import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { BookRepository } from '@domain/books/book-repository';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { API_BASE_URL } from './api-config';
import { HttpBookRepository } from './books/http-book-repository';
import { HttpCatalogRepository } from './catalog/http-catalog-repository';

/** Everything the app needs to talk to the Book Store API: HttpClient, the API address and the HTTP adapters. */
export function provideInfrastructure(apiBaseUrl: string): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideHttpClient(),
    { provide: API_BASE_URL, useValue: apiBaseUrl },
    { provide: BookRepository, useClass: HttpBookRepository },
    { provide: CatalogRepository, useClass: HttpCatalogRepository },
  ]);
}
