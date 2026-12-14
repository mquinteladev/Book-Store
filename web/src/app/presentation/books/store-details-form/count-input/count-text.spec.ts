import { parseCount } from './count-text';

const valueOf = (text: string) => {
  const parsed = parseCount(text);
  return parsed.kind === 'number' ? parsed.value : parsed.kind;
};

describe('parseCount', () => {
  it.each([
    ['0', 0],
    ['2', 2],
    ['007', 7],
    ['1250', 1250],
    ['1,250', 1250],
    ['100,000', 100_000],
    ['1,000,000', 1_000_000],
    ['  12  ', 12],
    ['-3', -3],
    ['- 3', -3],
    ['-0', 0],
  ])('reads %j as %d', (text, value) => {
    expect(valueOf(text)).toBe(value);
  });

  it('reads "-0" as 0, not -0', () => {
    expect(Object.is(valueOf('-0'), 0)).toBe(true);
  });

  // A number box saved these as 25, 25, 12345 and 13. Refused, never guessed.
  it.each([
    '2,5',
    '2.5',
    '12.345',
    '1e3',
    '2.0',
    '1,25',
    '1,2345',
    ',100',
    '100,',
    '1,,000',
    '$5',
    '2 5',
    '+5',
    '--5',
    'abc',
    'Infinity',
    'NaN',
    '0x10',
    '١٢',
  ])('refuses %j', (text) => {
    expect(parseCount(text)).toEqual({ kind: 'invalid' });
  });

  it.each(['', '   '])('reads %j as empty', (text) => {
    expect(parseCount(text)).toEqual({ kind: 'empty' });
  });

  it('reads a very long number as more than any stock, not as a rounded or infinite text', () => {
    const parsed = parseCount('9'.repeat(400));
    expect(parsed.kind).toBe('number');
    expect(parsed.kind === 'number' && parsed.value > 100_000).toBe(true);
  });
});
