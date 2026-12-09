import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { patchWorkbook, type Edit } from './patcher';
import { buildFixture } from './fixture';
import { readSurvey } from './reader';
import { ENTRADA, SALIDA, editsFromSalida, loadWorkbook, readBuffer, samplesPresent } from './samples';

const SHEET1 = 'xl/worksheets/sheet1.xml';

describe.skipIf(!samplesPresent)('patchWorkbook against the sample files', () => {
  it('produces the cells of Excel Salida (except J423) in every sheet', async () => {
    const edits = await editsFromSalida();
    expect(edits.some((e) => e.price !== null)).toBe(true);
    const out = await patchWorkbook(readBuffer(ENTRADA), edits);
    const got = await loadWorkbook(out);
    const want = await loadWorkbook(readBuffer(SALIDA));
    expect(got.worksheets.map((w) => w.name)).toEqual(want.worksheets.map((w) => w.name));
    const diffs: string[] = [];
    for (const w of want.worksheets) {
      const g = got.getWorksheet(w.name)!;
      const rows = Math.max(w.rowCount, g.rowCount);
      const cols = Math.max(w.columnCount, g.columnCount);
      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= cols; c++) {
          if (w.name === 'Consolidado' && r === 423 && c === 10) continue;
          const a = JSON.stringify(g.getCell(r, c).value ?? null);
          const b = JSON.stringify(w.getCell(r, c).value ?? null);
          if (a !== b) diffs.push(`${w.name}!${r},${c}: ${a} vs ${b}`);
        }
      }
    }
    expect(diffs).toEqual([]);
  });

  it('leaves every zip entry except the Consolidado sheet byte-identical', async () => {
    const edits = await editsFromSalida();
    const input = readBuffer(ENTRADA);
    const out = await patchWorkbook(input, edits);
    const a = await JSZip.loadAsync(input);
    const b = await JSZip.loadAsync(out);
    expect(Object.keys(b.files)).toEqual(Object.keys(a.files));
    for (const name of Object.keys(a.files)) {
      if (name === SHEET1 || a.files[name]!.dir) continue;
      const x = await a.file(name)!.async('uint8array');
      const y = await b.file(name)!.async('uint8array');
      expect(Buffer.from(y).equals(Buffer.from(x)), name).toBe(true);
    }
  });

  it('finds the YAGUAR - TIGRE block by its header text, not by column', async () => {
    const input = readBuffer(ENTRADA);
    const zip = await JSZip.loadAsync(input);
    const sheet = await zip.file(SHEET1)!.async('string');
    const ss = await zip.file('xl/sharedStrings.xml')!.async('string');
    const idx = [...ss.matchAll(/<si\b[\s\S]*?<\/si>/g)].findIndex((m) => m[0].includes('YAGUAR - TIGRE'));
    expect(idx).toBeGreaterThan(0);
    // Move the header from I1 to O1; give I1 the header that was in O1.
    const o1 = /<c r="O1"[^>]*t="s"[^>]*><v>(\d+)<\/v><\/c>/.exec(sheet)!;
    const moved = sheet
      .replace(/<c r="I1"( s="\d+")? t="s"><v>\d+<\/v><\/c>/, `<c r="I1"$1 t="s"><v>${o1[1]}</v></c>`)
      .replace(/<c r="O1"( s="\d+")? t="s"><v>\d+<\/v><\/c>/, `<c r="O1"$1 t="s"><v>${idx}</v></c>`);
    expect(moved).not.toBe(sheet);
    zip.file(SHEET1, moved);
    const modified = await zip.generateAsync({ type: 'arraybuffer' });
    const edits: Edit[] = [{ row: 5, price: 12.5, offer: true, photo: true }];
    const out = await patchWorkbook(modified, edits);
    const ws = (await loadWorkbook(out)).getWorksheet('Consolidado')!;
    expect(ws.getCell('O5').value).toBe(12.5);
    expect(ws.getCell('P5').value).toBe('A');
    expect(ws.getCell('Q5').value).toBe('F');
    expect(ws.getCell('I5').value ?? null).toBeNull();
    expect(ws.getCell('J5').value ?? null).toBeNull();
  });
});

describe('patchWorkbook on a minimal workbook', () => {
  async function mini(sheetData: string): Promise<ArrayBuffer> {
    const zip = new JSZip();
    zip.file('xl/workbook.xml', '<workbook xmlns:r="r"><sheets><sheet name="Otra" sheetId="1" r:id="rId1"/><sheet name="Consolidado" sheetId="2" r:id="rId2"/></sheets></workbook>');
    zip.file('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="x" Target="worksheets/sheet7.xml"/></Relationships>');
    zip.file('xl/sharedStrings.xml', '<sst><si><t>Tienda</t></si><si><t xml:space="preserve"> YAGUAR - TIGRE </t></si></sst>');
    zip.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData/></worksheet>');
    zip.file('xl/worksheets/sheet7.xml', `<worksheet><sheetData><row r="1"><c r="B1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>${sheetData}</sheetData></worksheet>`);
    return zip.generateAsync({ type: 'arraybuffer' });
  }
  async function sheet(buf: Uint8Array): Promise<string> {
    return (await JSZip.loadAsync(buf)).file('xl/worksheets/sheet7.xml')!.async('string');
  }

  it('resolves the sheet via rels, inserts in column order, keeps styles, creates rows', async () => {
    const input = await mini('<row r="3"><c r="A3"/><c r="C3" s="9"/><c r="F3"/></row>');
    const out = await sheet(
      await patchWorkbook(input, [
        { row: 3, price: 3739.91, offer: true, photo: false },
        { row: 5, price: 3699, offer: false, photo: true },
      ]),
    );
    expect(out).toContain('<row r="3"><c r="A3"/><c r="C3" s="9"><v>3739.91</v></c><c r="D3" t="inlineStr"><is><t>A</t></is></c><c r="F3"/></row>');
    expect(out).toContain('<row r="5"><c r="C5"><v>3699</v></c><c r="E5" t="inlineStr"><is><t>F</t></is></c></row>');
  });

  it('clears values when false/null, and throws a clear error if the header is missing', async () => {
    const input = await mini('<row r="3"><c r="C3" s="9"><v>1</v></c><c r="D3" t="inlineStr"><is><t>A</t></is></c></row>');
    const out = await sheet(await patchWorkbook(input, [{ row: 3, price: null, offer: false, photo: false }]));
    expect(out).toContain('<row r="3"><c r="C3" s="9"/><c r="D3"/></row>');

    const zip = await JSZip.loadAsync(input);
    zip.file('xl/sharedStrings.xml', '<sst><si><t>Tienda</t></si><si><t>OTRA</t></si></sst>');
    const bad = await zip.generateAsync({ type: 'arraybuffer' });
    await expect(patchWorkbook(bad, [])).rejects.toThrow(/YAGUAR - TIGRE/);
  });
});

describe('patchWorkbook with partial edits', () => {
  it('leaves untouched the cells whose field is undefined', async () => {
    const input = await buildFixture({ withValues: true, products: [{ category: 'A', code: '1', name: 'X', ean: '2', priceText: '2992,18', offer: true, photo: true }] });
    const out = await patchWorkbook(input.slice().buffer, [{ row: 3, photo: false }]);
    const ws = (await loadWorkbook(out)).getWorksheet('Consolidado')!;
    expect(ws.getCell('I3').value).toBe('2992,18');
    expect(ws.getCell('J3').value).toBe('A');
    expect(ws.getCell('K3').value ?? null).toBeNull();
  });
});

describe('patchWorkbook on a renamed survey sheet', () => {
  it('writes to the sheet that has the store block, not the first sheet', async () => {
    const input = await buildFixture({ sheetName: 'MM DIC 02', decoyFirst: true });
    const out = await patchWorkbook(input.slice().buffer, [{ row: 3, price: 10.5, offer: true, photo: true }]);
    const a = await JSZip.loadAsync(input);
    const b = await JSZip.loadAsync(out);
    const changed: string[] = [];
    for (const name of Object.keys(a.files)) {
      if (a.files[name]!.dir) continue;
      if ((await a.file(name)!.async('string')) !== (await b.file(name)!.async('string'))) changed.push(name);
    }
    expect(changed).toHaveLength(1);
    const back = await readSurvey(out);
    expect(back.values.get(3)).toEqual({ price: '10.5', offer: true, photo: true });
  });
});
