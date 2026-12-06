# Issue 0002 — UI compare tool

**Status:** closed · **Type:** chore (tooling)
**Views:** none (tooling; it compares the views of later issues)
**Depends on:** 0001 (project scaffold)

## Goal

Before the first screen is built, have one command, `pnpm check:ui`, that proves the app
matches its approved artifact: a static lint that keeps every colour and size in
`src/ui/tokens.css`, and a Playwright comparison of each screen against its board at
phone size, part by part, with side-by-side screenshots. A reduced port of
`los_restos_v2/tools/ui-compare` (no component gallery, no login, no API).

## Decisions

- Scope: reduced port — lint + per-screen compare + screenshots. No atom gallery.
- Own issue, done before the first issue with views.
- Boards: when the user approves an issue's artifact, its HTML is copied to
  `docs/design/boards/NNNN-<screen>.html`. The tool compares against that copy, never
  the live artifact.
- Styles: plain CSS with custom properties. Every token (`--color-*`, `--font-*`,
  `--text-*`, `--radius-*`, `--space-*`, `--size-*`) lives in `src/ui/tokens.css`; the
  rest of the CSS only uses `var(--…)`. Boards use the same variables, so board and app
  share one source of truth.
- Matching: both sides mark parts with the same `data-ui="<part>"` attribute (no selector
  map). Each phone frame in a board is `data-ui-screen="<screen>"`; state-strip items are
  `data-ui-screen="<screen>:<state>"`.

## Acceptance criteria

1. `pnpm ui:lint` fails, naming file and line, on: a hex / `rgb()` / `hsl()` colour, a
   `font-family` value, or a length (`px`, `rem`, `em`) other than `0`, `1px`, `2px`, in any
   `src/**/*.css` file except `src/ui/tokens.css`; and on any `style=` attribute in
   `src/**/*.tsx`. Media-query breakpoints are allowed. It passes on the current tree.
2. `pnpm ui:compare <board> <screen> <app-url>` opens the board frame and the app page at
   390×844 (deviceScaleFactor 1), and for every `data-ui` part present on either side
   reports `<part> · <prop>: app <v> ≠ board <v>` for: x, y, width, height (relative to
   the screen root, ±0.5px), padding, border, border-radius, background-color, color,
   font-family, font-size, font-weight, line-height, letter-spacing, text-transform; a
   part missing on one side is reported as missing. Exit 1 on any mismatch.
3. It writes `board.png`, `app.png` and `compare.png` (side by side) to
   `tools/ui-compare/out/` (git-ignored).
4. `pnpm ui:selftest` runs the comparison on two committed fixtures that differ in
   exactly one property of one part and passes only if exactly that mismatch is reported.
5. `pnpm check:ui` runs `ui:lint`, then `ui:compare` for every entry in
   `tools/ui-compare/pages.mjs` (empty for now, saying so), against a Vite server it
   starts on a free port and stops at the end; one summary line per step; exit 1 if any
   fails.
6. CLAUDE.md, the `/issue` skill and the `do-implement-issue` agent describe the board
   flow and require `pnpm check:ui` green for any issue with views.

## Out of scope

- ❌ The real tokens and the first board: filled by the first issue with views, from its
  approved artifact. `tokens.css` starts as an empty skeleton.
- ❌ Atom/component gallery (`/dev/ui`) and its spec board.
- ❌ Hover/focus state measuring (touch app; states are drawn as state strips instead).
- ❌ Page entries in `pages.mjs` and app-state setup (e.g. loading a survey): each UI
  issue adds its own, with a synthetic (made-up) Excel fixture — never the client files.

## Steps

### 1. Setup
- [x] Add `playwright` (pinned exact version) as a devDependency.
- [x] Install Chromium for Playwright (`pnpm exec playwright install chromium`) and confirm it launches headless on this machine (Manjaro); if it doesn't, stop and report.
- [x] Create `tools/ui-compare/` with `src/`, `fixtures/` and `out/`; add `tools/ui-compare/out/` to `.gitignore`.
- [x] Create `src/ui/tokens.css` with `:root {}` and a header comment listing the token families; import it from the app entry.
- [x] Create `docs/design/boards/` with a `README.md` stating: boards are copies of approved artifacts, named `NNNN-<screen>.html`, never edited by hand except to fix a disagreement the user approved.

### 2. Static lint (`tools/ui-compare/src/lint.mjs`)
- [x] Walk `src/**/*.css` except `src/ui/tokens.css`; flag hex, `rgb(`, `hsl(` colours.
- [x] Flag `font-family:` declarations.
- [x] Flag lengths in `px`/`rem`/`em` other than `0`, `1px`, `2px`, ignoring `@media` preludes.
- [x] Walk `src/**/*.tsx`; flag `style=` attributes.
- [x] Print `file:line · rule · snippet` per hit; exit 1 if any.
- [x] Add script `ui:lint`; run it on the current tree: green.

### 3. Compare engine (`tools/ui-compare/src/`)
- [x] `lib.mjs`: launch Chromium; open a board file (local path) and an app URL in contexts of 390×844, deviceScaleFactor 1; wait for fonts and network idle; collect app console errors.
- [x] `engine.mjs`: in-page measure of the screen root (`[data-ui-screen=X]` on the board, `[data-ui-screen=X]` or `body` on the app) and of every `[data-ui]` inside it: box relative to the root plus the computed styles of criterion 2 (first instance per name).
- [x] `engine.mjs`: diff the two measures (boxes ±0.5px, styles exact, missing parts) and format each mismatch as one line.
- [x] `shots.mjs`: screenshot the board frame and the app root; compose `compare.png` side by side.
- [x] `compare.mjs` CLI `pnpm ui:compare <board> <screen> <app-url>`; prints mismatches and app console errors; exit 1 on any mismatch.

### 4. Self-test
- [x] `fixtures/board.html`: one `data-ui-screen="fixture"` frame with three parts (`title`, `button`, `row`) styled through CSS variables.
- [x] `fixtures/app.html`: the same, with `button` padding changed by 2px.
- [x] `ui:selftest` script: runs the compare on the fixtures and passes only if the single reported mismatch is `button · padding`.
- [x] Run `pnpm ui:selftest`: green.

### 5. `check:ui`
- [x] `tools/ui-compare/pages.mjs`: exported array of `{ board, screen, path, setup? }` (`setup` = optional async Playwright function that puts the app in the needed state); empty, with a comment showing one example entry.
- [x] `check.mjs`: run `ui:lint`; if `pages.mjs` has entries, start Vite on a free port, run each compare, stop Vite by PID; print one summary line per step and "no pages configured" when empty; exit 1 if any step fails.
- [x] Add script `check:ui`; run it: green (lint ok, no pages).

### 6. Docs and workflow
- [x] CLAUDE.md §4: add the styling rule (tokens only in `src/ui/tokens.css`, `var(--…)` elsewhere, no inline styles) and the `data-ui` / `data-ui-screen` convention.
- [x] CLAUDE.md §5.2: add the board flow — artifact drawn with the tokens and `data-ui` hooks → user approves → copy to `docs/design/boards/` → screen added to `pages.mjs` → `pnpm check:ui` green.
- [x] `/issue` skill §4: artifacts define the tokens as CSS variables in one `:root` block, use only `var(--…)`, mark every phone frame and state-strip item with `data-ui-screen` and every part with `data-ui`; issues with views include the steps "copy approved board" and "add screen to `pages.mjs`".
- [x] `do-implement-issue` agent §3: UI verification is `pnpm check:ui` (real headless Chromium, so UI is no longer "code inspection only"); a board/app disagreement the agent can't resolve by matching the board is reported, not decided.
- [x] CLAUDE.md §7: add the line `0002 — UI compare tool` after 0001.

### 7. Verification
- [x] Criterion 1: introduce a hex colour in a scratch CSS file under `src/`, run `pnpm ui:lint`, see it fail naming the file and line; remove it; green again.
- [x] Criteria 2–4: `pnpm ui:selftest` green; `tools/ui-compare/out/compare.png` exists and shows both sides.
- [x] Criterion 5: `pnpm check:ui` green with "no pages configured".
- [x] Criterion 6: CLAUDE.md, `/issue` and `do-implement-issue` contain the rules above.
- [x] `pnpm typecheck` and `pnpm build` still green.
- [x] 👤 Open `tools/ui-compare/out/compare.png` and confirm the side-by-side looks usable.

> Confirmed by the user, 2026-12-06: `compare.png` is usable; loading `tokens.css` via `<link>`
> in `index.html` is accepted until the app has a JS entry (Stage 1 moves the import there).
