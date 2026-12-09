import { BookRepository } from '@domain/books/book-repository';
import { GENRES } from '@domain/books/genre';
import { aBook } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Header } from './header';

async function openGenreFilter(fake: FakeBookRepository) {
  const { fixture } = await render(Header, {
    providers: [{ provide: BookRepository, useValue: fake }],
  });
  await fixture.whenStable();
  await userEvent.click(screen.getByRole('combobox', { name: 'Genre' }));
  return (await screen.findAllByRole('option')).map((option) => option.textContent?.trim());
}

describe('Header', () => {
  it('offers "All genres" and the 8 genres in API order, with their counts', async () => {
    const options = await openGenreFilter(
      new FakeBookRepository([
        aBook().withGenre('SciFi').build(),
        aBook().withGenre('SciFi').build(),
        aBook().withGenre('History').build(),
      ]),
    );

    expect(options).toEqual([
      'All genres',
      'Fiction (0)',
      'SciFi (2)',
      'Fantasy (0)',
      'Mystery (0)',
      'Biography (0)',
      'NonFiction (0)',
      'Children (0)',
      'History (1)',
    ]);
    expect(screen.queryByText('Counts unavailable right now.')).toBeNull();
  });

  it('offers the genres without counts while the counts load', async () => {
    const options = await openGenreFilter(new FakeBookRepository().hold('genreCounts'));

    expect(options).toEqual(['All genres', ...GENRES]);
    expect(screen.queryByText('Counts unavailable right now.')).toBeNull();
  });

  it('still offers every genre when the counts fail, and says the counts are unavailable', async () => {
    const fake = new FakeBookRepository();
    fake.failing.genreCounts = { kind: 'network', message: "Can't reach the Book Store API." };
    const options = await openGenreFilter(fake);

    expect(options).toEqual(['All genres', ...GENRES]);
    expect(screen.getByText('Counts unavailable right now.')).toBeTruthy();
  });
});
