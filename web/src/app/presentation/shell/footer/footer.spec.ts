import { BookRepository } from '@domain/books/book-repository';
import { someBooks } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { render, screen } from '@testing-library/angular';
import { Footer } from './footer';

async function renderFooter(fake: FakeBookRepository) {
  const view = await render(Footer, { providers: [{ provide: BookRepository, useValue: fake }] });
  await view.fixture.whenStable();
  return () =>
    screen.getByRole('contentinfo').textContent?.replace('Book data from Open Library', '').trim();
}

describe('Footer', () => {
  it.each([
    [1, '1 book'],
    [12, '12 books'],
  ])('shows the count of %i loaded book(s) as "%s"', async (count, text) => {
    const footerCount = await renderFooter(new FakeBookRepository(someBooks(count)));

    expect(footerCount()).toBe(text);
  });

  it('shows no count while the list loads', async () => {
    const footerCount = await renderFooter(new FakeBookRepository(someBooks(3)).hold('list'));

    expect(footerCount()).toBe('');
  });

  it('shows no count when the list failed to load, so "0 books" never stands for "API down"', async () => {
    const fake = new FakeBookRepository(someBooks(3));
    fake.failing.list = { kind: 'network', message: "Can't reach the Book Store API." };
    const footerCount = await renderFooter(fake);

    expect(footerCount()).toBe('');
  });
});
