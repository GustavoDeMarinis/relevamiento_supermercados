import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ExcelJS from 'exceljs';
import type { Edit } from './patcher';

const root = resolve(import.meta.dirname, '../..');
export const ENTRADA = resolve(root, 'Excel Entrada.xlsx');
export const SALIDA = resolve(root, 'Excel Salida.xlsx');
export const samplesPresent = existsSync(ENTRADA) && existsSync(SALIDA);

export function readBuffer(path: string): ArrayBuffer {
  const b = readFileSync(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

export async function loadWorkbook(data: ArrayBuffer | Uint8Array): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);
  return wb;
}

/** Test/spike helper: builds the edits list from Salida's I/J/K cells (rows 3-423), skipping J423. */
export async function editsFromSalida(): Promise<Edit[]> {
  const wb = await loadWorkbook(readBuffer(SALIDA));
  const ws = wb.getWorksheet('Consolidado')!;
  const edits: Edit[] = [];
  for (let row = 3; row <= 423; row++) {
    const price = ws.getCell(`I${row}`).value;
    const offer = row === 423 ? null : ws.getCell(`J${row}`).value;
    const photo = ws.getCell(`K${row}`).value;
    edits.push({
      row,
      price: typeof price === 'number' ? price : null,
      offer: offer === 'A',
      photo: photo === 'F',
    });
  }
  return edits;
}
