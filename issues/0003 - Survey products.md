# Issue 0003 — Survey products

**Status:** closed · **Type:** feature
**Views:** https://claude.ai/artifact/BDxekrRc4VokN8tWfgsbqf (v4 Nord, approved by the user 2026-12-06; artifact version `1796534941-4e48`; fixes approved 2026-12-06, version `1796535769-4b1c`)

## Goal

First usable version: she loads the Excel, sees every product of the "YAGUAR - TIGRE"
survey as a list, and for each one types the price, toggles the offer and takes, views,
retakes or deletes the photo. Everything is saved on the phone as she goes; closing the
app or reloading never loses anything. Loading a `- Finalizado` file brings back its
prices, A and F so she can correct it.

## Decisions

- Scope: roadmap stages 1 and 2 merged (load + list + price/offer/photo + autosave +
  re-import) — without editable fields autosave had nothing to save, and the row would
  have been designed twice.
- Theme: dark, always (user choice).
- Row content: product name (column D) + EAN (column E). Code (C) is not shown.
- Look and copy: exactly the approved artifact (screens, states, Spanish texts).
- Font: Atkinson Hyperlegible Next, weights 400 and 600, self-hosted with its fontsource
  package (works offline; same family the board loads from Google Fonts). Semibold, not
  bold (user feedback on v1).
- Colours: Nord palette (nordtheme.com), chosen by the user after comparing v1 (custom
  yellow), Catppuccin Mocha and GitHub Dark — polar night grounds (nord0–2), snow storm
  inks (nord4, nord6), frost blue nord8 for primary actions and the offer toggle when
  on, aurora green nord14 for "photo taken", aurora red nord11 only for delete.
- Offer toggle: a square button with only "A". Photo taken: the same camera button with
  a green icon and border (no thumbnail); tapping it opens the photo viewer.
- Persistence: IndexedDB through `idb-keyval`; one survey at a time. The original file
  bytes are stored too, so the submit (later issue) can patch them.
- Price field: text input with `inputmode="decimal"` (not `type=number`, which mishandles
  the comma); comma becomes dot, anything but digits and one dot is dropped, max 2
  decimals. Stored as the typed string; converted to a number only on export.
- Photos: taken with the native camera (`<input type="file" accept="image/*" capture="environment">`),
  downscaled in the browser to a longest side of 2000 px, JPEG quality 0.85, stored as a
  Blob per product.
- Replace flow: "Cargar otro Excel" opens the file picker first; only if the new file
  reads correctly is the confirmation shown; cancelling keeps the current survey intact.
- Re-import: any I/J/K values found when loading are restored (price, A, F). An F with no
  photo in the app shows the "F sin foto" state. The ` - Finalizado` suffix is removed
  from the stored base name. The banner shows when at least one value was restored.
- Android back button closes the photo viewer, sheets and dialogs (history state), never
  the app from inside them.
- `ui-compare` gets an optional per-entry `root` selector, applied on both sides, so
  component states drawn alone in a strip (a row, a dialog, a sheet) are compared
  relative to the component.

## Acceptance criteria

1. `pnpm typecheck`, `pnpm build`, `pnpm test` and `pnpm check:ui` are green.
2. Reader tests: with the git-ignored samples, `Excel Entrada.xlsx` gives 421 products in
   57 categories with no values; `Excel Salida.xlsx` gives 176 prices, 28 offers and 52 F
   (the stray `J423` formula is not an offer). With a synthetic fixture (always runs):
   the store block is found by header text, reading stops at the first row without
   `# Artículo`, and a file without the sheet or the store header is rejected with the
   error shown in the board.
3. Unit tests: price normalisation (`3739,91` → `3739.91`, `12,345` → `12.34`,
   `1.2.3` → `1.23`, `abc` → empty) and photo names (`CARN/POLL` → `CARN-POLL`,
   other invalid characters replaced, non-breaking spaces trimmed, second duplicate →
   ` (2)`).
4. In the browser (headless check by the agent): load the synthetic fixture → list shows;
   type a price, toggle offer, attach a photo; reload the page → the list opens directly
   with the same values and the photo.
5. Replace flow: picking another valid file shows the confirmation; "Cancelar" keeps the
   old survey; "Borrar y cargar" replaces it and its photos are gone from IndexedDB. An
   invalid file shows the error and the current survey is untouched.
6. `pnpm check:ui` compares these screens against `docs/design/boards/0003-survey.html`
   with zero mismatches: `start`, `start:error` (root: error box), `list`, `list:menu`,
   `list:replace` and `photo:confirm-delete` (root: dialog), `row:empty`, `row:full`,
   `row:f-missing` (root: row), `row:f-missing-menu` (root: sheet), `list:reimported`
   (root: banner), `photo`.
7. 📱 On her phone: price with the decimal keyboard, offer toggle, take / view / retake /
   delete a photo, close Chrome and reopen → everything is there; Android back closes the
   viewer instead of leaving the app.

## Out of scope

- ❌ Categories, "Ir a categoría", search, pending filter, progress counter: next issue
  (navigation). Meanwhile the list is in Excel order, which is already grouped by category.
- ❌ Submit: generating and downloading the Finalizado, album, mail.
- ❌ Offline install (service worker, manifest): the app needs signal to open until that
  issue; once open, everything is stored locally.
- ❌ Several surveys at once.

## Steps

### 1. Approval and board
- [x] 👤 User approves the artifact (or asks for changes, which are published and re-approved first). Approved with the Nord palette, 2026-12-06.
- [x] Copy the approved artifact HTML to `docs/design/boards/0003-survey.html`.
- [x] Copy its "App tokens" `:root` block verbatim into `src/ui/tokens.css`.

### 2. Setup
- [x] Add dependencies `idb-keyval` and the fontsource package of Atkinson Hyperlegible Next (approve build scripts in `pnpm-workspace.yaml` only if pnpm asks; verify `CI=true pnpm install --frozen-lockfile`).
- [x] Create the app entry `src/main.tsx` and mount it from `index.html`; replace the "en construcción" placeholder.
- [x] Import `src/ui/tokens.css` and the font (400 and 600) from `src/main.tsx`; remove the `<link>` to `tokens.css` from `index.html`.
- [x] Set `<html lang="es-AR">`, `theme-color` meta to `--color-bg`'s value, and `color-scheme: dark`.

### 3. Excel reader (`src/excel/reader.ts`)
- [x] Reuse the patcher's sheet resolution (workbook rels, shared strings) instead of duplicating it; extract shared helpers if needed.
- [x] Find the header row and the columns `Main Grupo`, `# Artículo`, `Artículo`, `EAN` by their trimmed text.
- [x] Find the store block by the `YAGUAR - TIGRE` header (same rule as the patcher).
- [x] Read product rows from the row after the header until the first row without `# Artículo`: `{ row, category, code, name, ean }`, name and EAN as display text (trim, non-breaking spaces → spaces).
- [x] Read existing values per row: price (number → string), offer (`A` → true, anything else false), photo flag (`F` → true).
- [x] Return `{ products, values, restoredCount }` or throw a typed error (`missing-sheet`, `missing-store`, `not-xlsx`).
- [x] Synthetic fixture builder for tests and `ui-compare` (`src/excel/fixture.ts`, dev only, exceljs): the board's sample products (names, EANs, prices, offers) in a `Consolidado` sheet with the same layout as the real file; options to add I/J/K values, drop the sheet or rename the store header.
- [x] Tests for criterion 2.

### 4. Pure helpers (`src/survey/`)
- [x] `price.ts`: `normalizePrice(input)` per the Decisions; tests for criterion 3.
- [x] `photoName.ts`: `photoFileNames(products)` → map row → `<name>.jpg` (invalid `/ \ : * ? " < > |` → `-`, trimmed, duplicates ` (2)`, ` (3)`…); tests for criterion 3.
- [x] `baseName.ts`: file name without `.xlsx` and without a trailing ` - Finalizado`; tests.

### 5. Storage (`src/survey/store.ts`)
- [x] Keys: `survey` (file name, base name, original bytes, products), `entries` (row → `{ price, offer, photo: 'none' | 'local' | 'missing' }`), `photo:<row>` (Blob).
- [x] `loadSurvey()`, `createSurvey(file, parsed)` (replaces everything, deletes all `photo:*`), `saveEntry(row, entry)`, `savePhoto(row, blob)`, `deletePhoto(row)`, `photoCount()`.
- [x] Call `navigator.storage.persist()` once when the first survey is created.
- [x] Every change writes immediately (no debounce timers kept alive while idle).

### 6. Photo processing (`src/survey/photo.ts`)
- [x] `downscale(file)`: `createImageBitmap` → canvas with longest side ≤ 2000 px → JPEG 0.85 Blob; images already smaller are re-encoded without upscaling.

### 7. Screens and components (`src/app/`, CSS only with `var(--…)`, `data-ui` names as in the board)
- [x] Start screen: title, text, "Cargar Excel" (file input `.xlsx`), note.
- [x] Start loading state ("Leyendo el Excel…" with spinner) while reading.
- [x] Start error state with the board's message and "Elegir otro archivo".
- [x] App boot: if a survey is stored, open the list directly.
- [x] List header: base name (ellipsis), "Se guarda solo", ⋮ menu button.
- [x] Row: name, EAN, price field with `$`, offer toggle "A" (off / on), photo button (camera / green camera when taken).
- [x] Price field: normalise on input, save on every change.
- [x] Offer toggle: flips and saves.
- [x] Photo button: opens the camera; on a photo, downscale, store, and switch the button to the green camera.
- [x] Rows use `content-visibility: auto` so 400+ rows stay light.
- [x] Green camera tap opens the photo viewer: back button, image, product name, file name (`photoName`), "Volver a sacar", "Borrar foto".
- [x] "Volver a sacar" opens the camera and replaces the stored photo.
- [x] "Borrar foto" shows the confirm dialog; "Borrar" deletes the photo, sets the entry to `none`, returns to the list.
- [x] "F sin foto" button (re-imported F without local photo) opens the sheet: "Sacar foto" or "Quitar la F".
- [x] Menu sheet with "Cargar otro Excel".
- [x] Replace flow per the Decisions, with the dialog naming the current base name and photo count.
- [x] Re-import banner when `restoredCount > 0`, closable with ✕ (closed state saved).
- [x] History: opening the viewer, a sheet or a dialog pushes a state; Android back / `popstate` closes it.

### 8. Compare
- [x] `ui-compare`: optional `root` selector per `pages.mjs` entry, resolved inside the board frame and inside the app `body`; positions measured relative to it.
- [x] `ui:selftest` still green.
- [x] `pages.mjs`: one entry per screen in criterion 6, each with a `setup` that loads the synthetic fixture (and a generated test JPEG where a photo is needed) and opens the needed state.
- [x] `pnpm check:ui` green.

### 9. Verification
- [x] Criterion 1: typecheck, build, test, check:ui green.
- [x] Criteria 2–3: `pnpm test` green with the sample suites not skipped.
- [x] Criterion 4: headless Playwright script loads the fixture, edits a row, attaches a photo, reloads, and checks the values and the photo are back.
- [x] Criterion 5: same script exercises cancel, confirm and invalid file, inspecting IndexedDB.
- [x] Criterion 6: `pnpm check:ui` reports zero mismatches for every listed screen.
- [x] 👤 User: commit and push; the deploy is green.
- [x] 📱 Criterion 7 on her phone, at the GitHub Pages URL.

### 10. Review fixes (user decisions, 2026-12-06)
Decisions:
- Confirmation dialogs are centred cards with 16 px side margins (`--space-4`), not edge to edge. The board was corrected.
- Every state strip in the board now carries `data-ui` hooks on its parts; the compare must check each part of each state.
- If processing a photo fails, show an error banner above the list: "No se pudo guardar la foto. Probá de nuevo." (board state `list:photo-error`); the product stays without photo.
- Invalid file with a survey loaded: the banner text proposed during implementation is approved and is now a board state (`list:file-error`).

Steps:
- [x] Republish the artifact and copy the corrected board to `docs/design/boards/0003-survey.html`.
- [x] App: confirmation dialogs centred with `--space-4` side margins (scrim padding), matching the board's `.dlg-frame` strips.
- [x] App: catch failures in photo processing/storage and show the `list:photo-error` banner (closable with ✕); the entry stays `none`.
- [x] App: the invalid-file banner matches the board's `list:file-error` (classes, hooks, text).
- [x] `ui-compare`: remove the `ignoreAppOnly` option and its uses; every entry compares all its parts.
- [x] `ui:lint`: allow `font-family: var(--…)` (still flag literal families); switch `app.css` back to `font-family` where the board uses it.
- [x] `pages.mjs`: add `list:file-error` and `list:photo-error` (root: the error banner); dialog entries keep root = dialog.
- [x] `ui:selftest` and `pnpm check:ui` green with zero mismatches on every entry, no parts skipped.
- [x] `pnpm typecheck`, `pnpm build`, `pnpm test` green.

> Phone checks confirmed by the user, 2026-12-06: load, price with decimal keyboard, offer,
> take / view / retake / delete photo, reopen Chrome with everything kept, Android back closes the viewer.
