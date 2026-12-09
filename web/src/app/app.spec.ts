import { reflectComponentType, Type } from '@angular/core';
import { render, screen, within } from '@testing-library/angular';
import { Body } from '@presentation/shell/body/body';
import { Footer } from '@presentation/shell/footer/footer';
import { Header } from '@presentation/shell/header/header';
import { App } from './app';

describe('App shell', () => {
  it('renders exactly header, body and footer as siblings, in that order', async () => {
    const { fixture } = await render(App);

    const root = fixture.nativeElement as HTMLElement;
    expect(Array.from(root.children, (child) => child.tagName.toLowerCase())).toEqual([
      'app-header',
      'app-body',
      'app-footer',
    ]);
  });

  it('gives each sibling its own landmark', async () => {
    const { fixture } = await render(App);
    const root = fixture.nativeElement as HTMLElement;

    const inside = (tag: string, landmark: HTMLElement) =>
      root.querySelector(tag)?.contains(landmark) ?? false;

    const banner = screen.getByRole('banner');
    expect(inside('app-header', banner)).toBe(true);
    expect(within(banner).getByRole('heading', { level: 1, name: 'Book Store' })).toBeTruthy();
    expect(inside('app-body', screen.getByRole('main'))).toBe(true);
    expect(inside('app-footer', screen.getByRole('contentinfo'))).toBe(true);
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
