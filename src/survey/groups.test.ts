import { describe, expect, it } from 'vitest';
import type { Product } from '../excel/reader';
import { groupByCategory, isUngrouped } from './groups';

const prod = (row: number, category: string): Product => ({ row, category, code: String(row), name: `P${row}`, ean: '' });

describe('groupByCategory', () => {
  it('keeps Excel order with counts', () => {
    const g = groupByCategory([prod(3, 'ACEITES'), prod(4, 'ACEITES'), prod(5, 'AGUAS'), prod(6, 'ARROZ'), prod(7, 'ARROZ'), prod(8, 'ARROZ')]);
    expect(g.map((x) => [x.category, x.products.length])).toEqual([
      ['ACEITES', 2],
      ['AGUAS', 1],
      ['ARROZ', 3],
    ]);
    expect(isUngrouped(g)).toBe(false);
  });
  it('returns one ungrouped group when column A is empty everywhere', () => {
    const g = groupByCategory([prod(3, ''), prod(4, ' '), prod(5, '')]);
    expect(g).toHaveLength(1);
    expect(g[0]?.products).toHaveLength(3);
    expect(isUngrouped(g)).toBe(true);
  });
  it('keeps products without category in their own group when others have one', () => {
    const g = groupByCategory([prod(3, 'ACEITES'), prod(4, ''), prod(5, 'AGUAS')]);
    expect(g.map((x) => [x.category, x.products.length])).toEqual([
      ['ACEITES', 1],
      ['', 1],
      ['AGUAS', 1],
    ]);
    expect(isUngrouped(g)).toBe(false);
  });
  it('has no groups for no products', () => expect(groupByCategory([])).toEqual([]));
});
