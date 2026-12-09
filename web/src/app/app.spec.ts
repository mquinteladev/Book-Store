import { reflectComponentType, Type } from '@angular/core';
import { DeferBlockBehavior } from '@angular/core/testing';
import { BookRepository } from '@domain/books/book-repository';
import { someBooks } from '@testing/book-builder';
import { FakeBookRepository } from '@testing/fake-book-repository';
import { render, screen, within } from '@testing-library/angular';
import { Body } from '@presentation/shell/body/body';
import { Footer } from '@presentation/shell/footer/footer';
import { Header } from '@presentation/shell/header/header';
import { App } from './app';

function renderApp() {
  return render(App, {
    // Lets the deferred grid load as it does in the browser.
    deferBlockBehavior: DeferBlockBehavior.Playthrough,
    providers: [{ provide: BookRepository, useValue: new FakeBookRepository(someBooks(3)) }],
  });
}

describe('App shell', () => {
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
