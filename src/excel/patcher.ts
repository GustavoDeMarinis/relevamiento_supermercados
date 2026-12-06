import JSZip from 'jszip';

/** What the app writes for one product row of the surveyed store. */
export interface Edit {
  /** 1-based sheet row. */
  row: number;
  price: number | null;
  offer: boolean;
  photo: boolean;
}

export const SHEET_NAME = 'Consolidado';
export const STORE_HEADER = 'YAGUAR - TIGRE';

const decodeXml = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&');

const attr = (tag: string, name: string): string | undefined => {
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

async function readText(zip: JSZip, path: string): Promise<string> {
  const file = zip.file(path);
  if (!file) throw new Error(`El archivo no contiene ${path}`);
  return file.async('string');
}

/** Resolves the zip path of the `Consolidado` sheet through workbook.xml and its rels. */
async function findSheetPath(zip: JSZip): Promise<string> {
  const workbook = await readText(zip, 'xl/workbook.xml');
  let rid: string | undefined;
  for (const m of workbook.matchAll(/<sheet\b[^>]*>/g)) {
    if (attr(m[0], 'name') === SHEET_NAME) rid = attr(m[0], 'r:id');
  }
  if (!rid) throw new Error(`No se encontró la hoja "${SHEET_NAME}"`);
  const rels = await readText(zip, 'xl/_rels/workbook.xml.rels');
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    if (attr(m[0], 'Id') === rid) {
      const target = attr(m[0], 'Target');
      if (!target) break;
      return target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    }
  }
  throw new Error(`No se encontró la relación ${rid} de la hoja "${SHEET_NAME}"`);
}

async function readSharedStrings(zip: JSZip): Promise<string[]> {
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

/** Returns the first column index of the block whose row-1 header equals STORE_HEADER. */
function findStoreColumn(sheet: string, strings: string[]): number {
  const row1 = /<row r="1"(?=[\s/>])[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/.exec(sheet);
  if (row1?.[1]) {
    for (const c of row1[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const tag = `<c${c[1] ?? ''}>`;
      const ref = attr(tag, 'r');
      if (!ref) continue;
      const body = c[2] ?? '';
      let text: string | undefined;
      const t = attr(tag, 't');
      if (t === 's') {
        const v = /<v>(\d+)<\/v>/.exec(body);
        if (v) text = strings[Number(v[1])];
      } else if (t === 'inlineStr') {
        text = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1] ?? '')).join('');
      }
      if (text !== undefined && text.trim() === STORE_HEADER) {
        return columnToIndex(ref.replace(/\d+/g, ''));
      }
    }
  }
  throw new Error(`No se encontró el bloque "${STORE_HEADER}" en la fila 1 de "${SHEET_NAME}"`);
}

interface CellSpec {
  col: number;
  /** Inner content of the cell and optional `t` attribute; null = leave the cell empty. */
  value: { t?: 'inlineStr'; inner: string } | null;
}

function buildCell(ref: string, style: string | undefined, spec: CellSpec): string {
  const s = style === undefined ? '' : ` s="${style}"`;
  if (!spec.value) return `<c r="${ref}"${s}/>`;
  const t = spec.value.t ? ` t="${spec.value.t}"` : '';
  return `<c r="${ref}"${s}${t}>${spec.value.inner}</c>`;
}

const CELL_RE = /<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g;

/** Applies the cell specs to one row's inner XML, keeping column order. */
function patchRowCells(inner: string, row: number, specs: CellSpec[]): string {
  const cells: { col: number; xml: string }[] = [];
  for (const m of inner.matchAll(CELL_RE)) {
    const ref = attr(m[0].slice(0, m[0].indexOf('>') + 1), 'r') ?? '';
    cells.push({ col: columnToIndex(ref.replace(/\d+/g, '')), xml: m[0] });
  }
  for (const spec of specs) {
    const ref = `${indexToColumn(spec.col)}${row}`;
    const idx = cells.findIndex((c) => c.col === spec.col);
    if (idx >= 0) {
      const old = cells[idx]!;
      const style = attr(old.xml.slice(0, old.xml.indexOf('>') + 1), 's');
      old.xml = buildCell(ref, style, spec);
    } else if (spec.value) {
      const at = cells.findIndex((c) => c.col > spec.col);
      const entry = { col: spec.col, xml: buildCell(ref, undefined, spec) };
      if (at < 0) cells.push(entry);
      else cells.splice(at, 0, entry);
    }
  }
  return cells.map((c) => c.xml).join('');
}

function patchSheet(sheet: string, firstCol: number, edits: Edit[]): string {
  const byRow = new Map<number, Edit>();
  for (const e of edits) byRow.set(e.row, e);
  let xml = sheet;
  for (const row of [...byRow.keys()].sort((a, b) => a - b)) {
    const e = byRow.get(row)!;
    const specs: CellSpec[] = [
      {
        col: firstCol,
        value: e.price === null ? null : { inner: `<v>${String(e.price)}</v>` },
      },
      {
        col: firstCol + 1,
        value: e.offer ? { t: 'inlineStr', inner: '<is><t>A</t></is>' } : null,
      },
      {
        col: firstCol + 2,
        value: e.photo ? { t: 'inlineStr', inner: '<is><t>F</t></is>' } : null,
      },
    ];
    if (e.price !== null && !Number.isFinite(e.price)) throw new Error(`Precio inválido en la fila ${row}`);
    const rowRe = new RegExp(`<row r="${row}"(?=[\\s/>])([^>]*?)(/>|>([\\s\\S]*?)</row>)`);
    const m = rowRe.exec(xml);
    if (m) {
      const attrs = m[1] ?? '';
      const newInner = patchRowCells(m[3] ?? '', row, specs);
      const replacement = newInner ? `<row r="${row}"${attrs}>${newInner}</row>` : m[0];
      xml = xml.slice(0, m.index) + replacement + xml.slice(m.index + m[0].length);
    } else {
      const newInner = patchRowCells('', row, specs);
      if (!newInner) continue;
      const newRow = `<row r="${row}">${newInner}</row>`;
      // Insert before the first later row, or at the end of sheetData.
      let insertAt = -1;
      for (const r of xml.matchAll(/<row r="(\d+)"(?=[\s/>])/g)) {
        if (Number(r[1]) > row) {
          insertAt = r.index;
          break;
        }
      }
      if (insertAt < 0) {
        insertAt = xml.indexOf('</sheetData>');
        if (insertAt < 0) {
          const empty = xml.indexOf('<sheetData/>');
          if (empty < 0) throw new Error('La hoja no tiene sheetData');
          xml = xml.slice(0, empty) + `<sheetData>${newRow}</sheetData>` + xml.slice(empty + '<sheetData/>'.length);
          continue;
        }
      }
      xml = xml.slice(0, insertAt) + newRow + xml.slice(insertAt);
    }
  }
  return xml;
}

/**
 * Writes price / offer / photo for the given rows into the surveyed store's block of
 * `Consolidado`, replacing only that sheet's XML inside the zip.
 */
export async function patchWorkbook(input: ArrayBuffer, edits: Edit[]): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(input);
  const sheetPath = await findSheetPath(zip);
  const sheet = await readText(zip, sheetPath);
  const strings = await readSharedStrings(zip);
  const firstCol = findStoreColumn(sheet, strings);
  zip.file(sheetPath, patchSheet(sheet, firstCol, edits), { createFolders: false });
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
