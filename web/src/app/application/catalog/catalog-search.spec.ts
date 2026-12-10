import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppError } from '@domain/common/app-error';
import { CatalogRepository } from '@domain/catalog/catalog-repository';
import { aCatalogResult, aCatalogSearchResult } from '@testing/catalog-result-builder';
import { FakeCatalogRepository } from '@testing/fake-catalog-repository';
import { CatalogSearch } from './catalog-search';

const UNAVAILABLE: AppError = {
  kind: 'catalog-unavailable',
  message: 'Open Library is unavailable right now. Please try again in a moment.',
};

describe('CatalogSearch', () => {
  let repository: FakeCatalogRepository;
  let injector: EnvironmentInjector;
  let search: CatalogSearch;

  beforeEach(() => {
    vi.useFakeTimers();
    repository = new FakeCatalogRepository().manual();
    TestBed.configureTestingModule({
      providers: [{ provide: CatalogRepository, useValue: repository }],
    });
    // Its own injector, as the dialog provides it, so a test can destroy it like closing the dialog.
    injector = createEnvironmentInjector([CatalogSearch], TestBed.inject(EnvironmentInjector));
    search = injector.get(CatalogSearch);
  });

  afterEach(() => {
    if (!injector.destroyed) {
      injector.destroy();
    }
    vi.useRealTimers();
  });

  /** After each intent: let Angular settle, then move the fake clock. */
  async function wait(ms: number): Promise<void> {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(ms);
  }

  async function type(term: string): Promise<void> {
    search.setTerm(term);
    await wait(0);
  }

  it('starts idle', () => {
    expect(search.status()).toBe('idle');
    expect(search.items()).toEqual([]);
  });

  it.each(['d', ' d ', '   '])('sends no request for %j and stays idle', async (term) => {
    await type(term);
    await wait(5_000);

    expect(repository.terms).toEqual([]);
    expect(search.status()).toBe('idle');
  });

  it('searches the trimmed term 400 ms after typing stops, and shows its results', async () => {
    const dune = aCatalogResult().withTitle('Dune').inStore().build();

    await type('  dune ');
    expect(search.status()).toBe('searching');
    await wait(399);
    expect(repository.terms).toEqual([]);
    await wait(1);
    expect(repository.terms).toEqual(['dune']);

    repository.pending[0].respond(aCatalogSearchResult([dune], 1243));
    await wait(0);

    expect(search.status()).toBe('results');
    expect(search.searchedTerm()).toBe('dune');
    expect(search.items()).toEqual([dune]);
    expect(search.totalFound()).toBe(1243);
  });

  it('sends one request for "du" → "dun" → "dune" typed within 400 ms', async () => {
    await type('du');
    await wait(200);
    await type('dun');
    await wait(200);
    await type('dune');
    await wait(400);

    expect(repository.terms).toEqual(['dune']);
  });

  it('sends one request for typing then Enter, at once', async () => {
    await type('dune');
    search.searchNow();
    await wait(0);
    expect(repository.terms).toEqual(['dune']);

    await wait(1_000);
    expect(repository.terms).toEqual(['dune']);
  });

  it('cancels a running search when the input is cut to 2 characters; its results never show', async () => {
    search.setTerm('dune');
    search.searchNow();
    await wait(0);

    await type('du');
    expect(repository.pending[0].cancelled).toBe(true);
    expect(search.status()).toBe('idle');

    repository.pending[0].respond(aCatalogSearchResult([aCatalogResult().build()]));
    await wait(0);
    expect(search.status()).toBe('idle');
    expect(search.items()).toEqual([]);
  });

  it('ignores an older search that answers after a newer one', async () => {
    const newer = aCatalogResult().withTitle('Dune Messiah').build();
    search.setTerm('dune');
    search.searchNow();
    await wait(0);
    search.setTerm('dune messiah');
    search.searchNow();
    await wait(0);

    repository.pending[1].respond(aCatalogSearchResult([newer]));
    repository.pending[0].respond(
      aCatalogSearchResult([aCatalogResult().withTitle('Dune').build()]),
    );
    await wait(0);

    expect(search.searchedTerm()).toBe('dune messiah');
    expect(search.items()).toEqual([newer]);
  });

  it('shows slow when still searching at 2 s, then the results', async () => {
    search.setTerm('dune');
    search.searchNow();
    await wait(1_999);
    expect(search.status()).toBe('searching');

    await wait(1);
    expect(search.status()).toBe('slow');

    repository.pending[0].respond(aCatalogSearchResult([aCatalogResult().build()]));
    await wait(0);
    expect(search.status()).toBe('results');
  });

  it('shows empty when nothing is found', async () => {
    search.setTerm('zzzz');
    search.searchNow();
    await wait(0);

    repository.pending[0].respond(aCatalogSearchResult([]));
    await wait(0);

    expect(search.status()).toBe('empty');
    expect(search.searchedTerm()).toBe('zzzz');
  });

  it('keeps working after a failed search: retry() repeats the same term', async () => {
    search.setTerm('dune');
    search.searchNow();
    await wait(0);
    repository.pending[0].fail(UNAVAILABLE);
    await wait(0);
    expect(search.status()).toBe('failed');
    expect(search.error()).toEqual(UNAVAILABLE);

    search.retry();
    await wait(0);
    expect(repository.terms).toEqual(['dune', 'dune']);
    expect(search.status()).toBe('searching');
    expect(search.error()).toBeNull();

    repository.pending[1].respond(aCatalogSearchResult([aCatalogResult().build()]));
    await wait(0);
    expect(search.status()).toBe('results');
  });

  it('unsubscribes the running search when destroyed (dialog closed), and a late answer changes nothing', async () => {
    search.setTerm('dune');
    search.searchNow();
    await wait(0);

    injector.destroy();
    expect(repository.pending[0].cancelled).toBe(true);

    repository.pending[0].respond(aCatalogSearchResult([aCatalogResult().build()]));
    await wait(5_000);
    expect(search.status()).toBe('searching');
  });
});
