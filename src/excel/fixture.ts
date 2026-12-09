// Dev/test only: builds a synthetic survey workbook shaped like the real `Consolidado` sheet.
import ExcelJS from 'exceljs';

export interface FixtureProduct {
  category: string;
  code: string;
  name: string;
  ean: string;
  price?: number;
  /** Price typed as text (e.g. `2992,18`); wins over `price` in the file. */
  priceText?: string;
  offer?: boolean;
  photo?: boolean;
}

export interface FixtureOptions {
  products?: FixtureProduct[];
  /** Write the products' price / offer / photo into the store block (a "Finalizado" file). */
  withValues?: boolean;
  /** Leave the `Consolidado` sheet out. */
  dropSheet?: boolean;
  /** Name of the survey sheet (default `Consolidado`). */
  sheetName?: string;
  /** Put a sheet without the store block before the survey sheet. */
  decoyFirst?: boolean;
  /** Text of the store header in row 1. */
  storeHeader?: string;
  /** First column (1-based) of the store block. */
  storeColumn?: number;
  /** Add a product row after one blank row, which the reader must not reach. */
  rowAfterGap?: boolean;
}

export const FIXTURE_PRODUCTS: FixtureProduct[] = [
  { category: 'ALMACEN', code: '1001', name: 'ACEITE GIRASOL SOL DORADO BTX1.5L', ean: '7790000000017', price: 5499.01, offer: true, photo: true },
  { category: 'ALMACEN', code: '1002', name: 'ARROZ LARGO FINO DON GRANO PQX1KG', ean: '7790000000024', price: 1319 },
  { category: 'GALLETITAS', code: '1003', name: 'GALLETITAS DULCES LA ABUELA SURTIDAS PQX500G', ean: '7790000000031' },
  { category: 'BEBIDAS', code: '1004', name: 'AGUA SIN GAS MONTAÑA BTX2L', ean: '7790000000048', price: 987.86, photo: true },
  { category: 'ALMACEN', code: '1005', name: 'CAFÉ MOLIDO LA TOSTADA INTENSO PQX1KG', ean: '7790000000055', offer: true },
  { category: 'ALMACEN', code: '1006', name: 'YERBA MATE CAMPO VERDE PQX500G', ean: '7790000000062' },
  { category: 'ALMACEN', code: '1007', name: 'FIDEOS TIRABUZÓN PASTA BUENA PQX500G', ean: '7790000000079', price: 1249.5, photo: true },
];

/** Rows 1-2 are headers, products start at row 3 like the real file. */
export async function buildFixture(options: FixtureOptions = {}): Promise<Uint8Array> {
  const products = options.products ?? FIXTURE_PRODUCTS;
  const first = options.storeColumn ?? 9;
  const wb = new ExcelJS.Workbook();
  if (options.decoyFirst) wb.addWorksheet('Otra').getCell('A1').value = 'sin bloque';
  wb.addWorksheet('MM').getCell('A1').value = 'otra hoja';
  if (!options.dropSheet) {
    const ws = wb.addWorksheet(options.sheetName ?? 'Consolidado');
    ws.getCell(1, 6).value = 'OTRA TIENDA';
    ws.getCell(1, first).value = options.storeHeader ?? 'YAGUAR - TIGRE';
    ws.mergeCells(1, first, 1, first + 2);
    ['Main Grupo', 'Grupo', '# Artículo', 'Artículo', 'EAN'].forEach((h, i) => (ws.getCell(2, i + 1).value = h));
    ['PRECIO ', 'OFERTA LETRA A', 'FOTO'].forEach((h, i) => (ws.getCell(2, first + i).value = h));
    products.forEach((p, i) => {
      const r = i + 3;
      ws.getCell(r, 1).value = p.category;
      ws.getCell(r, 2).value = 'GRUPO';
      ws.getCell(r, 3).value = Number(p.code);
      ws.getCell(r, 4).value = p.name;
      ws.getCell(r, 5).value = Number(p.ean);
      if (options.withValues) {
        if (p.priceText !== undefined) ws.getCell(r, first).value = p.priceText;
        else if (p.price !== undefined) ws.getCell(r, first).value = p.price;
        if (p.offer) ws.getCell(r, first + 1).value = 'A';
        if (p.photo) ws.getCell(r, first + 2).value = 'F';
      }
    });
    if (options.rowAfterGap) {
      const r = products.length + 4;
      ws.getCell(r, 3).value = 9999;
      ws.getCell(r, 4).value = 'DESPUES DEL HUECO';
      ws.getCell(r, 5).value = 7790000009999;
    }
  }
  return new Uint8Array(await wb.xlsx.writeBuffer());
}
