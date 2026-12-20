# CLAUDE.md — Relevamiento de precios (Android PWA)

> Operating document for Claude: what this project is, the decisions already made, how
> work is organised, and the rules for doing it. Read it whole before any task.

---

## 0. Golden rule: ask, don't assume

**If anything is unclear, ambiguous, or not covered by this document or the current
issue, stop and ask the user (`AskUserQuestion`, recommended option first and marked
"(Recommended)").** Do not fill gaps with your own judgment, even when the answer
seems obvious. This applies to requirements, UX details, naming, scope, tooling and
anything outward-facing (creating the GitHub repo, publishing, pushing).

Exceptions: purely internal implementation details that no user would notice (variable
names, file layout inside a module) can follow the conventions in §6 without asking.

---

## 1. Purpose

A mobile web app for the user's wife, who walks supermarket aisles surveying prices.

She receives an Excel by email listing ~400 products. In the store, for each product,
she records:

- **Price**: a number with up to 2 decimals.
- **Offer**: a toggle; writes `A` in the Excel when on.
- **Photo**: taken with the phone camera; writes `F` in the Excel when present.

At the end she sends by email the same Excel filled in (`<name> - Finalizado.xlsx`)
plus a link to a Google Photos album with all the photos.

**Guiding priorities:** simple and clear for a non-technical user, works fully offline,
never loses data, low battery use.

---

## 2. Decisions made (do not reopen without the user)

| Decision | Choice |
|---|---|
| Platform | PWA for Chrome on Android only. No APK, no iOS. |
| Hosting | GitHub Pages on the user's GitHub account (public repo; free plan). Created only with the user's confirmation. |
| Connectivity | 100% offline. No backend, no Google API, no account login. |
| Persistence | Everything (survey state + photos) autosaved locally (IndexedDB) on every change. Request persistent storage. |
| Store surveyed | Only the **"YAGUAR - TIGRE"** block of the survey sheet (`Consolidado` in the first sample). Locate it by its row-1 header text, not by column position. The sheet is the first one (workbook order) whose row 1 has that block, whatever its name. |
| Other sheets | Untouched. |
| Excel output | Patch only the changed cells of the original file (edit the sheet XML inside the zip). Everything else — styles, hidden columns, merged cells, freeze panes, autofilter, external-link formulas, other sheets — must stay byte-identical where possible. Libraries that rewrite the whole workbook (e.g. SheetJS community) are not acceptable. |
| Output name | `<original name> - Finalizado.xlsx`. If the input already ends in ` - Finalizado`, do not add it again. |
| Price | Stored as a number (int when whole, e.g. `3699`; float otherwise, e.g. `3739.91`). Max 2 decimals. Comma typed is silently turned into a dot. **No other validation.** |
| Offer | Toggle → `A` / empty. |
| Photo | One photo per product. Taking it writes `F`; deleting it removes `F`; "edit" retakes it (replaces). Uses the native camera (`<input type="file" accept="image/*" capture>`), not an in-app camera. Photos live in the app (IndexedDB) and are taken out by sharing or by "Descargar fotos". |
| Photo file name | Value of column D (product name) + `.jpg`. Characters invalid in file names (e.g. `/`) are replaced with `-`; duplicate names get ` (2)`, ` (3)`… |
| Empty fields | Any combination is valid (F without price, A without F, etc.). |
| List navigation | One scrolling list grouped by column A ("Main Grupo") with sticky category headers, a "Go to category" index and a text search (name / code / EAN). **Not** paginated, no swipe. If column A is empty, show the list ungrouped. **No** pending filter or progress counter: most products stay empty in a real survey, so "pending" means nothing (user, 2026-12-09). She can mark a category as **completed** with a round button in its header: it folds down to its header ("Completa", green tick), shows with a grey name and a tick in "Go to category", and a search still shows its products. Saved on the phone (IndexedDB key `completed`), wiped with the survey, never written to the Excel (user, 2026-12-20). |
| Submit | A 3-step wizard that remembers its step: (1) generate the Excel and save it to Descargas; (2) guided album: copy album name `<name> - dd-mm-yy` (submit date), share the photos via the Android share sheet (Web Share API) to Google Photos in batches of 10 (a refusal is shown on screen), paste the album link back; "Descargar fotos" saves a copy of every photo to Descargas; (3) open the phone's default mail app (Outlook for her) via `mailto:` with subject `<name> - Finalizado` and body `Buenos días. Adjunto la lista de ofertas y el link con las fotos correspondientes a esta semana.\nLink: <link>\n\nSaludos!` filled in (without a link: `Buenos días. Adjunto la lista de ofertas correspondiente a esta semana.\n\nSaludos!`); she attaches the Excel, which step (1) saved to Descargas (the app shows its file name). Chrome Android can't share `.xlsx` through the Web Share API (issue 0001). The "Para" addresses are saved once on her phone (IndexedDB key `recipients`, kept when a new Excel is loaded) and go in the `mailto:`; they are never in the repo, which is public. |
| Album creation | Manual, by her, in Google Photos. The app only helps (copy name, share photos, paste link). |
| Surveys in progress | Only one at a time. Loading a new Excel asks for confirmation, then wipes the previous survey and its photos. |
| Corrections | She can load a `- Finalizado` file: prices, A and F are pre-filled. F marks whose photo is no longer in the app are kept unless she removes them. |
| Language | Code, docs, issues and skills in **English**. **UI strings in Spanish (Argentina)** — the user is Spanish-speaking. |
| Future Excel variations | Unknown. Be flexible where it's cheap (find headers by text), no over-engineering. A new format means a new issue. |

---

## 3. The Excel format (from the sample files)

Sample files live in the repo root (`Excel Entrada.xlsx`, `Excel Salida.xlsx`) and are
**git-ignored**: they contain real client data and the repo is public. Never commit
them or copy their contents into committed files beyond what is described here.

- Sheets: `Consolidado`, `MM`, `PROV`, `FLYER FDS`, `GIGA`, `NAVIDAD`. Only
  `Consolidado` changes.
- `Consolidado` row 1: store names in merged cells, one block of 3 columns per store
  (F:H, I:K, L:N, O:Q, R:T, U:W). "YAGUAR - TIGRE" is I:K in the sample.
- Row 2: headers — `Main Grupo`, `Grupo`, `# Artículo`, `Artículo`, `EAN`, then
  `PRECIO `, `OFERTA LETRA A`, `FOTO` per store (note the trailing space in `PRECIO `).
- Rows 3–423: products (421). Rows after that are empty: stop at the first row without
  `# Artículo`.
- Column A (Main Grupo, hidden) is the category: 57 distinct values in the sample. Some
  text has broken encoding (`PA?ALES`) — display as-is.
- In the input, every store column except the surveyed one is hidden.
- Freeze panes at A3, autofilter A2:E423, an external-link formula in `NAVIDAD`.
- Second variant (real survey file, Dec 2026): a single sheet named `MM DIC 02` (the
  name changes per order), saved by LibreOffice, no freeze panes or autofilter, with
  drawings, and some prices typed as text with a comma (`2992,18`). Read as prices; left
  as text in the output unless she edits that product.
- The sample output has a stray formula `=D398:J423` in J423: a human mistake, not a
  requirement.

---

## 4. Architecture

- Vite + TypeScript (strict, no `any`) + Preact. Static build served from GitHub Pages.
- Service worker (vite-plugin-pwa): precache-only (the whole build, fonts included), no runtime fetches. Updates download in the background and apply the next time the app is opened with all windows closed: no `skipWaiting`, no reload, no banner. Registered from `src/main.tsx` in production only.
- IndexedDB for the survey and photo blobs.
- JSZip to read the xlsx and patch `xl/worksheets/sheetN.xml` in place.
- Photos downscaled in the browser before storing (longest side ~2000 px, JPEG) so
  price tags stay readable.
- No background work, no polling, no timers while idle (battery).
- **Styling**: plain CSS with custom properties. Every colour, font family, font size,
  radius, spacing and fixed size is a token (`--color-*`, `--font-*`, `--text-*`,
  `--radius-*`, `--space-*`, `--size-*`) defined only in `src/ui/tokens.css`; the rest of
  the CSS uses `var(--…)`. No inline `style=` in TSX. `pnpm ui:lint` enforces it.
- **UI hooks**: every part of a view that must match its board carries
  `data-ui="<part>"`; each screen root is `data-ui-screen="<screen>"` (state-strip items:
  `data-ui-screen="<screen>:<state>"`). Boards and the app use the same attributes, so
  `pnpm ui:compare` matches parts by name, with no selector map.

Exact libraries and folder layout are settled in the first implementation issue; any
change to this section goes through the user.

---

## 5. How work is organised

### 5.1 Issues

**Every piece of work has a document in `issues/` before it starts.** Written with
`/issue`, implemented with `/implement-issue`, committed with `/commit`.

- File name: `issues/NNNN - <Title>.md` — 4-digit number, next free one, e.g.
  `issues/0001 - Risk spikes.md`.
- Short header (goal, artifact link if any, acceptance criteria), then the body: a
  list of **granular, sequential steps with a checkbox each, grouped by sections**, so
  it's always clear which step we're on. Template in `.claude/skills/issue/SKILL.md`.
- Steps are ticked `[x]` as they are done, never deleted.

### 5.2 Artifacts for views

**If an issue involves a view, an artifact is published showing it, and its link goes
in the issue.** One artifact per issue. It shows every screen the issue touches and
every state of each component (empty, filled, with photo, offer on, etc.), at phone
size, with the UI text in Spanish. The user approves it before implementation.

**Board flow:** artifact drawn with the tokens as CSS variables and the `data-ui` /
`data-ui-screen` hooks → user approves → its HTML is copied to
`docs/design/boards/NNNN-<screen>.html` → the screen is added to
`tools/ui-compare/pages.mjs` → `pnpm check:ui` is green. Any issue with views requires
`pnpm check:ui` green before it closes. Boards are never edited by hand, except to fix a
disagreement the user approved.

### 5.3 Git

- Local repo, branch `main`. Commits only when the user asks (`/commit`).
- The GitHub repo is created and pushed only with the user's explicit confirmation.
- Never commit `*.xlsx` or anything with client data.

---

## 6. Conventions

- TypeScript strict, no `any`.
- UI text in Spanish (Argentina), short and plain. Big touch targets: she uses it
  one-handed in an aisle.
- Code comments in English, sparse.
- Things that need her phone (camera, share sheet, install, offline on device) cannot
  be verified here: issues mark them 📱. Other steps only the user can do (GitHub
  settings, pushing, opening a file in Excel) are marked 👤. Claude never ticks 📱 or 👤
  steps; the user confirms them.

---

## 7. Roadmap

Each stage becomes one issue (or more) when it's written. Tick when the issue closes.

- [x] 0001 — Risk spikes: xlsx patching reproduces `Excel Salida.xlsx`; photos share to
      Google Photos keeping their names; `.xlsx` can't be shared, so mail = download + `mailto:`.
- [x] 0002 — UI compare tool: `pnpm check:ui` (token lint + Playwright compare of
      each screen against its approved board).
- [x] 0003 — Survey products: load the Excel, product list, price / offer / photo (take,
      view, retake, delete), autosave, re-import a Finalizado. Dark theme.
- [x] 0005 — Excel format variations: find the sheet by its YAGUAR - TIGRE block (any
      name), read text prices with a comma. Done before 0004.
- [x] 0004 — List navigation: pinned category headers, "Ir a categoría" index, search
      by name / code / EAN. No pending filter or progress counter.
- [x] 0006 — Submit wizard: download the Excel, guided album (copy name, share photos,
      paste link), Gmail via `mailto:`; remembers its step.
- [x] 0007 — Mail texts and recipients: new body, "el mail" instead of "Gmail" (she sends
      from Outlook), recipients saved on her phone and filled in "Para".
- [ ] 0009 — Share photos in batches and download them: batches of 10 from the start, refusal
      shown, "Descargar fotos" to Descargas. Urgent, before closing 0008.
- [ ] 0010 — Completed categories: a round button on each category header folds it as
      completed; ticked and grey in "Ir a categoría"; saved on the phone.
- [ ] 0008 — Offline and install: PWA ("Relevamiento", list-with-tick icon), works offline, silent
      updates on next open, spike page removed, tests in CI, real survey end to end.
