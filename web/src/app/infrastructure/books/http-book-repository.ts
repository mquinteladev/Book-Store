import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Book, NewBook, StoreDetails } from '@domain/books/book';
import { BookQuery } from '@domain/books/book-query';
import { BookRepository } from '@domain/books/book-repository';
import { GenreCount } from '@domain/books/genre-count';
import { Page } from '@domain/common/page';
import { catchError, map, Observable, throwError, timeout } from 'rxjs';
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '../api-config';
import { toAppError } from '../errors/problem-details';
import { BookDto, GenreCountDto, PagedBooksDto } from './book.dto';
import {
  toAddBookRequest,
  toBook,
  toBookPage,
  toGenreCounts,
  toUpdateBookRequest,
} from './book.mapper';

/** `BookRepository` over the Book Store API. Every call fails with an `AppError`, never an `HttpErrorResponse`. */
@Injectable()
export class HttpBookRepository extends BookRepository {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly booksUrl = `${this.apiBaseUrl}/api/books`;

  override list(query: BookQuery): Observable<Page<Book>> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize)
      .set('sortBy', query.sortBy)
      .set('sortDirection', query.sortDirection);
    // "All genres" leaves the parameter out: the API rejects `genre=null`.
    if (query.genre !== null) {
      params = params.set('genre', query.genre);
    }
    return this.send(this.http.get<PagedBooksDto>(this.booksUrl, { params }), toBookPage);
  }

  override genreCounts(): Observable<GenreCount[]> {
    return this.send(this.http.get<GenreCountDto[]>(`${this.booksUrl}/genres`), toGenreCounts);
  }

  override add(book: NewBook): Observable<Book> {
    return this.send(this.http.post<BookDto>(this.booksUrl, toAddBookRequest(book)), toBook);
  }

  override update(id: string, details: StoreDetails): Observable<Book> {
    return this.send(
      this.http.put<BookDto>(this.bookUrl(id), toUpdateBookRequest(details)),
      toBook,
    );
  }

  override remove(id: string): Observable<void> {
    return this.send(this.http.delete<null>(this.bookUrl(id)), () => undefined);
  }

  private bookUrl(id: string): string {
    return `${this.booksUrl}/${encodeURIComponent(id)}`;
  }

  /** Time limit, mapping and error translation, the same for every call. */
  private send<Dto, Model>(
    request: Observable<Dto>,
    toModel: (dto: Dto) => Model,
  ): Observable<Model> {
    return request.pipe(
      timeout(REQUEST_TIMEOUT_MS),
      map(toModel),
      catchError((error: unknown) => throwError(() => toAppError(error, this.apiBaseUrl))),
    );
  }
}
