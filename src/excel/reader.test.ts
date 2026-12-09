import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import JSZip from 'jszip';
import { patchWorkbook } from './patcher';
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

  it('finds the store block on a sheet with any name, even after another sheet', async () => {
    const r = await readSurvey(await buildFixture({ withValues: true, sheetName: 'MM DIC 02', decoyFirst: true }));
    expect(r.products).toHaveLength(FIXTURE_PRODUCTS.length);
    expect(r.values.get(3)).toEqual({ price: '5499.01', offer: true, photo: true });
  });

  it('restores prices typed as text with a comma or dot, and ignores other text', async () => {
    const products = [
      { category: 'X', code: '1', name: 'A', ean: '1', priceText: '2992,18' },
      { category: 'X', code: '2', name: 'B', ean: '2', priceText: '4104.91' },
      { category: 'X', code: '3', name: 'C', ean: '3', priceText: '2299' },
      { category: 'X', code: '4', name: 'D', ean: '4', priceText: 'abc' },
      { category: 'X', code: '5', name: 'E', ean: '5', priceText: '12,3,4' },
    ];
    const r = await readSurvey(await buildFixture({ products, withValues: true }));
    expect(r.values.get(3)?.price).toBe('2992.18');
    expect(r.values.get(4)?.price).toBe('4104.91');
    expect(r.values.get(5)?.price).toBe('2299');
    expect(r.values.has(6)).toBe(false);
    expect(r.values.has(7)).toBe(false);
  });

  it('rejects a file without any store block, or not an xlsx', async () => {
    for (const opts of [{ dropSheet: true }, { storeHeader: 'OTRA TIENDA 2' }]) {
      try {
        await readSurvey(await buildFixture(opts));
        expect.unreachable();
      } catch (e) {
        expect(e).toBeInstanceOf(ExcelError);
        expect((e as ExcelError).kind).toBe('missing-store');
        expect((e as ExcelError).message).toBe('No se encontró el bloque "YAGUAR - TIGRE" en ninguna hoja');
      }
    }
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

const REAL = resolve(import.meta.dirname, '../..', 'Tira Ofertas Yaguar TIGRE entrega lunes 13hs- parcial terminado.xlsx');

describe.skipIf(!existsSync(REAL))('real file (local only)', () => {
  it('loads 412 products in 60 categories and round-trips a patched row', async () => {
    const buf = readBuffer(REAL);
    const r = await readSurvey(buf);
    expect(r.products).toHaveLength(412);
    expect(new Set(r.products.map((p) => p.category)).size).toBe(60);
    expect(r.restoredCount).toBeGreaterThan(0);
    const row = r.products[0]!.row;
    const out = await patchWorkbook(buf, [{ row, price: 123.45, offer: true, photo: true }]);
    const a = await JSZip.loadAsync(buf);
    const b = await JSZip.loadAsync(out);
    expect(Object.keys(b.files)).toEqual(Object.keys(a.files));
    let changed = 0;
    for (const name of Object.keys(a.files)) {
      if (a.files[name]!.dir) continue;
      const x = await a.file(name)!.async('uint8array');
      const y = await b.file(name)!.async('uint8array');
      if (x.length !== y.length || x.some((v, i) => v !== y[i])) changed++;
    }
    expect(changed).toBe(1);
    const back = await readSurvey(out);
    expect(back.products).toHaveLength(412);
    expect(back.values.get(row)).toEqual({ price: '123.45', offer: true, photo: true });
    expect(back.restoredCount).toBe(r.values.has(row) ? r.restoredCount : r.restoredCount + 1);
  });
});
