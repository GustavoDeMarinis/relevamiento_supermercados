import { describe, expect, it } from 'vitest';
import { photoFileNames } from './photoName';

const p = (row: number, name: string) => ({ row, name, code: String(row) });

describe('photoFileNames', () => {
  it('replaces invalid characters and trims non-breaking spaces', () => {
    const m = photoFileNames([p(3, 'ALIM CARN/POLL X3K'), p(4, 'A\\B:C*D?E"F<G>H|I'), p(5, ' SODA 2L ')]);
    expect(m.get(3)).toBe('ALIM CARN-POLL X3K.jpg');
    expect(m.get(4)).toBe('A-B-C-D-E-F-G-H-I.jpg');
    expect(m.get(5)).toBe('SODA 2L.jpg');
  });

  it('numbers duplicates from the second one', () => {
    const m = photoFileNames([p(3, 'LECHE'), p(4, 'LECHE'), p(5, 'LECHE'), p(6, 'PAN')]);
    expect([3, 4, 5, 6].map((r) => m.get(r))).toEqual(['LECHE.jpg', 'LECHE (2).jpg', 'LECHE (3).jpg', 'PAN.jpg']);
  });
});
