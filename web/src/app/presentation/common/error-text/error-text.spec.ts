import { AppError } from '@domain/common/app-error';
import { errorText } from './error-text';

describe('errorText', () => {
  it('shows the message the infrastructure wrote', () => {
    const error: AppError = { kind: 'network', message: "Can't reach the Book Store API." };

    expect(errorText(error)).toBe("Can't reach the Book Store API.");
  });

  it('keeps the single "Reference" line of an unexpected error, never adding a second one', () => {
    const error: AppError = {
      kind: 'unexpected',
      message: 'Something went wrong. Please try again.\nReference: abc-123',
      correlationId: 'abc-123',
    };

    expect(errorText(error)).toBe('Something went wrong. Please try again.\nReference: abc-123');
  });

  it('lists the field messages of a validation error under its title', () => {
    const error: AppError = {
      kind: 'validation',
      message: 'One or more validation errors occurred.',
      fieldErrors: { price: ['Price must be greater than 0.'], stock: ['Stock is too high.'] },
    };

    expect(errorText(error)).toBe(
      'One or more validation errors occurred.\nPrice must be greater than 0.\nStock is too high.',
    );
  });
});
