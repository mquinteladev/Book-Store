import { Observable } from 'rxjs';
import { Book, NewBook, StoreDetails } from './book';
import { BookQuery } from './book-query';
import { GenreCount } from './genre-count';
import { Page } from '../common/page';

/**
 * Port: the store's books. An abstract class rather than an interface, because it doubles as the Angular DI token
 * without any Angular import here. Calls fail with an `AppError`.
 */
export abstract class BookRepository {
  abstract list(query: BookQuery): Observable<Page<Book>>;
  abstract genreCounts(): Observable<GenreCount[]>;
  abstract add(book: NewBook): Observable<Book>;
  abstract update(id: string, details: StoreDetails): Observable<Book>;
  abstract remove(id: string): Observable<void>;
}
