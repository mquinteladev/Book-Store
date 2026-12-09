import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { CatalogSearchResult } from '@domain/catalog/catalog-result';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../api-config';
import { callApi } from '../call-api';
import { CatalogSearchResultDto } from './catalog-result.dto';
import { toCatalogSearchResult } from './catalog.mapper';

/** `CatalogRepository` over the Book Store API, which calls Open Library. The browser never calls Open Library. */
@Injectable()
export class HttpCatalogRepository extends CatalogRepository {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  override search(term: string): Observable<CatalogSearchResult> {
    const params = new HttpParams().set('q', term.trim());
    return callApi(
      this.http.get<CatalogSearchResultDto>(`${this.apiBaseUrl}/api/catalog/search`, { params }),
      toCatalogSearchResult,
      this.apiBaseUrl,
    );
  }
}
