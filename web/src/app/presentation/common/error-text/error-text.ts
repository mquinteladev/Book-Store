import { AppError } from '@domain/common/app-error';

/**
 * The one place an `AppError` becomes the text a person reads (grid, dialogs, toasts). The infrastructure
 * mapper already wrote each message, including the "Reference: {id}" line of an unexpected error, so that line is
 * never added here. A validation error also lists its field messages, one per line. The text may contain line breaks:
 * render it inside `whitespace-pre-line`.
 */
export function errorText(error: AppError): string {
  switch (error.kind) {
    case 'validation':
      return [error.message, ...Object.values(error.fieldErrors).flat()].join('\n');
    case 'not-found':
    case 'duplicate':
    case 'catalog-unavailable':
    case 'too-many-requests':
    case 'network':
    case 'unexpected':
      return error.message;
    default:
      return unreachable(error);
  }
}

/** A new `AppError` kind fails to compile here until it has a text. */
function unreachable(error: never): never {
  throw new Error(`Unknown error: ${JSON.stringify(error)}`);
}
