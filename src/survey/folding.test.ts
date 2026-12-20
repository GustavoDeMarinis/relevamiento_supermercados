import { describe, expect, it } from 'vitest';
import { foldedGroups } from './folding';
import type { Group } from './groups';

const product = (row: number, category: string) => ({ row, category, code: String(row), name: `P${row}`, ean: '' });
const groups: Group[] = [
  { category: 'A', products: [product(3, 'A')] },
  { category: 'B', products: [product(4, 'B')] },
  { category: 'C', products: [product(5, 'C')] },
];

describe('foldedGroups', () => {
  it('folds only the completed categories', () => {
    expect(foldedGroups(groups, new Set(['B']), false)).toEqual([false, true, false]);
  });
  it('shows every product while searching', () => {
    expect(foldedGroups(groups, new Set(['A', 'B']), true)).toEqual([false, false, false]);
  });
  it('folds nothing when none is completed', () => {
    expect(foldedGroups(groups, new Set(), false)).toEqual([false, false, false]);
  });
});
