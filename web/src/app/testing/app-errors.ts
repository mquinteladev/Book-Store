import { AppError } from '@domain/common/app-error';

/** The failures the book specs make the fakes answer with. */
export const NETWORK_ERROR: AppError = {
  kind: 'network',
  message: "Can't reach the Book Store API.",
};
export const NOT_FOUND_ERROR: AppError = { kind: 'not-found', message: 'The book was not found.' };
export const DUPLICATE_ERROR: AppError = {
  kind: 'duplicate',
  message: 'This book is already in the store.',
};
