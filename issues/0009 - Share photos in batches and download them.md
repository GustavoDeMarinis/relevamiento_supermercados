# Issue 0009 — Share photos in batches and download them

**Status:** open · **Type:** fix
**Views:** https://claude.ai/artifact/E8TDqTpad9ZCL8we5QWVy6 (approved 2026-12-20)

## Goal

On her phone, with more than 20 photos, "Compartir fotos" did nothing:
- the share sheet never opened;
- the fallback batches of 20 failed silently too;
- the photos could only be taken out with a USB cable and a console script (2026-12-20).

After this issue:
- photos are shared in batches of 10, and any refusal is shown on screen;
- a "Descargar fotos" button saves a copy of every photo to Descargas, so she always has
  a way to get them out of the app.

## Decisions

- **Batches of 10 from the start** (user, 2026-12-20).
  - **Up to 10 photos:** one "Compartir N fotos" button.
  - **More than 10:** buttons "Fotos 1 a 10", "11 a 20"…, each ticked when shared. There
    is no "share all at once" attempt first.
  - **Why 10:** Chrome on Android seems to refuse a share above a file count (probably
    10) or a total size. The exact limit isn't verified, so the 📱 check confirms it.
- **Refusals are visible:** if Chrome refuses a share (any error other than `AbortError`,
  or `canShare` false), a red notice appears above step 2:
  - text: «Android no abrió el menú para compartir. Probá de nuevo o usá “Descargar
    fotos”.»;
  - under it, the error name (e.g. `NotAllowedError`) in small text.

  Cancelling the share sheet (`AbortError`) shows nothing.
- **"Descargar fotos" button** in step 2, under the share buttons (user, 2026-12-20):
  - **What it does:** downloads every photo in the app to Descargas, one file each, named
    as in CLAUDE.md §2 (product name + `.jpg`), the same as the 2026-12-20 rescue script.
  - **When it runs:** only when she taps it. Photos are not copied out automatically when
    taken (user's choice).
  - **Afterwards:** "N fotos guardadas en Descargas" and "Descargar de nuevo", with the
    hint «En Google Fotos están en Biblioteca → Download.».
  - **Chrome's prompt:** the first time, Chrome asks to allow multiple downloads.
  - **No cleanup:** the app can't delete or replace files in Descargas. Downloading
    again adds files named `NAME (1).jpg`.
- **Scrolling:** the step 2 body scrolls when the batch buttons don't fit (e.g. 100 photos
  = 10 batches).
- **State:** `SubmitState` keeps the shared batch indexes. The meaning of `batches: null`
  ("all at once") is dropped. A new `photosDownloaded: boolean` is added.
- **CLAUDE.md §2:**
  - "Submit" step (2): share in batches of 10, and "Descargar fotos" to Descargas.
  - "Photo": photos live in the app (IndexedDB) and are taken out by sharing or by
    "Descargar fotos".
- **Compare:** this issue's board `docs/design/boards/0009-photos.html` covers
  `submit:album`, `submit:album-few`, `submit:album-share-error` and
  `submit:album-downloaded`.
  - The 0006 entries `submit:album` and `submit:album-batches` are replaced.
  - The other 0006 step 2 entries (`album-done`, `album-empty`, `album-missing`,
    `album-missing-list`) stay on the 0006 board.

- **Board fixes approved during implementation (user, 2026-12-20):**
  - "Descargar fotos" stays visible after every photo is shared. The 0006 board's
    `submit:album-done` screen gained the button and its hint.
  - The `album-few` and `album-downloaded` mini screens were drawn 36px wider than the
    real step column, so they are not compared. Only `submit:album` and
    `submit:album-share-error` are.

## Acceptance criteria

1. `pnpm typecheck`, `pnpm build`, `pnpm test` and `pnpm check:ui` green.
2. Unit tests: `splitBatches` of 38 photos gives 10, 10, 10 and 8; of 10 gives one batch;
   of 0 gives none.
3. **Headless check** (synthetic fixture, `navigator.share` stubbed):
   - **25 photos:** 3 batch buttons. Each one shares exactly its 10, 10 or 5 files with
     the right names, and is ticked.
   - **Refusal:** a stub that throws `NotAllowedError` shows the red notice with that
     name, and the batch stays unticked.
   - **Cancel:** a stub that throws `AbortError` shows no notice.
   - **Download:** "Descargar fotos" triggers one download per photo, with the CLAUDE.md
     §2 file names. The "guardadas" state shows and survives a reload.
4. `pnpm check:ui` compares the four 0009 screens with zero mismatches. Every other entry
   stays green.
5. 📱 **Share:** on her phone, with more than 10 photos, each batch opens the share sheet
   and uploads to Google Photos.
6. 📱 **Download:** "Descargar fotos" saves every photo to Descargas, and they show in
   Google Photos → Biblioteca → Download.

## Out of scope

- ❌ Copying each photo to Descargas automatically when it's taken: the user chose the
  button.
- ❌ Saving straight to the gallery or to a named folder: a web app can only download to
  Descargas.
- ❌ Install and offline checks: still in 0008, which stays open.

## Steps

### 1. Approval and board
- [x] 👤 User approves the artifact (or asks for changes, which are published and re-approved first).
- [x] Copy the approved artifact HTML to `docs/design/boards/0009-photos.html`.

### 2. Batches
- [x] `src/submit/batches.ts`: `BATCH_SIZE = 10`. Update its tests (criterion 2).
- [x] `src/submit/state.ts`: `batches` is always the list of shared batch indexes. Add `photosDownloaded`. Old saved states with `batches: null` load as `[]`.
- [x] `Submit.tsx`, up to 10 photos: one "Compartir N fotos" button; shared → "N fotos compartidas" (as today).
- [x] `Submit.tsx`, more than 10 photos: render the batch buttons from the start, with the text «Compartilas de a 10. En cada tanda elegí Google Fotos.». Step 2 is done when every batch is ticked.
- [x] Remove the "try all, then batches" path.

### 3. Refusal notice
- [x] `tryShare` returns the error name on refusal.
- [x] Show the red notice with the text and the error name; hide it on the next successful share.
- [x] `AbortError` shows nothing.

### 4. Download photos
- [x] "Descargar fotos" button and hint under the share buttons.
- [x] On tap: for each photo, one `<a download>` with its name, one after the other with a short pause.
- [x] Save `photosDownloaded`; show "N fotos guardadas en Descargas", "Descargar de nuevo" and the Google Fotos hint.
- [x] Step 2 body scrolls when it overflows.

### 5. Compare
- [x] In `tools/ui-compare/pages.mjs`, point `submit:album` at `0009-photos.html` with a fixture of 38 photos, one batch shared.
- [x] Replace `submit:album-batches` with `submit:album-few` (8 photos).
- [x] Add `submit:album-share-error` (stub throws `NotAllowedError`) and `submit:album-downloaded`.
- [x] `pnpm check:ui` green.

### 6. Docs
- [x] CLAUDE.md §2 "Submit" and "Photo" as in Decisions.

### 7. Verification
- [x] Criterion 1: typecheck, build, test, check:ui green.
- [x] Criterion 2: `pnpm test`.
- [x] Criterion 3: headless Playwright script against the dev server; delete it afterwards; no server left running.
- [x] Criterion 4: `pnpm check:ui` with zero mismatches.
- [ ] 👤 User: commit and push; the deploy is green.
- [ ] 📱 Criterion 5 on her phone.
- [ ] 📱 Criterion 6 on her phone.
