import JSZip from 'jszip';
import { attr, columnToIndex, findSurveySheet, indexToColumn } from './shared';

export { STORE_HEADER } from './shared';

/** What the app writes for one product row of the surveyed store. */
export interface Edit {
  /** 1-based sheet row. */
  row: number;
  /** A number writes it, null empties the cell, undefined leaves the cell as it is. */
  price?: number | null;
  /** true writes `A`, false empties the cell, undefined leaves the cell as it is. */
  offer?: boolean;
  /** true writes `F`, false empties the cell, undefined leaves the cell as it is. */
  photo?: boolean;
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
    const specs: CellSpec[] = [];
    if (e.price !== undefined) {
      specs.push({ col: firstCol, value: e.price === null ? null : { inner: `<v>${String(e.price)}</v>` } });
    }
    if (e.offer !== undefined) {
      specs.push({ col: firstCol + 1, value: e.offer ? { t: 'inlineStr', inner: '<is><t>A</t></is>' } : null });
    }
    if (e.photo !== undefined) {
      specs.push({ col: firstCol + 2, value: e.photo ? { t: 'inlineStr', inner: '<is><t>F</t></is>' } : null });
    }
    if (typeof e.price === 'number' && !Number.isFinite(e.price)) throw new Error(`Precio inválido en la fila ${row}`);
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
 * the survey sheet, replacing only that sheet's XML inside the zip.
 */
export async function patchWorkbook(input: ArrayBuffer, edits: Edit[]): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(input);
  const { path: sheetPath, xml: sheet, storeCol: firstCol } = await findSurveySheet(zip);
  zip.file(sheetPath, patchSheet(sheet, firstCol, edits), { createFolders: false });
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
