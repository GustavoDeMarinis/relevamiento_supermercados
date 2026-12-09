# Issue 0005 — Excel format variations

**Status:** closed · **Type:** fix
**Views:** none

## Goal

The real file she got for a survey (`Tira Ofertas Yaguar TIGRE entrega lunes 13hs- parcial
terminado.xlsx`, git-ignored) does not load. It has a single sheet named `MM DIC 02`
instead of `Consolidado`, and it was saved by LibreOffice with some prices typed as text
with a comma (`2992,18`). The app must load it and keep those prices. This comes before
0004 because today she can't use the app with a real file.

## Decisions

- **Sheet:** the surveyed sheet is the first one, in workbook order, whose row 1 has
  the "YAGUAR - TIGRE" block, whatever its name. Its name likely changes with each
  order date (user, 2026-12-09). CLAUDE.md §2 and §3 are updated.
- **Text prices:** a price cell stored as text is read as a price when it is a number
  with a comma or dot decimal separator (`2992,18` → `2992.18`). Any other text is
  ignored, as before. The cell is rewritten as a number only if she edits that product;
  the patcher only touches edited rows (user, 2026-12-09).
- **Error:** when no sheet has the block, the error says so without naming a sheet:
  `No se encontró el bloque "YAGUAR - TIGRE" en ninguna hoja`.

## Acceptance criteria

1. `pnpm typecheck`, `pnpm build`, `pnpm test` and `pnpm check:ui` green.
2. Unit test with a synthetic workbook: the store block is found on a sheet with any
   name, including when another sheet comes first, and the patcher writes to that same
   sheet.
3. Unit test: a workbook with no "YAGUAR - TIGRE" block anywhere throws `missing-store`
   with the new message.
4. Unit test: text prices `2992,18`, `4104.91` and `2299` restore as `2992.18`,
   `4104.91` and `2299`. Text such as `abc` or `12,3,4` restores no price.
5. Existing tests that use the samples (`Excel Entrada.xlsx` / `Excel Salida.xlsx`)
   still pass: `Consolidado` is still found.
6. Local check on the real file (git-ignored, skipped when absent): it loads 412
   products in 60 categories. Restored rows include those with text prices. Patching one
   row leaves every other zip entry byte-identical and reads back the written values.
7. 📱 On her phone: load the real file, see the products and the prices that were
   already filled in, including those with decimals.

## Out of scope

- ❌ Choosing the store: still only "YAGUAR - TIGRE".
- ❌ Other header layouts: columns are still found by the row-2 header text, as today.
- ❌ Normalising untouched text prices in the output: they stay as text unless she
  edits them (see Decisions).
- ❌ List navigation (0004) and submit (later issues).

## Steps

### 1. Find the sheet by its store block
- [x] In `src/excel/shared.ts`, replace the name lookup with `findSurveySheet(zip)`. It walks the workbook's sheets in order, resolves each path through the rels, and returns the first `{ path, storeCol }` whose row 1 has `STORE_HEADER`.
- [x] Remove `SHEET_NAME` and its re-export from `patcher.ts`.
- [x] Throw `missing-store` with the new message when no sheet matches.
- [x] Use `findSurveySheet` in `reader.ts` and `patcher.ts` instead of `findSheetPath` + `findStoreColumn`.

### 2. Text prices
- [x] In `reader.ts`, accept a text price cell matching `^\d+([.,]\d+)?$` (trimmed) and turn the comma into a dot. Store it in the same form as numeric prices (`String(Number(...))`).

### 3. Tests
- [x] Synthetic fixture test for criterion 2, with sheets `Otra` (no block) and `MM DIC 02` (block), read and patched.
- [x] Test for criterion 3.
- [x] Tests for criterion 4.
- [x] Optional real-file test for criterion 6: skipped when the file is absent, and it asserts only counts and round-trip, never product data.

### 4. Docs
- [x] CLAUDE.md §2 "Store surveyed": the sheet is found by the store block in row 1, not by name.
- [x] CLAUDE.md §3: note the second variant (single sheet `MM DIC 02`, saved by LibreOffice, no freeze or autofilter, drawings, text prices with a comma) without copying product data.

### 5. Verification
- [x] Criterion 1: typecheck, build, test, check:ui green.
- [x] Criteria 2–5: `pnpm test`.
- [x] Criterion 6: `pnpm test` with the real file present locally.
- [x] 👤 User: commit and push; the deploy is green.
- [x] 📱 Criterion 7 on her phone.

### 6. Review fixes
- [x] The on-screen error no longer names the sheet: «No encontré la columna “YAGUAR - TIGRE” en ninguna hoja.», in `App.tsx`, `StartScreen.tsx` and the 0003 board (change approved by the user, 2026-12-09). `pnpm check:ui` green.

