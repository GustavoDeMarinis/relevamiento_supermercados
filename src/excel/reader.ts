import JSZip from 'jszip';
import {
  ExcelError,
  findSurveySheet,
  parseRowCells,
  type Cell,
} from './shared';

export { ExcelError, type ExcelErrorKind } from './shared';

export interface Product {
  /** 1-based sheet row. */
  row: number;
  category: string;
  code: string;
  name: string;
  ean: string;
}

/** Values found in the store's I/J/K-style columns when the file was loaded. */
export interface RestoredValue {
  price: string;
  offer: boolean;
  photo: boolean;
}

export interface ParsedSurvey {
  products: Product[];
  /** Only rows that have at least one value. */
  values: Map<number, RestoredValue>;
  restoredCount: number;
}

const HEADER_SCAN_ROWS = 30;

/** Display text: trimmed, non-breaking spaces turned into spaces. */
const display = (c: Cell | undefined): string => (c ? c.value.replace(/ /g, ' ').trim() : '');

function indexRows(sheet: string, strings: string[]): Map<number, Map<number, Cell>> {
  const rows = new Map<number, Map<number, Cell>>();
  for (const m of sheet.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = /\sr="(\d+)"/.exec(m[1] ?? '');
    if (!r || !m[2]) continue;
    const cells = new Map<number, Cell>();
    for (const c of parseRowCells(m[2], strings)) cells.set(c.col, c);
    rows.set(Number(r[1]), cells);
  }
  return rows;
}

interface Header {
  row: number;
  category: number | undefined;
  code: number;
  name: number;
  ean: number;
}

function findHeader(rows: Map<number, Map<number, Cell>>): Header | null {
  for (let r = 1; r <= HEADER_SCAN_ROWS; r++) {
    const cells = rows.get(r);
    if (!cells) continue;
    const at: Record<string, number> = {};
    for (const c of cells.values()) {
      const text = display(c);
      if (c.kind === 'text' && !(text in at)) at[text] = c.col;
    }
    const code = at['# Artículo'];
    const name = at['Artículo'];
    const ean = at['EAN'];
    if (code !== undefined && name !== undefined && ean !== undefined) {
      return { row: r, category: at['Main Grupo'], code, name, ean };
    }
  }
  return null;
}

/** A numeric cell, or a text cell holding a plain number with a comma or dot decimal. */
function readPrice(cell: Cell | undefined): string {
  if (!cell) return '';
  let raw = cell.value;
  if (cell.kind === 'text') {
    raw = raw.trim();
    if (!/^\d+([.,]\d+)?$/.test(raw)) return '';
    raw = raw.replace(',', '.');
  }
  return Number.isFinite(Number(raw)) ? String(Number(raw)) : '';
}

/** Reads the products and any existing values of the surveyed store from an xlsx file. */
export async function readSurvey(input: ArrayBuffer | Uint8Array): Promise<ParsedSurvey> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(input);
  } catch {
    throw new ExcelError('not-xlsx', 'El archivo no es un .xlsx');
  }
  if (!zip.file('xl/workbook.xml')) throw new ExcelError('not-xlsx', 'El archivo no es un .xlsx');
  const { xml: sheet, strings, storeCol: priceCol } = await findSurveySheet(zip);
  const rows = indexRows(sheet, strings);
  const header = findHeader(rows);
  if (!header) throw new ExcelError('missing-sheet', 'No se encontró la fila de encabezados');

  const products: Product[] = [];
  const values = new Map<number, RestoredValue>();
  for (let row = header.row + 1; ; row++) {
    const cells = rows.get(row);
    const code = display(cells?.get(header.code));
    if (!cells || code === '') break;
    products.push({
      row,
      category: header.category === undefined ? '' : display(cells.get(header.category)),
      code,
      name: display(cells.get(header.name)),
      ean: display(cells.get(header.ean)),
    });
    const price = cells.get(priceCol);
    const offer = cells.get(priceCol + 1);
    const photo = cells.get(priceCol + 2);
    const value: RestoredValue = {
      price: readPrice(price),
      offer: offer?.kind === 'text' && offer.value.trim() === 'A',
      photo: photo?.kind === 'text' && photo.value.trim() === 'F',
    };
    if (value.price !== '' || value.offer || value.photo) values.set(row, value);
  }
  return { products, values, restoredCount: values.size };
}
