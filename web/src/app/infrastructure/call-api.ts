import { catchError, map, Observable, throwError, timeout } from 'rxjs';
import { REQUEST_TIMEOUT_MS } from './api-config';
import { toAppError } from './errors/problem-details';

/**
 * What every repository call goes through: the time limit, the DTO → model mapping, and the translation of any
 * failure into an `AppError`, so nothing past Infrastructure ever sees an `HttpErrorResponse`.
 */
export function callApi<Dto, Model>(
  request: Observable<Dto>,
  toModel: (dto: Dto) => Model,
  apiBaseUrl: string,
): Observable<Model> {
  return request.pipe(
    timeout(REQUEST_TIMEOUT_MS),
    map(toModel),
    catchError((error: unknown) => throwError(() => toAppError(error, apiBaseUrl))),
  );
}
