# Issue 0001 — Risk spikes

**Status:** closed · **Type:** spike
**Views:** none (the share test page is a throwaway technical page, decided with the user)

## Goal

Prove, before building the app, the two things that could force a change of approach:

1. The output Excel can be produced by patching cells in the original file, matching
   `Excel Salida.xlsx` and leaving everything else intact.
2. On her Android phone, the Web Share API can send photos to Google Photos and the
   Excel (attached, with text) to Gmail, and the clipboard can read back the album link.

Chrome on Android only shares an allow-list of file types; `.xlsx` may not be on it.
If it isn't, we need to know now, because the submit wizard (CLAUDE.md §2) depends on it.

## Decisions

- Patcher: written as the real app module inside the project scaffold, not a throwaway
  script — what's proven here is reused in Stage 1.
- Scaffold: Vite + TypeScript (strict) + Preact, pnpm (same as los_restos_v2), Vitest
  for tests.
- Deploy: GitHub Actions workflow publishing to GitHub Pages on every push to `main`.
  The user enables Pages once (Settings → Pages → Source: GitHub Actions).
- Share test page: throwaway, no artifact. Its texts are in Spanish (she may use it).
- Test-only Excel reading (to compare cells) may use a devDependency (`exceljs`); the
  app code never uses it.

## Acceptance criteria

1. `pnpm typecheck` and `pnpm build` pass; strict TS, no `any`.
2. `pnpm test` runs the patch test: applying the I/J/K values of `Excel Salida.xlsx` to
   `Excel Entrada.xlsx` produces a file whose cells, in every sheet, equal
   `Excel Salida.xlsx` — except `J423` (the stray `=D398:J423` formula, a human mistake).
   The test is skipped, not failed, when the git-ignored sample files are absent.
3. The same test checks that every zip entry of the output other than the `Consolidado`
   sheet XML is byte-identical to the input's.
4. The patcher finds the "YAGUAR - TIGRE" block by its row-1 header text, not by column
   letter: a test with that block's header moved proves it.
5. `pnpm spike:patch` writes `Excel Entrada - Finalizado.xlsx` (git-ignored) in the repo
   root, and it opens without repair warnings in Excel and in Google Sheets, with the
   hidden columns, freeze panes, autofilter and other sheets as in the input.
6. Pushing to `main` deploys the site; `https://gustavodemarinis.github.io/relevamiento_supermercados/spike.html`
   loads on her phone.
7. On her phone the test page answers, with the result shown on screen:
   - photos can be shared to Google Photos, and whether the file name survives;
   - an `.xlsx` can (or cannot) be shared to Gmail, and whether the text lands in the
     body and the title in the subject;
   - the clipboard can read a pasted link.
8. The results are written in this issue's **Results** section.

## Out of scope

- ❌ Reading the product list, UI of the app, autosave (Stage 1+). The patcher only gets
  what it needs to write I/J/K for given rows.
- ❌ PWA / service worker / offline (Stage 5).
- ❌ Deciding a fallback if `.xlsx` can't be shared: if the spike says no, the options go
  to the user as a question afterwards.
- ❌ Real photo naming from column D and downscaling (Stage 2); the test page uses
  made-up names.

## Steps

### 1. Scaffold
- [x] Create the Vite + Preact + TypeScript project in the repo root with pnpm (`package.json`, `tsconfig.json` strict, `vite.config.ts`).
- [x] Set Vite `base` to `/relevamiento_supermercados/`.
- [x] Configure Vite as multi-page: `index.html` (placeholder "Relevamiento — en construcción") and `spike.html`.
- [x] Add scripts: `dev`, `build`, `typecheck`, `test`, `spike:patch`.
- [x] Add Vitest and `exceljs` as devDependencies; add `jszip` as dependency.
- [x] Run `pnpm typecheck` and `pnpm build`: both green.

### 2. Excel patcher module (`src/excel/`)
- [x] Open the xlsx with JSZip and resolve the `Consolidado` sheet XML path through `xl/workbook.xml` and its rels (not by assuming `sheet1.xml`).
- [x] Read shared strings so row-1 header texts can be resolved.
- [x] Find the store block whose row-1 header, trimmed, equals `YAGUAR - TIGRE`; its 3 columns are price / offer / photo. Throw a clear error if not found.
- [x] Define the edit type: `{ row: number; price: number | null; offer: boolean; photo: boolean }`.
- [x] Write a price as a numeric cell (`<c r=".." ><v>3739.91</v></c>`), keeping the existing cell style attribute `s` if present.
- [x] Write `A` / `F` as inline-string cells (`t="inlineStr"`), keeping `s`; write nothing (remove value) when false/null.
- [x] Insert cells in column order inside the existing `<row>`, creating the `<row>` if missing, without touching other cells.
- [x] Replace only the `Consolidado` sheet entry in the zip; keep every other entry as-is.
- [x] Export `patchWorkbook(input: ArrayBuffer, edits: Edit[]): Promise<Uint8Array>`; works in browser and Node.

### 3. Tests (`src/excel/*.test.ts`)
- [x] Helper that loads `Excel Entrada.xlsx` / `Excel Salida.xlsx` from the repo root and skips the suite when they're missing.
- [x] Build the edits list from Salida's I/J/K cells (rows 3–423), ignoring `J423`.
- [x] Assert every cell value in every sheet of the output equals Salida, except `J423` (criterion 2).
- [x] Assert every zip entry except the `Consolidado` sheet XML is byte-identical to Entrada's (criterion 3).
- [x] Test with an in-memory copy where the `YAGUAR - TIGRE` header is moved to another block: edits land in the new columns (criterion 4).
- [x] Run `pnpm test`: green.

### 4. `spike:patch` script
- [x] Node script that applies Salida's I/J/K values to Entrada with `patchWorkbook` and writes `Excel Entrada - Finalizado.xlsx` to the repo root.
- [x] Confirm `git status` doesn't show the generated file (git-ignored).

### 5. Share test page (`spike.html`, texts in Spanish)
- [x] Show the device's user agent and whether `navigator.share` / `navigator.canShare` exist.
- [x] Button "Sacar foto de prueba" (`<input type="file" accept="image/*" capture>`), adding each photo to a list with a made-up name containing a `-` (e.g. `PRUEBA 1 ALIM CARN-POLL X3K.jpg`).
- [x] Button "Compartir fotos": `canShare({ files })` then `share({ files })`; show OK or the exact error.
- [x] Button "Elegir Excel" (file input, `.xlsx`) to pick any xlsx from the phone.
- [x] Button "Compartir Excel por mail": `canShare` with the file using its real MIME type, then `share({ files, title: '<nombre> - Finalizado', text: 'Hola, adjunto el relevamiento.\n\nFotos: https://example.com' })`; show OK, "tipo de archivo no permitido", or the exact error.
- [x] Button "Pegar link": `navigator.clipboard.readText()` and show what was read or the error.
- [x] Run `pnpm build`: green.

### 6. Deploy
- [x] Add `.github/workflows/deploy.yml`: on push to `main`, install with pnpm, build, publish `dist/` to GitHub Pages.
- [x] 👤 User: enable Settings → Pages → Source: GitHub Actions in the GitHub repo.
- [x] 👤 User: commit and push; the workflow run is green (after `722deab`, approving esbuild's build script for pnpm 12 in CI).

### 7. Verification
- [x] Criterion 1: `pnpm typecheck` and `pnpm build` green.
- [x] Criteria 2–4: `pnpm test` green, with the patch suite not skipped locally.
- [x] Criterion 5: `pnpm spike:patch` writes the file.
- [x] 👤 Criterion 5: open `Excel Entrada - Finalizado.xlsx` in Excel and in Google Sheets — no repair warning; hidden columns, freeze panes, autofilter and the other sheets look like the input.
- [x] 📱 Criterion 6: open the `spike.html` URL in Chrome on her phone; the page loads.
- [x] 📱 Criterion 7: take 2–3 photos, "Compartir fotos" → Google Photos; check they upload and, in the photo's Info, whether the file name is kept.
- [x] 📱 Criterion 7: in Google Photos create a test album, share it, copy the link; back in the page, "Pegar link" shows it (confirmed in the section 8 retry).
- [x] 📱 Criterion 7: "Elegir Excel" (any xlsx) → "Compartir Excel por mail" → Gmail; note whether it's attached, whether the text is in the body and the title in the subject — or the error shown.
- [x] Criterion 8 (part 1): `.xlsx` can't be shared; options brought to the user, who chose "download + open Gmail" (see Results).

### 8. Fallback for the mail step (added 2026-12-06, user decision)
- [x] Button "Descargar Excel": save the picked xlsx as `<nombre> - Finalizado.xlsx` through a Blob URL and an `<a download>` click; show the saved file name.
- [x] Button "Abrir Gmail": open `mailto:?subject=<nombre> - Finalizado&body=Hola, adjunto el relevamiento.\n\nFotos: <link>` (URL-encoded), where `<link>` is the last pasted link or `https://example.com` if none.
- [x] Run `pnpm typecheck` and `pnpm build`: green.
- [x] 👤 User: commit and push; the workflow run is green.
- [x] 📱 "Descargar Excel": the file appears in Descargas (Files app) with the right name.
- [x] 📱 "Abrir Gmail": Gmail opens a new mail with subject and body filled in; attaching the downloaded file from Descargas via the clip works.
- [x] 📱 Retry "Pegar link" after copying a text (e.g. the album link): the text is shown.
- [x] Criterion 8 (part 2): write the final results below and update CLAUDE.md §2 if anything changes.

## Results

Phone tests, 2026-12-06 (her phone, Chrome Android):

| Test | Result |
|---|---|
| Page loads from GitHub Pages | ✅ |
| Take photo (`capture`) with made-up name `Prueba 1 ALIM CARN-POLL X3K.jpg` | ✅ name shown |
| "Compartir fotos" → Google Photos | ✅ uploads, and the file name (`Prueba 1 ALIM CARN-POLL X3K.jpg`) is kept in the photo's Info |
| "Elegir Excel" | ✅ name shown |
| "Compartir Excel por mail" | ❌ `NotAllowedError: Permission denied`. `canShare` returned true and `share()` was called directly from the tap, so it isn't a lost user activation: Chrome Android rejects `.xlsx` (not in its share allow-list). |
| "Pegar link" | ⚠️ first try returned `""` (nothing in the clipboard). ✅ Retry after copying a text: read correctly and used in the Gmail body. |

**Decision (user, 2026-12-06):** the mail step becomes "download + open Gmail": step 1 of
the submit saves the Excel to Descargas; step 3 opens Gmail via `mailto:` with subject and
body (album link) filled in, and she attaches the file from Descargas. Tested in section 8.

Fallback tests (section 8), 2026-12-06:

| Test | Result |
|---|---|
| "Descargar Excel" | ✅ file saved in Descargas as `<nombre> - Finalizado.xlsx` |
| "Abrir Gmail" (`mailto:`) | ✅ Gmail opens with subject and body, including the pasted link |
| Attach the downloaded file from Descargas in Gmail | ✅ |

Generated Excel (`pnpm spike:patch`), checked by the user, 2026-12-06: opens without repair
warnings; values (Salida's I/J/K applied to Entrada), hidden columns, autofilter and the
other sheets are as expected.

**Outcome:** both risks cleared. Patching cells reproduces the output Excel; photos go to
Google Photos with their names; the mail step uses download + `mailto:` (CLAUDE.md §2).
