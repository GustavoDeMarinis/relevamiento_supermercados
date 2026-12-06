import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { patchWorkbook } from '../src/excel/patcher';
import { ENTRADA, editsFromSalida, readBuffer } from '../src/excel/samples';

const out = resolve(import.meta.dirname, '..', 'Excel Entrada - Finalizado.xlsx');
const edits = await editsFromSalida();
writeFileSync(out, await patchWorkbook(readBuffer(ENTRADA), edits));
console.log(`Wrote ${out} (${edits.length} rows)`);
