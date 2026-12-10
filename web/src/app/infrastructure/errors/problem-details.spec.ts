import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import problem404 from '@contracts/problem-404.json';
import problem409 from '@contracts/problem-409.json';
import problem503 from '@contracts/problem-503.json';
import validationProblem from '@contracts/validation-problem.json';
import { AppError } from '@domain/common/app-error';
import { firstValueFrom } from 'rxjs';
import { toAppError } from './problem-details';

const API = 'http://api.test';

describe('toAppError', () => {
  let http: HttpTestingController;
  let client: HttpClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  afterEach(() => http.verify());

  /** A real `HttpErrorResponse`, as HttpClient produces it for this answer, translated. */
  async function translate(
    answer: (request: ReturnType<HttpTestingController['expectOne']>) => void,
  ) {
    const failure = firstValueFrom(client.get(`${API}/anything`)).then(
      () => {
        throw new Error('expected the call to fail');
      },
      (error: unknown) => toAppError(error, API),
    );
    answer(http.expectOne(`${API}/anything`));
    return failure;
  }

  const withStatus =
    (status: number, body: object | string) =>
    (request: ReturnType<HttpTestingController['expectOne']>) =>
      request.flush(body, { status, statusText: 'Error' });

  it('reads the API validation problem (contract fixture) into field errors keyed like the form controls', async () => {
    const error = await translate(withStatus(400, validationProblem));

    expect(error).toEqual<AppError>({
      kind: 'validation',
      message: 'One or more validation errors occurred.',
      fieldErrors: {
        title: ["'Title' must not be empty."],
        price: ["'Price' must be greater than '0'."],
      },
    });
  });

  it('turns PascalCase field names into camelCase', async () => {
    const error = await translate(
      withStatus(400, { title: 'Invalid', errors: { PublishedYear: ['Too old.'] } }),
    );

    expect(error).toMatchObject({ fieldErrors: { publishedYear: ['Too old.'] } });
  });

  it('uses the detail of a 400 without field errors', async () => {
    const error = await translate(
      withStatus(400, { title: 'Bad Request', detail: 'Unknown sort column.' }),
    );

    expect(error).toEqual<AppError>({
      kind: 'validation',
      message: 'Unknown sort column.',
      fieldErrors: {},
    });
  });

  it.each<[string, (request: ReturnType<HttpTestingController['expectOne']>) => void, AppError]>([
    [
      '404 (contract fixture)',
      withStatus(404, problem404),
      { kind: 'not-found', message: 'This book no longer exists. It may have been deleted.' },
    ],
    [
      '409 (contract fixture)',
      withStatus(409, problem409),
      { kind: 'duplicate', message: 'This book is already in the store.' },
    ],
    [
      '503 (contract fixture)',
      withStatus(503, problem503),
      {
        kind: 'catalog-unavailable',
        message: 'Open Library is unavailable right now. Please try again in a moment.',
      },
    ],
    [
      '429 (rate limit)',
      withStatus(429, { title: 'Too Many Requests', status: 429 }),
      {
        kind: 'too-many-requests',
        message: 'Too many requests in a short time. Please wait a minute, then try again.',
      },
    ],
    [
      'status 0 (API not running, or CORS)',
      (request) => request.error(new ProgressEvent('error')),
      {
        kind: 'network',
        message: `Can't reach the Book Store API at ${API}. Check that it's running, then try again.`,
      },
    ],
    [
      '500 with a correlation id',
      withStatus(500, { title: 'Internal Server Error', status: 500, correlationId: 'corr-42' }),
      {
        kind: 'unexpected',
        message: 'Something went wrong. Please try again.\nReference: corr-42',
        correlationId: 'corr-42',
      },
    ],
    [
      '500 without a correlation id',
      withStatus(500, { title: 'Internal Server Error', status: 500 }),
      {
        kind: 'unexpected',
        message: 'Something went wrong. Please try again.',
        correlationId: null,
      },
    ],
  ])('%s → the right kind and message', async (_, answer, expected) => {
    expect(await translate(answer)).toEqual(expected);
  });

  it.each<[number, AppError['kind']]>([
    [400, 'validation'],
    [404, 'not-found'],
    [502, 'unexpected'],
  ])(
    'an HTML error page with status %i falls back to the status (%s), without throwing',
    async (status, kind) => {
      const html = '<html><body><h1>Bad Gateway</h1></body></html>';

      const error = await translate(withStatus(status, html));

      expect(error.kind).toBe(kind);
      expect(error.message).not.toContain('<');
    },
  );

  it('reports anything that is not an HTTP error as unexpected', () => {
    expect(toAppError(new Error('mapper failed'), API)).toEqual<AppError>({
      kind: 'unexpected',
      message: 'Something went wrong. Please try again.',
      correlationId: null,
    });
  });
});
