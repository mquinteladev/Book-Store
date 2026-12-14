import { ComponentFixture } from '@angular/core/testing';
import { FormGroupDirective } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { Genre } from '@domain/books/genre';
import { configure, screen, waitFor, within } from '@testing-library/angular';
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';

/**
 * For specs that open the book dialogs, which bring PrimeNG's dialog, list and form styles into jsdom:
 * - `getComputedStyle` gets slow (over a second after each DOM change), and Testing Library calls it on every element
 *   it checks for visibility or pointer events. So role queries skip the visibility check, and `user` skips the
 *   pointer-events check. Queries stay by role and label.
 * - jsdom's selector engine throws inside `getComputedStyle` on the listbox's `li:nth-child(even of …)` rule (a
 *   re-entrant style lookup). Such a lookup falls back to the body's style, so it reads as visible.
 * - Even so, a test that walks through both steps takes 2–5 s in jsdom, more while other spec files run in parallel,
 *   so these specs, and any spec that renders the whole shell, get a 20 s test timeout instead of 5 s: pass `SLOW_SPEC_OPTIONS` to their top `describe`.
 *   (It has to be there: Vitest fixes each test's timeout when it collects the test, so `vi.setConfig` in a hook is too late.)
 */
export const SLOW_SPEC_OPTIONS = { timeout: 20_000 } as const;

export function useDialogFriendlyQueries(): void {
  // Applied by the next `render`.
  beforeAll(() => {
    configure({ dom: { defaultHidden: true } });
  });
  afterAll(() => {
    configure({ dom: { defaultHidden: false } });
  });

  beforeEach(() => {
    const original = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      try {
        return original(element, pseudo);
      } catch {
        return original(document.body);
      }
    });
  });
  afterEach(() => vi.restoreAllMocks());
}

/** `userEvent` without the pointer-events check (see `useDialogFriendlyQueries`). */
export const user = userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });

/** What a test enters in the store details form; `null` clears a field. */
export interface StoreDetailsInput {
  genre?: Genre | null;
  price?: number | null;
  stock?: number | null;
  description?: string;
}

/**
 * Fills the store details form through its controls: Stock's `p-inputNumber` can't be typed into in jsdom, so values
 * are set on the form control, as a user's typing would end. Price is a plain text input: specs about what a user
 * types there type into it.
 */
export async function fillStoreDetails(
  fixture: ComponentFixture<unknown>,
  values: StoreDetailsInput,
): Promise<void> {
  const { form } = fixture.debugElement
    .query(By.directive(FormGroupDirective))
    .injector.get(FormGroupDirective);
  for (const [field, value] of Object.entries(values)) {
    const control = form.get(field);
    control?.setValue(value);
    control?.markAsDirty();
  }
  await fixture.whenStable();
}

/**
 * The open dialog whose title matches `title`. Its name is read from `aria-labelledby` directly: jsdom can fail to
 * compute styles while a PrimeNG dialog is open, which a by-name role query needs. `p-confirmDialog` is an
 * `alertdialog`; PrimeNG also puts that role on an unnamed wrapper, which the title skips.
 */
export function dialog(
  title: string | RegExp,
  role: 'dialog' | 'alertdialog' = 'dialog',
): HTMLElement {
  const found = screen.getAllByRole(role).find((element) => {
    const labelId = element.getAttribute('aria-labelledby') ?? '';
    const name = document.getElementById(labelId)?.textContent?.trim() ?? '';
    return typeof title === 'string' ? name === title : title.test(name);
  });
  if (!found) throw new Error(`No open dialog is named ${String(title)}.`);
  return found;
}

/** Step 1 of the add dialog: searches for `term` (Enter, no typing pause) and picks the result titled `title`. */
export async function chooseCatalogResult(term: string, title: string): Promise<void> {
  const step1 = dialog(/1 of 2/);
  await user.type(
    within(step1).getByRole('textbox', { name: 'Search Open Library' }),
    `${term}{Enter}`,
  );
  await user.click(
    await within(step1).findByRole('option', { name: (name) => name.startsWith(`${title},`) }),
  );
}

/** Step 1 → 2: searches, picks `title` and presses Next. */
export async function goToStoreDetails(term: string, title: string): Promise<void> {
  await chooseCatalogResult(term, title);
  await user.click(within(dialog(/1 of 2/)).getByRole('button', { name: 'Next' }));
  await waitFor(() => dialog(/2 of 2/));
}
