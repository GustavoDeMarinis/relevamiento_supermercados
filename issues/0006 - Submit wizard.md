# Issue 0006 — Submit wizard

**Status:** closed · **Type:** feature
**Views:** https://claude.ai/artifact/FHbyHaG8GnrUa4469kj6pJ (approved by the user, 2026-12-09)

## Goal

When she finishes the survey, the app walks her through sending it, in 3 steps that it
remembers:
1. Save `<name> - Finalizado.xlsx` to Descargas.
2. Make the Google Photos album: copy its name, share the photos, paste its link.
3. Open Gmail with the subject and body filled in, so she only picks the recipient and
   attaches the Excel.

This is the last piece of the app's core flow. The approach was proven on her phone in
0001.

## Decisions

- **Entry point:** a new first item, "Enviar relevamiento", in the ⋮ menu, above
  "Cargar otro Excel" (user, 2026-12-09).
- **Wizard screen:** a full-screen layer with the 3 steps (Excel · Fotos · Mail). It has
  a back arrow to the list and "Anterior" / "Siguiente" at the bottom. Its state is saved
  in IndexedDB, so closing it or the app resumes at the same step.
- **Album date:** the day she first opens the wizard, saved with it, as `dd-mm-yy`
  (user, 2026-12-09). The album name is `<name> - dd-mm-yy`.
- **Step 1, Excel:** shows the file name and a summary ("N precios · N ofertas · N
  fotos"). "Descargar Excel" patches the original file and downloads it.
  - "Siguiente" is enabled only after a download.
  - The patch only writes rows whose price, A or F differ from what the loaded file had.
    The original values are re-read from the stored bytes, so no data migration is
    needed. A text price like `2992,18` that she didn't touch stays as it was (0005).
  - F is written for photos in the app and for F kept from a Finalizado (`missing`).
- **Changes after the download:** if she changes a price, an A or a photo after
  downloading, the wizard goes back to step 1 with the notice "Hubo cambios después de
  descargar…". The copied name, shared photos and pasted link are kept (user,
  2026-12-09). Changes are detected with a revision counter, bumped on every save.
- **Step 2, Fotos:**
  - **Name:** "Copiar" puts the album name in the clipboard and turns into "Copiado".
  - **Share:** "Compartir N fotos" shares every photo in the app, named as in CLAUDE.md
    §2. If Android refuses (`NotAllowedError`, or `canShare` false), it switches to
    batches of 20 ("Fotos 1 a 20"…), each ticked when shared. A share she cancels
    (`AbortError`) is not a failure (user, 2026-12-09).
  - **Link:** a text field she can paste into by long-pressing, plus a "Pegar" button
    that reads the clipboard (user, 2026-12-09).
  - **No photos:** the step says "No hay fotos para compartir" and she can go on.
  - **No link:** the bottom button reads "Seguir sin link", and the mail then has no
    "Fotos:" line (user, 2026-12-09).
  - **F without photo:** products with F whose photo isn't in the app show a notice with
    their count. "Ver" opens a sheet listing them. She can go on, and the Excel keeps
    their F (user, 2026-12-09).
- **Step 3, Mail:**
  - Shows the subject (`<name> - Finalizado`), the body (`Hola, adjunto el
    relevamiento.\n\nFotos: <link>`) and the file to attach.
  - "Abrir Gmail" opens `mailto:` with the subject and body filled in.
  - After that, "Terminar" is enabled. Coming back to the app or tapping "Terminar"
    asks "¿Ya lo enviaste?", with "Volver a Gmail" and "Sí, terminé" (user, 2026-12-09).
- **Done:** "¡Listo!", icon and text centred in the free space, with "Volver a la lista" and "Enviar de nuevo" stacked full width in the bottom bar. The latter restarts
  at step 1 and keeps the link. Opening the wizard again shows this screen. Nothing is
  deleted: the survey stays until she loads another Excel, which also clears the wizard.
- **0003 menu entry:** the 0003 `list:menu` board shows the menu with one item. That
  menu is now drawn by this issue's board, so the 0003 entry is replaced by the 0006
  `list:menu` entry in `pages.mjs`.
- **Look and copy:** exactly the approved artifact.

## Acceptance criteria

1. `pnpm typecheck`, `pnpm build`, `pnpm test` and `pnpm check:ui` green.
2. **Unit tests for `buildEdits`:**
   - only rows that differ from the loaded file;
   - prices typed with a comma become numbers;
   - an untouched text price is left out;
   - a `missing` photo still writes F;
   - clearing a value that the file had writes it empty.
3. **Unit tests for the texts:**
   - album name `<name> - dd-mm-yy`;
   - subject; body with and without a link;
   - the `mailto:` URL, encoded;
   - splitting 45 photos into batches of 20, 20 and 5.
4. **Headless check** (synthetic fixture, with `navigator.share` and the clipboard
   stubbed):
   - **Excel:** the download is named `<name> - Finalizado.xlsx`, and reading it back
     gives the values typed in the app.
   - **Remembered:** the step is the same after a reload.
   - **Changes:** a price changed after the download brings the wizard back to step 1
     with the notice.
   - **Share:** it gets every photo, with its name.
   - **Batches:** a rejected share switches to batches.
   - **Mail:** the `mailto:` link has the expected subject and body.
   - **Done:** "Sí, terminé" shows "¡Listo!", and that is still there after a reload.
5. `pnpm check:ui` compares `docs/design/boards/0006-submit.html` with zero mismatches on
   every screen and state of the board. The 0003 and 0004 entries stay green.
6. 📱 On her phone, with the real Excel, a full run:
   - the Excel is in Descargas;
   - the album is made with the copied name, and the photos keep their names;
   - the link is pasted;
   - Gmail opens with the subject and body; she attaches the Excel and sends the mail to
     herself.
7. 👤 The user opens the received Excel in Excel: no repair warning, and the values match
   the app.

## Out of scope

- ❌ Sending the mail or creating the album automatically: no Google login or API
  (CLAUDE.md §2).
- ❌ Choosing the recipient in the app: she picks it in Gmail.
- ❌ Deleting the survey after sending: it stays until she loads another Excel.
- ❌ Offline install and deploy hardening: next issue.

## Steps

### 1. Approval and board
- [x] 👤 User approves the artifact (or asks for changes, which are published and re-approved first).
- [x] Copy the approved artifact HTML to `docs/design/boards/0006-submit.html`.

### 2. Pure helpers (`src/submit/`)
- [x] `edits.ts`: `buildEdits(products, original, entries)` → `Edit[]`, only changed rows (criterion 2).
- [x] `texts.ts`: `albumName`, `mailSubject`, `mailBody`, `mailtoUrl`, `formatDate` (dd-mm-yy).
- [x] `batches.ts`: `splitBatches(items, 20)`.
- [x] Tests for criteria 2 and 3.

### 3. Wizard state
- [x] `src/submit/state.ts`: the IndexedDB key `submit` holds `{ step, date, downloadedRevision, copied, shared, batches, link, gmailOpened, done }`, with load and save functions.
- [x] Add a `revision` counter in `src/survey/store.ts`, bumped by every entry or photo save.
- [x] Loading a new Excel clears `submit` (already the case: `createSurvey` clears everything; check it).

### 4. Menu and wizard shell
- [x] Add "Enviar relevamiento" (send icon) as the first menu item.
- [x] Wizard layer: header with back, title and "Paso N de 3"; the step bar; body; bottom bar.
- [x] Opening it pushes a history state; back (arrow or Android) returns to the list.
- [x] On open: resume the saved step. If the revision changed since the download, go to step 1 and show the notice.

### 5. Step 1, Excel
- [x] File card with the name and the summary counts.
- [x] "Descargar Excel": re-read the original values from the stored bytes, `buildEdits`, `patchWorkbook`, then download; save `downloadedRevision`.
- [x] Downloaded state: "Guardado en Descargas" and "Descargar de nuevo"; "Siguiente" enabled.

### 6. Step 2, Fotos
- [x] Album name box with "Copiar" → "Copiado" (`navigator.clipboard.writeText`).
- [x] "Compartir N fotos": build `File`s from the stored blobs with their names; one `navigator.share`.
- [x] On `NotAllowedError` or `canShare` false: switch to batches of 20 and tick each one when it is shared. `AbortError` changes nothing.
- [x] Shared state: "N fotos compartidas" and "Compartir de nuevo".
- [x] No photos: the "No hay fotos para compartir" card in place of sub-steps 1 and 2.
- [x] F without photo: the notice with its count, and "Ver" opens the list sheet.
- [x] Link field and "Pegar" (`navigator.clipboard.readText`; on failure the field still works). Save the link on input.
- [x] Bottom button: "Seguir sin link" when the link is empty, "Siguiente" otherwise.

### 7. Step 3, Mail
- [x] Preview card with subject and body, without the "Fotos:" line when there is no link.
- [x] Attach card with the file name.
- [x] "Abrir Gmail" navigates to the `mailto:` URL and saves `gmailOpened`.
- [x] "Terminar" is enabled after that. On `visibilitychange` back to visible, and on "Terminar", show "¿Ya lo enviaste?".
- [x] "Volver a Gmail" opens the `mailto:` again. "Sí, terminé" saves `done`.

### 8. Done
- [x] "¡Listo!" screen; opening the wizard again shows it.
- [x] "Volver a la lista" closes the wizard. "Enviar de nuevo" resets to step 1, keeping the link and the date.

### 9. Compare
- [x] Add every screen and state of the 0006 board to `tools/ui-compare/pages.mjs`, with setups and stubs, and use a root for the short frames.
- [x] Remove the 0003 `list:menu` entry (replaced by 0006 `list:menu`).
- [x] `pnpm check:ui` green, with the 0003 and 0004 entries included.

### 10. Verification
- [x] Criterion 1: typecheck, build, test, check:ui green.
- [x] Criteria 2–3: `pnpm test`.
- [x] Criterion 4: headless Playwright script against the dev server; delete it afterwards.
- [x] Criterion 5: `pnpm check:ui` with zero mismatches.
- [x] 👤 User: commit and push; the deploy is green.
- [x] 📱 Criterion 6 on her phone.
- [x] 👤 Criterion 7: open the received Excel in Excel.

### 11. Review fixes
- [x] The sticky category header (0004, `z-index:1`) painted above the menu, the photo viewer and the dialogs, and swallowed taps in its strip. `.list` now has `isolation:isolate`, so its z-index stays inside the list. Checked with a headless probe: the header is on top in the list and covered by the menu scrim and by the viewer (2026-12-09).
- [x] Error banner on step 1 that the board doesn't draw: «No se pudo preparar el Excel. Probá de nuevo.» (existing error-banner style), approved by the user (2026-12-09).
- [x] Phone finding (2026-12-09): sharing to Google Photos uploads the photos but offers no album. She makes the album by hand in Google Photos (select the uploaded photos → new album → paste the name → copy the link). It works; the user chose not to add instructions to the app.
