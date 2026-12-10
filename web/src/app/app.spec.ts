import { reflectComponentType, Type } from '@angular/core';
import { DeferBlockBehavior } from '@angular/core/testing';
import { BookRepository } from '@domain/books/book-repository';
import { someBooks } from '@testing/book-builder';
import { SLOW_SPEC_OPTIONS } from '@testing/book-dialogs';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Body } from '@presentation/shell/body/body';
import { Footer } from '@presentation/shell/footer/footer';
import { Header } from '@presentation/shell/header/header';
import { App } from './app';

function renderApp(fake = new FakeBookRepository(someBooks(3))) {
  return render(App, {
    // Lets the deferred grid load as it does in the browser.
    deferBlockBehavior: DeferBlockBehavior.Playthrough,
    providers: [{ provide: BookRepository, useValue: fake }],
  });
}

/** Opens the Header's genre filter and picks the option named `name`. */
async function chooseGenre(name: string) {
  await userEvent.click(screen.getByRole('combobox', { name: 'Genre' }));
  await userEvent.click(await screen.findByRole('option', { name }));
}

/** The genre cell of every data row in the grid (columns: Cover, Title, Author, Year, Genre). */
function shownGenres(): string[] {
  return screen
    .getAllByRole('row')
    .map((row) => within(row).queryAllByRole('cell')[4]?.textContent?.trim())
    .filter((genre): genre is string => genre !== undefined);
}

describe('App shell', SLOW_SPEC_OPTIONS, () => {
  it('renders exactly header, body and footer as siblings, in that order', async () => {
    const { fixture } = await renderApp();

    const root = fixture.nativeElement as HTMLElement;
    expect(Array.from(root.children, (child) => child.tagName.toLowerCase())).toEqual([
      'app-header',
      'app-body',
      'app-footer',
    ]);
  });

  it('gives each sibling its own landmark', async () => {
    const { fixture } = await renderApp();
    const root = fixture.nativeElement as HTMLElement;

    const inside = (tag: string, landmark: HTMLElement) =>
      root.querySelector(tag)?.contains(landmark) ?? false;

    const banner = screen.getByRole('banner');
    expect(inside('app-header', banner)).toBe(true);
    expect(within(banner).getByRole('heading', { level: 1, name: 'Book Store' })).toBeTruthy();
    expect(inside('app-body', screen.getByRole('main'))).toBe(true);
    expect(inside('app-footer', screen.getByRole('contentinfo'))).toBe(true);
  });

  it('shows the grid inside the body', async () => {
    const { fixture } = await renderApp();
    const body = (fixture.nativeElement as HTMLElement).querySelector('app-body');

    // The grid is deferred (its own chunk), so it appears a moment after the shell.
    expect(body?.contains(await screen.findByRole('table'))).toBe(true);
    expect(body?.contains(screen.getByRole('heading', { level: 2, name: 'Books' }))).toBe(true);
  });

  it('shows the genre filter inside the header', async () => {
    const { fixture } = await renderApp();
    const header = (fixture.nativeElement as HTMLElement).querySelector('app-header');

    expect(header?.contains(screen.getByRole('combobox', { name: 'Genre' }))).toBe(true);
  });

  it('filters the Body from the Header, back on page 1, and the Footer counts the genre', async () => {
    const fake = new FakeBookRepository([
      ...someBooks(12, (book) => book.withGenre('SciFi')),
      ...someBooks(13, (book) => book.withGenre('History')),
    ]);
    const { fixture } = await renderApp(fake);
    await userEvent.click(await screen.findByRole('button', { name: '2' }));
    await waitFor(() => expect(screen.getByText('11–20 of 25')).toBeTruthy());

    await chooseGenre('SciFi (12)');
    await fixture.whenStable();

    await waitFor(() => expect(screen.getByText('1–10 of 12')).toBeTruthy());
    expect(fake.lastQuery()).toMatchObject({ genre: 'SciFi', page: 1 });
    expect(new Set(shownGenres())).toEqual(new Set(['SciFi']));
    expect(screen.getByRole('contentinfo').textContent).toContain('12 SciFi books');
  });

  it('resets the Header to "All genres" when Body shows all genres after an empty one', async () => {
    const fake = new FakeBookRepository(someBooks(3, (book) => book.withGenre('SciFi')));
    const { fixture } = await renderApp(fake);
    await screen.findByRole('table');

    await chooseGenre('Mystery (0)');
    expect(await screen.findByText('No Mystery books yet.')).toBeTruthy();
    await userEvent.click(await screen.findByRole('button', { name: 'Show all genres' }));
    await fixture.whenStable();

    await waitFor(() => expect(shownGenres()).toEqual(['SciFi', 'SciFi', 'SciFi']));
    expect(screen.getByRole('combobox', { name: 'Genre' }).textContent?.trim()).toBe('All genres');
    expect(fake.lastQuery()?.genre).toBeNull();
  });

  // Siblings share state through stores. An input or output here means data is passed through the root.
  it.each<[string, Type<unknown>]>([
    ['Header', Header],
    ['Body', Body],
    ['Footer', Footer],
  ])('%s has no inputs and no outputs', (_name, component) => {
    const mirror = reflectComponentType(component);

    expect(mirror?.inputs).toEqual([]);
    expect(mirror?.outputs).toEqual([]);
  });
});
