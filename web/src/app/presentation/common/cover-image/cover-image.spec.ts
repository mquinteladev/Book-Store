import { fireEvent, render, screen } from '@testing-library/angular';
import { COVER_PLACEHOLDER, CoverImage } from './cover-image';

const COVER = 'https://covers.openlibrary.org/b/id/1-M.jpg';

async function renderCover(src: string | null) {
  const view = await render(CoverImage, { inputs: { src, width: 40, height: 60 } });
  // alt="" gives the image the presentation role: it is decorative, the title sits next to it.
  const image = () => screen.getByRole('presentation') as HTMLImageElement;
  return { ...view, image };
}

describe('CoverImage', () => {
  it('shows the cover, decorative and at the given size', async () => {
    const { image } = await renderCover(COVER);

    expect(image().getAttribute('src')).toBe(COVER);
    expect(image().getAttribute('alt')).toBe('');
    expect(image().getAttribute('width')).toBe('40');
    expect(image().getAttribute('height')).toBe('60');
  });

  it('shows the placeholder when there is no cover', async () => {
    const { image } = await renderCover(null);

    expect(image().getAttribute('src')).toBe(COVER_PLACEHOLDER);
    expect(image().getAttribute('alt')).toBe('');
  });

  it('falls back to the placeholder when the cover fails to load', async () => {
    const { image, fixture } = await renderCover(COVER);

    fireEvent.error(image());
    await fixture.whenStable();

    expect(image().getAttribute('src')).toBe(COVER_PLACEHOLDER);
  });

  it('falls back to the placeholder when Open Library sends its 1×1 "no cover" image', async () => {
    const { image, fixture } = await renderCover(COVER);

    Object.defineProperty(image(), 'naturalWidth', { value: 1 });
    fireEvent.load(image());
    await fixture.whenStable();

    expect(image().getAttribute('src')).toBe(COVER_PLACEHOLDER);
  });

  it('keeps a cover that loaded at its real size', async () => {
    const { image, fixture } = await renderCover(COVER);

    Object.defineProperty(image(), 'naturalWidth', { value: 180 });
    fireEvent.load(image());
    await fixture.whenStable();

    expect(image().getAttribute('src')).toBe(COVER);
  });

  it('tries a new cover again after an earlier one failed', async () => {
    const { image, fixture } = await renderCover(COVER);
    fireEvent.error(image());
    await fixture.whenStable();

    const next = 'https://covers.openlibrary.org/b/id/2-M.jpg';
    fixture.componentRef.setInput('src', next);
    await fixture.whenStable();

    expect(image().getAttribute('src')).toBe(next);
  });
});
