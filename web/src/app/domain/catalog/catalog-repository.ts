import { Observable } from 'rxjs';
import { CatalogSearchResult } from './catalog-result';

/** Port: searching Open Library, always through the store's API. Calls fail with an `AppError`. */
export abstract class CatalogRepository {
  abstract search(term: string): Observable<CatalogSearchResult>;
}
