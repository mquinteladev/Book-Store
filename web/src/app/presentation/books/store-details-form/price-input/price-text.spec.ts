import { formatPrice, parsePrice } from './price-text';

describe('parsePrice', () => {
  it.each([
    ['19.99', 19.99],
    ['20', 20],
    ['0.01', 0.01],
    ['.99', 0.99],
    ['19.', 19],
    ['1500', 1500],
    ['1,500', 1500],
    ['10,000.34', 10_000.34],
    ['1,234,567.89', 1_234_567.89],
    ['$19.99', 19.99],
    ['$ 1,250.00', 1250],
    ['  24.50  ', 24.5],
    ['-5', -5],
    ['-$5.25', -5.25],
  ])('reads %j as %d', (text, value) => {
    expect(parsePrice(text)).toEqual({ kind: 'number', value });
  });

  // Extra decimals are kept for the decimals rule to report, not cut off.
  it.each([
    ['9.999', 9.999],
    ['0.001', 0.001],
    ['10.00034', 10.00034],
  ])('keeps the extra decimals of %j', (text, value) => {
    expect(parsePrice(text)).toEqual({ kind: 'number', value });
  });

  // European notation and other text that isn't a US price: refused, never guessed.
  it.each([
    '19,99',
    '9.999,34',
    '10.000,34',
    '1,23',
    '12,3456',
    '1,5000',
    ',99',
    '1,,000',
    '1.2.3',
    '1 000',
    'abc',
    '19.99 USD',
    '€19.99',
    '$',
    '-',
    '.',
  ])('refuses %j', (text) => {
    expect(parsePrice(text)).toEqual({ kind: 'invalid' });
  });

  it.each(['', '   '])('reads %j as empty', (text) => {
    expect(parsePrice(text)).toEqual({ kind: 'empty' });
  });
});

describe('formatPrice', () => {
  it.each([
    [19.99, '19.99'],
    [20, '20.00'],
    [1500, '1,500.00'],
    [10_000, '10,000.00'],
    [0.5, '0.50'],
    [0.001, '0.001'],
  ])('shows %d as %j', (value, text) => {
    expect(formatPrice(value)).toBe(text);
  });

  it.each([19.99, 1500, 10_000.34, 0.001, 9.999])(
    'formats %d as text that reads back the same',
    (value) => {
      expect(parsePrice(formatPrice(value))).toEqual({ kind: 'number', value });
    },
  );
});
