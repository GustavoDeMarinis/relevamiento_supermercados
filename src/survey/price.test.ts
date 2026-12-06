import { describe, expect, it } from 'vitest';
import { normalizePrice } from './price';

describe('normalizePrice', () => {
  it.each([
    ['3739,91', '3739.91'],
    ['12,345', '12.34'],
    ['1.2.3', '1.23'],
    ['abc', ''],
    ['3699', '3699'],
    ['', ''],
    ['5.', '5.'],
    ['-12a', '12'],
  ])('%s -> %s', (input, want) => {
    expect(normalizePrice(input)).toBe(want);
  });
});
