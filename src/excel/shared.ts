import JSZip from 'jszip';

export const STORE_HEADER = 'YAGUAR - TIGRE';

export type ExcelErrorKind = 'not-xlsx' | 'missing-sheet' | 'missing-store';

/** Typed failure shared by the reader and the patcher; `message` is a developer-facing description. */
export class ExcelError extends Error {
  readonly kind: ExcelErrorKind;
  constructor(kind: ExcelErrorKind, message: string) {
    super(message);
    this.name = 'ExcelError';
    this.kind = kind;
  }
}

export const decodeXml = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&');

export const attr = (tag: string, name: string): string | undefined => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return m ? decodeXml(m[1] ?? '') : undefined;
};

export function columnToIndex(col: string): number {
  let n = 0;
  for (const ch of col) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

export function indexToColumn(index: number): string {
  let s = '';
  for (let n = index; n > 0; n = Math.floor((n - 1) / 26)) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  }
  return s;
}

export async function readText(zip: JSZip, path: string): Promise<string> {
  const file = zip.file(path);
  if (!file) throw new ExcelError('not-xlsx', `El archivo no contiene ${path}`);
  return file.async('string');
}

/** Zip paths of the worksheets, in workbook order, resolved through workbook.xml and its rels. */
async function listSheetPaths(zip: JSZip): Promise<string[]> {
  const workbook = await readText(zip, 'xl/workbook.xml');
  const rels = await readText(zip, 'xl/_rels/workbook.xml.rels');
  const targets = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = attr(m[0], 'Id');
    const target = attr(m[0], 'Target');
    if (id && target) targets.set(id, target.startsWith('/') ? target.slice(1) : `xl/${target}`);
  }
  const paths: string[] = [];
  for (const m of workbook.matchAll(/<sheet\b[^>]*>/g)) {
    const rid = attr(m[0], 'r:id');
    const path = rid ? targets.get(rid) : undefined;
    if (path) paths.push(path);
  }
  return paths;
}

export async function readSharedStrings(zip: JSZip): Promise<string[]> {
  if (!zip.file('xl/sharedStrings.xml')) return [];
  const xml = await readText(zip, 'xl/sharedStrings.xml');
  const out: string[] = [];
  for (const si of xml.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)) {
    let text = '';
    for (const t of (si[1] ?? '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) text += decodeXml(t[1] ?? '');
    out.push(text);
  }
  return out;
}

/** A parsed cell: text for string cells, the raw `<v>` text for everything else. */
export interface Cell {
  col: number;
  kind: 'text' | 'number';
  value: string;
}

/** Parses one `<c …>…</c>` element; null when it has no usable value. */
export function parseCell(openTag: string, body: string, strings: string[]): Cell | null {
  const ref = attr(openTag, 'r');
  if (!ref) return null;
  const col = columnToIndex(ref.replace(/\d+/g, ''));
  const t = attr(openTag, 't');
  const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
  if (t === 's') {
    if (v === undefined) return null;
    const s = strings[Number(v)];
    return s === undefined ? null : { col, kind: 'text', value: s };
  }
  if (t === 'inlineStr') {
    const text = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1] ?? '')).join('');
    return { col, kind: 'text', value: text };
  }
  if (v === undefined) return null;
  if (t === 'str') return { col, kind: 'text', value: decodeXml(v) };
  if (t === undefined || t === 'n') return { col, kind: 'number', value: v };
  return null;
}

/** Parses every cell of a row's inner XML. */
export function parseRowCells(inner: string, strings: string[]): Cell[] {
  const out: Cell[] = [];
  for (const c of inner.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const cell = parseCell(`<c${c[1] ?? ''}>`, c[2] ?? '', strings);
    if (cell) out.push(cell);
  }
  return out;
}

/** First column index of the block whose row-1 header equals STORE_HEADER, or undefined. */
function findStoreColumn(sheet: string, strings: string[]): number | undefined {
  const row1 = /<row r="1"(?=[\s/>])[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/.exec(sheet);
  if (row1?.[1]) {
    for (const c of parseRowCells(row1[1], strings)) {
      if (c.kind === 'text' && c.value.trim() === STORE_HEADER) return c.col;
    }
  }
  return undefined;
}

export interface SurveySheet {
  path: string;
  /** Column index of the first cell (price) of the store block. */
  storeCol: number;
  xml: string;
  strings: string[];
}

/** Finds the first sheet, in workbook order, whose row 1 has the STORE_HEADER block. */
export async function findSurveySheet(zip: JSZip): Promise<SurveySheet> {
  const strings = await readSharedStrings(zip);
  for (const path of await listSheetPaths(zip)) {
    if (!zip.file(path)) continue;
    const xml = await readText(zip, path);
    const storeCol = findStoreColumn(xml, strings);
    if (storeCol !== undefined) return { path, storeCol, xml, strings };
  }
  throw new ExcelError('missing-store', `No se encontró el bloque "${STORE_HEADER}" en ninguna hoja`);
}
