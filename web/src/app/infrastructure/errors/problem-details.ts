import { HttpErrorResponse } from '@angular/common/http';
import { AppError } from '@domain/common/app-error';
import { TimeoutError } from 'rxjs';

/** The RFC 9457 body the API sends with every error, plus its correlation id. */
interface ProblemDetails {
  title?: unknown;
  detail?: unknown;
  errors?: unknown;
  correlationId?: unknown;
}

const ERROR_MESSAGES = {
  network: (apiBaseUrl: string) =>
    `Can't reach the Book Store API at ${apiBaseUrl}. Check that it's running, then try again.`,
  invalid: 'The request was not accepted. Please check the values and try again.',
  notFound: 'This book no longer exists. It may have been deleted.',
  duplicate: 'This book is already in the store.',
  catalogUnavailable: 'Open Library is unavailable right now. Please try again in a moment.',
  tooManyRequests: 'Too many requests in a short time. Please wait a minute, then try again.',
  unexpected: 'Something went wrong. Please try again.',
} as const;

/**
 * Turns anything a repository call can fail with into an `AppError`: an HTTP error response, a timeout, or a response
 * the mapper could not read. Never throws, whatever the body is (an HTML page from a proxy falls back to the status).
 */
export function toAppError(error: unknown, apiBaseUrl: string): AppError {
  if (error instanceof TimeoutError) {
    return { kind: 'network', message: ERROR_MESSAGES.network(apiBaseUrl) };
  }
  if (!(error instanceof HttpErrorResponse)) {
    return { kind: 'unexpected', message: ERROR_MESSAGES.unexpected, correlationId: null };
  }

  const problem: ProblemDetails = isObject(error.error) ? error.error : {};
  switch (error.status) {
    case 0:
      return { kind: 'network', message: ERROR_MESSAGES.network(apiBaseUrl) };
    case 400: {
      const fieldErrors = readFieldErrors(problem.errors);
      if (fieldErrors) {
        return {
          kind: 'validation',
          message: text(problem.title) ?? ERROR_MESSAGES.invalid,
          fieldErrors,
        };
      }
      return {
        kind: 'validation',
        message: text(problem.detail) ?? text(problem.title) ?? ERROR_MESSAGES.invalid,
        fieldErrors: {},
      };
    }
    case 404:
      return { kind: 'not-found', message: ERROR_MESSAGES.notFound };
    case 409:
      return { kind: 'duplicate', message: ERROR_MESSAGES.duplicate };
    case 429:
      return { kind: 'too-many-requests', message: ERROR_MESSAGES.tooManyRequests };
    case 503:
      return { kind: 'catalog-unavailable', message: ERROR_MESSAGES.catalogUnavailable };
    default: {
      const correlationId = text(problem.correlationId);
      return {
        kind: 'unexpected',
        message: correlationId
          ? `${ERROR_MESSAGES.unexpected}\nReference: ${correlationId}`
          : ERROR_MESSAGES.unexpected,
        correlationId,
      };
    }
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** The `errors` map keyed by camelCase field name, so keys match the form controls. `null` if there is none. */
function readFieldErrors(errors: unknown): Record<string, string[]> | null {
  if (!isObject(errors)) {
    return null;
  }
  const fieldErrors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(errors)) {
    if (Array.isArray(messages)) {
      const key = field.charAt(0).toLowerCase() + field.slice(1);
      fieldErrors[key] = messages.filter((m): m is string => typeof m === 'string');
    }
  }
  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null;
}
