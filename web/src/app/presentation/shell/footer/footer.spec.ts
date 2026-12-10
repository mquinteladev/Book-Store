import { TestBed } from '@angular/core/testing';
import { BookListStore } from '@application/books/book-list.store';
import { BookRepository } from '@domain/books/book-repository';
import { someBooks } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { render, screen } from '@testing-library/angular';
import { Footer } from './footer';
import { NETWORK_ERROR } from '@testing/app-errors';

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
    [1243, '1,243 books'],
  ])('shows the count of %i loaded book(s) as "%s"', async (count, text) => {
    const footerCount = await renderFooter(new FakeBookRepository(someBooks(count)));

    expect(footerCount()).toBe(text);
  });

  it.each([
    [1, '1 SciFi book'],
    [3, '3 SciFi books'],
  ])('names the selected genre: %i book(s) as "%s"', async (count, text) => {
    const fake = new FakeBookRepository([
      ...someBooks(count, (book) => book.withGenre('SciFi')),
      ...someBooks(2, (book) => book.withGenre('History')),
    ]);
    const footerCount = await renderFooter(fake);

    TestBed.inject(BookListStore).selectGenre('SciFi');
    TestBed.tick();

    expect(footerCount()).toBe(text);
  });

  it('shows no count while the list loads', async () => {
    const footerCount = await renderFooter(new FakeBookRepository(someBooks(3)).hold('list'));

    expect(footerCount()).toBe('');
  });

  it('shows no count when the list failed to load, so "0 books" never stands for "API down"', async () => {
    const fake = new FakeBookRepository(someBooks(3));
    fake.failing.list = NETWORK_ERROR;
    const footerCount = await renderFooter(fake);

    expect(footerCount()).toBe('');
  });
});
