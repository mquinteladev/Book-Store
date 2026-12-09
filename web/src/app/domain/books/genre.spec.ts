import { GENRES, parseGenre } from './genre';

describe('parseGenre', () => {
  it.each(GENRES)('accepts the exact API name %s', (genre) => {
    expect(parseGenre(genre)).toBe(genre);
  });

  it.each(['scifi', 'SCIFI', 'Poetry', '2', ''])('rejects %j', (value) => {
    expect(parseGenre(value)).toBeNull();
  });
});
