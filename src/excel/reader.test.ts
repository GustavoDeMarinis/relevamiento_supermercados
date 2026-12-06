import { describe, expect, it } from 'vitest';
import { readSurvey, ExcelError } from './reader';
import { buildFixture, FIXTURE_PRODUCTS } from './fixture';
import { ENTRADA, SALIDA, readBuffer, samplesPresent } from './samples';

async function kindOf(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    return e instanceof ExcelError ? e.kind : `other: ${String(e)}`;
  }
  return undefined;
}

describe('readSurvey with a synthetic fixture', () => {
  it('reads the products, with no values for a blank file', async () => {
    const r = await readSurvey(await buildFixture());
    expect(r.products).toHaveLength(FIXTURE_PRODUCTS.length);
    expect(r.products[0]).toEqual({
      row: 3,
      category: 'ALMACEN',
      code: '1001',
      name: 'ACEITE GIRASOL SOL DORADO BTX1.5L',
      ean: '7790000000017',
    });
    expect(r.values.size).toBe(0);
    expect(r.restoredCount).toBe(0);
  });

  it('restores price, offer and photo mark from a filled file', async () => {
    const r = await readSurvey(await buildFixture({ withValues: true }));
    expect(r.values.get(3)).toEqual({ price: '5499.01', offer: true, photo: true });
    expect(r.values.get(4)).toEqual({ price: '1319', offer: false, photo: false });
    expect(r.values.has(5)).toBe(false);
    expect(r.restoredCount).toBe(FIXTURE_PRODUCTS.filter((p) => p.price !== undefined || p.offer || p.photo).length);
  });

  it('finds the store block by its header text, wherever it is', async () => {
    const r = await readSurvey(await buildFixture({ withValues: true, storeColumn: 12 }));
    expect(r.values.get(3)).toEqual({ price: '5499.01', offer: true, photo: true });
  });

  it('stops at the first row without # Artículo', async () => {
    const r = await readSurvey(await buildFixture({ rowAfterGap: true }));
    expect(r.products).toHaveLength(FIXTURE_PRODUCTS.length);
  });

  it('rejects a file without the sheet, without the store header, or not an xlsx', async () => {
    expect(await kindOf(readSurvey(await buildFixture({ dropSheet: true })))).toBe('missing-sheet');
    expect(await kindOf(readSurvey(await buildFixture({ storeHeader: 'OTRA TIENDA 2' })))).toBe('missing-store');
    expect(await kindOf(readSurvey(new TextEncoder().encode('hola')))).toBe('not-xlsx');
  });
});

describe.skipIf(!samplesPresent)('readSurvey with the sample files', () => {
  it('reads Excel Entrada: 421 products in 57 categories, no values', async () => {
    const r = await readSurvey(readBuffer(ENTRADA));
    expect(r.products).toHaveLength(421);
    expect(new Set(r.products.map((p) => p.category)).size).toBe(57);
    expect(r.values.size).toBe(0);
  });

  it('reads Excel Salida: 176 prices, 28 offers, 52 F (J423 is not an offer)', async () => {
    const r = await readSurvey(readBuffer(SALIDA));
    const v = [...r.values.values()];
    expect(v.filter((x) => x.price !== '')).toHaveLength(176);
    expect(v.filter((x) => x.offer)).toHaveLength(28);
    expect(v.filter((x) => x.photo)).toHaveLength(52);
    expect(r.values.get(423)?.offer ?? false).toBe(false);
  });
});
