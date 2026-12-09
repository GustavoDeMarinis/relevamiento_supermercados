# Issue 0004 — List navigation

**Status:** open · **Type:** feature
**Views:** https://claude.ai/artifact/E4zdw1Un5p5XGDCM9voxGA (pending the user's approval)

## Goal

With 400+ products she must reach the one in her hand quickly. The list gets category
headers that stay pinned at the top while scrolling, a "Ir a categoría" index that jumps
to any category, and a search by name, code or EAN. Everything stays editable from any
of these views.

## Decisions

- No "pending" concept: no pending-only filter and no progress counter. In a real survey
  more than half of the products stay completely empty (not found in the store), so
  "pending" would not mean anything (user, 2026-12-09). CLAUDE.md §2 updated.
- Categories come from column A (Main Grupo), in Excel order (the file is already
  sorted by it). Each header shows the name and its product count ("11 productos",
  "1 producto"). If no product has a category, the list has no headers and the
  "Ir a categoría" button is hidden.
- Header actions, left to right: search, "Ir a categoría", menu ⋮.
- "Ir a categoría": a sheet almost full height with every category and its count; the
  category whose header is currently pinned is highlighted; tapping one scrolls its
  header to the top and closes the sheet.
- Search: the header turns into a search bar (back, field, ✕ to clear). Matches name,
  code or EAN as a substring, ignoring case and accents. Results keep their category
  headers, with a "N productos" line on top. Empty query shows the whole list. No match
  shows "No encontré “<texto>”" + hint. Back closes the search and returns to the list
  where she was.
- Filtering runs on each keystroke (421 items; no debounce timers).
- Android back closes the index sheet and the search (same history handling as 0003).
- Look and copy: exactly the approved artifact.

## Acceptance criteria

1. `pnpm typecheck`, `pnpm build`, `pnpm test` and `pnpm check:ui` green.
2. Unit tests for the search matcher: `aceite` matches `ACEITE…`; `cafe` matches
   `CAFÉ…`; a code and a partial EAN match; `xyz` matches nothing; empty query matches all.
3. Unit test: grouping returns categories in Excel order with correct counts, and no
   groups when column A is empty everywhere.
4. Headless check (synthetic fixture): scrolling pins the current category header; the
   index highlights it; tapping another category brings its header to the top; search
   narrows the rows, a price typed in a result is saved and still there after closing
   the search; back closes the search and the index.
5. `pnpm check:ui` compares `docs/design/boards/0004-navigation.html` with zero
   mismatches: `list`, `list:categories` (root: sheet), `search`, `search:idle`
   (root: search bar), `search:empty` (root: empty state). The 0003 entries stay green.
6. 📱 On her phone, with the real Excel: scroll and see the pinned header; jump to a
   far category; search by part of a name and by EAN; edit a found product; back closes
   search and index.

## Out of scope

- ❌ Pending filter and progress counter (dropped, see Decisions).
- ❌ Barcode scanning with the camera.
- ❌ Remembering the scroll position across app restarts (it opens at the top).
- ❌ Submit and offline install (later issues).

## Steps

### 1. Approval and board
- [ ] 👤 User approves the artifact (or asks for changes, which are published and re-approved first).
- [ ] Copy the approved artifact HTML to `docs/design/boards/0004-navigation.html`.

### 2. Pure helpers (`src/survey/`)
- [ ] `search.ts`: `normalize(text)` (lowercase, strip accents/diacritics, collapse spaces) and `matches(product, query)` over name, code and EAN.
- [ ] `groups.ts`: `groupByCategory(products)` → ordered `{ category, products }[]`, or a single ungrouped group when no product has a category.
- [ ] Tests for criteria 2 and 3.

### 3. Category headers
- [ ] Render the list as groups with a `cat-header` (name + count, singular/plural) before each group's rows.
- [ ] Pin headers with `position: sticky` under the app header (CSS only, no scroll listeners).
- [ ] Hide headers when the list is ungrouped.

### 4. "Ir a categoría"
- [ ] Header gets the search and "Ir a categoría" icon buttons (hidden categories button when ungrouped), before the existing menu.
- [ ] Track the current category with an `IntersectionObserver` on the headers (no scroll polling).
- [ ] Sheet with title, ✕ and one button per category with its count; current one highlighted.
- [ ] Tapping a category scrolls its header to the top and closes the sheet.
- [ ] Opening the sheet pushes a history state; Android back / ✕ / scrim tap closes it.

### 5. Search
- [ ] Search button swaps the header for the search bar and focuses the field.
- [ ] Filter on each input with `matches`; keep category headers for the results; show the "N productos" line.
- [ ] Empty query shows the full list (no count line, matching `search:idle`).
- [ ] No results shows the empty state with the typed text.
- [ ] ✕ clears the query and keeps the field focused.
- [ ] Rows in results are the same editable rows (price, offer, photo, viewer).
- [ ] Opening search pushes a history state; back (button or Android) closes it and restores the list scroll position.

### 6. Compare
- [ ] Add the five screens of criterion 5 to `tools/ui-compare/pages.mjs` with their setups (synthetic fixture with the board's sample products and categories).
- [ ] `pnpm check:ui` green, 0003 entries included.

### 7. Verification
- [ ] Criterion 1: typecheck, build, test, check:ui green.
- [ ] Criteria 2–3: `pnpm test`.
- [ ] Criterion 4: headless Playwright script against the dev server; delete it afterwards.
- [ ] Criterion 5: `pnpm check:ui` zero mismatches on every entry.
- [ ] 👤 User: commit and push; the deploy is green.
- [ ] 📱 Criterion 6 on her phone.
