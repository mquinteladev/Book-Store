import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  numberAttribute,
} from '@angular/core';

/** Shown when a book has no cover or its cover fails to load. Served from `public/`. */
export const COVER_PLACEHOLDER = 'cover-placeholder.svg';

/**
 * A book cover at a fixed size. Decorative (`alt=""`): the title always sits next to it, so a screen reader would
 * otherwise read it twice. Falls back to the placeholder when `src` is null or the image fails to load.
 * `max-w-none`: Tailwind's base `max-width: 100%` let a crowded table column squeeze the cover to a few pixels.
 */
@Component({
  selector: 'app-cover-image',
  templateUrl: './cover-image.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoverImage {
  readonly src = input.required<string | null>();
  readonly width = input.required({ transform: numberAttribute });
  readonly height = input.required({ transform: numberAttribute });

  /** Resets whenever `src` changes, so a new cover gets its own chance to load. */
  private readonly failed = linkedSignal({ source: this.src, computation: () => false });

  protected readonly shownSrc = computed(() => {
    const src = this.src();
    return src && !this.failed() ? src : COVER_PLACEHOLDER;
  });

  /** Open Library answers a cover it doesn't have (common for ISBN covers) with a 1x1 image, not an error. */
  protected onLoad(event: Event): void {
    if ((event.target as HTMLImageElement).naturalWidth <= 1) this.failed.set(true);
  }

  protected onError(): void {
    this.failed.set(true);
  }
}
