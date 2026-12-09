import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { ErrorMessage, StateVariant } from './error-message';

async function renderState(inputs: {
  message: string;
  variant?: StateVariant;
  actionLabel?: string;
}) {
  const action = vi.fn();
  await render(ErrorMessage, { inputs, on: { action } });
  return { action };
}

describe('ErrorMessage', () => {
  it('error: shows the message as an alert with Try again, which emits when clicked', async () => {
    const { action } = await renderState({ message: "Can't reach the Book Store API." });

    expect(screen.getByRole('alert').textContent).toContain("Can't reach the Book Store API.");
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(action).toHaveBeenCalledTimes(1);
  });

  it('error: can name its action differently', async () => {
    await renderState({
      message: 'This book is already in the store.',
      actionLabel: 'Back to search',
    });

    expect(screen.getByRole('button', { name: 'Back to search' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('empty: shows its text and its action, which emits when clicked', async () => {
    const { action } = await renderState({
      message: 'No books in the store yet.',
      variant: 'empty',
      actionLabel: 'Add book',
    });

    expect(screen.getByText('No books in the store yet.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Add book' }));

    expect(action).toHaveBeenCalledTimes(1);
  });

  it('empty: shows no button when no action is given', async () => {
    await renderState({ message: 'No SciFi books yet.', variant: 'empty' });

    expect(screen.getByText('No SciFi books yet.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
