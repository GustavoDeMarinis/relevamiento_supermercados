import { describe, expect, it } from 'vitest';
import type { Product, RestoredValue } from '../excel/reader';
import type { Entries } from '../survey/store';
import { buildEdits } from './edits';

const products: Product[] = [3, 4, 5, 6].map((row) => ({ row, category: '', code: String(row), name: `P${row}`, ean: '' }));
const original = new Map<number, RestoredValue>([
  [3, { price: '100', offer: true, photo: true }],
  [4, { price: '2992.18', offer: false, photo: false }],
  [5, { price: '', offer: false, photo: true }],
]);

describe('buildEdits', () => {
  it('writes only the rows that differ from the loaded file, and only the cells that differ', () => {
    const entries: Entries = {
      3: { price: '100', offer: true, photo: 'missing' },
      4: { price: '2992.18', offer: true, photo: 'none' },
      5: { price: '', offer: false, photo: 'missing' },
    };
    expect(buildEdits(products, original, entries)).toEqual([{ row: 4, offer: true }]);
  });

  it('turns typed prices into numbers (comma included)', () => {
    const entries: Entries = {
      3: { price: '100', offer: true, photo: 'local' },
      4: { price: '2992.18', offer: false, photo: 'none' },
      6: { price: '3739,91', offer: false, photo: 'none' },
      5: { price: '12.5', offer: false, photo: 'local' },
    };
    expect(buildEdits(products, original, entries)).toEqual([
      { row: 5, price: 12.5 },
      { row: 6, price: 3739.91 },
    ]);
  });

  it('leaves out a text price that was not touched, even when its row changes', () => {
    const entries: Entries = { 4: { price: '2992.18', offer: false, photo: 'local' } };
    const edits = buildEdits(products, original, entries);
    expect(edits).toContainEqual({ row: 4, photo: true });
    expect(edits.find((e) => e.row === 4)?.price).toBeUndefined();
  });

  it('still writes F for a photo kept from a Finalizado whose image is gone', () => {
    const entries: Entries = { 6: { price: '', offer: false, photo: 'missing' } };
    expect(buildEdits(products, original, entries)).toContainEqual({ row: 6, photo: true });
  });

  it('writes empty cells for values the file had and she cleared', () => {
    const edits = buildEdits(products, original, {});
    expect(edits).toEqual([
      { row: 3, price: null, offer: false, photo: false },
      { row: 4, price: null },
      { row: 5, photo: false },
    ]);
  });
});
