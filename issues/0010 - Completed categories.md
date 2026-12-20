# Issue 0010 — Completed categories

**Status:** open · **Type:** feature
**Views:** https://claude.ai/artifact/HP3X8dSjVVeJKgqkMCQokK (approved 2026-12-20)

## Goal

She asked to mark a category as completed once she's done with its aisle. A completed
category folds down to its header, so the list gets shorter as she goes and she can see
at a glance what's left.

## Decisions

- **What happens when it's marked (user, 2026-12-20):** the category **folds**.
  - Its products are hidden and only its header stays.
  - The header shows the name in green, the text "Completa" instead of the count, and a
    filled tick.
- **Where she marks it (user, 2026-12-20):** a round button at the right of the
  category header (touch target `--size-touch`).
  - Pending: an empty circle. Tapping it marks the category complete and folds it.
  - Completed: a green tick. Tapping it unmarks the category and unfolds it.
  - There is no confirmation: the change is harmless and undoes with one tap.
- **"Ir a categoría" (user, 2026-12-20):**
  - Completed categories stay in their place, with a green tick and the name in grey
    (`--color-disabled`).
  - Tapping one jumps to its folded header.
- **Search:** results show every match, including products of completed categories.
  - During a search, category headers have no round button.
  - When the search is closed, the folding is back as it was.
- **No categories:** if column A is empty, the list has no headers, so nothing can be
  marked (unchanged from 0004).
- **Storage:**
  - Completed categories are saved on the phone (IndexedDB key `completed`, a list of
    category names) on every tap.
  - Loading a new Excel wipes them with the rest of the survey. Re-importing a
    Finalizado starts with none completed.
  - They never touch the Excel output.
- **Compare:**
  - The category header grows to `--size-touch` tall. This changes the 0004 screens
    `list`, `list:categories` and `search`, so their compare entries move to the 0010
    board `docs/design/boards/0010-categories.html` (screens `list`, `list:categories`,
    `cat:open`, `cat:done`, `cat:search`).
  - 0004 keeps only the entries whose look doesn't change (`list:no-categories`,
    `search:idle`, `search:empty`).

## Acceptance criteria

1. `pnpm typecheck`, `pnpm build`, `pnpm test` and `pnpm check:ui` green.
2. **Unit test:** the list of visible products hides the products of completed
   categories, and shows them all while a search is active.
3. **Headless check** (synthetic fixture with 3 categories):
   - Tapping the circle of the first category hides its products and shows "Completa"
     and the tick.
   - The state survives a reload.
   - "Ir a categoría" shows that category with a tick.
   - A search for one of its products finds it.
   - Tapping the tick again shows its products.
   - Loading another Excel starts with no category completed.
4. `pnpm check:ui` compares the five 0010 screens with zero mismatches, and every other
   entry stays green.
5. 📱 **On her phone:** she marks and unmarks categories while surveying. Folding and
   unfolding works, and after closing and reopening the app, the completed ones are
   still folded.

## Out of scope

- ❌ **Marking a category completed automatically** (e.g. when every product has a
  price): most products stay empty in a real survey (CLAUDE.md §2).
- ❌ **Counters or progress** ("12 de 57 completas"): CLAUDE.md §2 rules out progress
  counters.
- ❌ **Moving completed categories to the end or hiding them from the index:** the user
  chose fold in place.

## Steps

### 1. Approval and board
- [x] 👤 User approves the artifact (or asks for changes, which are published and re-approved first).
- [x] Copy the approved artifact HTML to `docs/design/boards/0010-categories.html`.

### 2. State
- [x] `src/survey/store.ts`: `loadCompleted()` / `saveCompleted(names)` on IndexedDB key `completed`. `createSurvey` wipes it as part of `clear()`.
- [x] A pure helper that, given the groups, the completed names and whether a search is active, returns which groups are folded. Add its unit test (criterion 2).

### 3. Category header
- [x] `App.tsx`: the category header gets the round button (`cat-check` / `cat-check-on`), its `aria-label` and `aria-pressed`. Tapping toggles and saves.
- [x] A completed header uses `cat-header-done`, the green name and the text "Completa". Its products are not rendered.
- [x] During a search: headers without the button, and every match shown.
- [x] `app.css`: the header and button rules from the board (`.cat-header`, `.cat-text`, `.cat-check`, `.cat-check-on`, `.cat-header-done`, `.cat-search`).

### 4. "Ir a categoría"
- [x] Completed items get `cat-item-done`, the tick (`cat-item-tick`) and the grey name; the CSS comes from the board.
- [x] Jumping to a completed category scrolls to its folded header.

### 5. Compare
- [x] In `tools/ui-compare/pages.mjs`, move 0004 `list`, `list:categories` and `search` to the 0010 board (`list` and `list:categories` with two completed categories, as drawn).
- [x] Add `cat:open`, `cat:done` and `cat:search` (roots at the category header).
- [x] `pnpm check:ui` green.

### 6. Docs
- [x] CLAUDE.md §2 "List navigation": add the completed-category fold.

### 7. Verification
- [x] Criterion 1: typecheck, build, test, check:ui green.
- [x] Criterion 2: `pnpm test`.
- [x] Criterion 3: headless Playwright script against the dev server; delete it afterwards; no server left running.
- [x] Criterion 4: `pnpm check:ui` with zero mismatches.
- [ ] 👤 User: commit and push; the deploy is green.
- [ ] 📱 Criterion 5 on her phone.
