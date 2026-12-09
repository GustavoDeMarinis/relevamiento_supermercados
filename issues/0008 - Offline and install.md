# Issue 0008 — Offline and install

**Status:** closed · **Type:** feature
**Views:** https://claude.ai/artifact/7fhdsuRYEKCWiepeSn1dDi (icon C chosen by the user, 2026-12-09; first A, changed to C)

## Goal

She installs the app on her phone's home screen ("Relevamiento", list-with-tick icon). It opens
and works with no connection: load the Excel, survey, take photos, and download the
Finalizado. New versions arrive silently, without ever reloading while she works. This is
the last roadmap stage, closed by a real survey done end to end on her phone.

## Decisions

- **Name:** "Relevamiento", for both `name` and `short_name` (user, 2026-12-09).
- **Icon:** option C, a sheet with lines and a green tick on the Nord dark background
  (user, 2026-12-09: first A, then changed to C)
  (user, 2026-12-09).
  - The source is one SVG: `public/icon.svg`.
  - The PNGs are generated from it and committed: 192, 512, maskable 512, and a favicon.
  - The art sits inside the maskable safe zone, so Android's circle crop doesn't cut it.
- **PWA:** `vite-plugin-pwa` (CLAUDE.md §4), with the manifest below and a service worker
  that precaches the whole build, fonts included. Nothing is fetched at runtime from
  other origins.
  - **Manifest:** `display: standalone`, `orientation: portrait`, `theme_color` and
    `background_color` `#2e3440`, and `start_url` and `scope` set to the Pages base
    `/relevamiento_supermercados/`.
- **Updates:** silent, applied the next time she opens the app (user, 2026-12-09).
  - The new service worker downloads in the background and waits: no `skipWaiting`, no
    reload, no banner.
  - It takes over once every window of the app is closed. On Android, closing means
    swiping the app away from the recent apps.
  - Her data lives in IndexedDB and is never touched by an update.
- **Install:** through Chrome's own install prompt or its ⋮ menu → "Instalar app". There
  is no install button in the app (user, 2026-12-09).
- **Spike page removed:** `spike.html` and `src/spike/` leave the build and the repo
  (user, 2026-12-09). Their findings stay in issue 0001. `scripts/spike-patch.ts` is a
  local tool that reads the git-ignored samples, and it stays.
- **CI:** the deploy workflow also runs `pnpm test` before building (user, 2026-12-09).
  The tests that read the sample or real Excel files skip when the files are missing, as
  they are on GitHub.
- **No new screens:** no `check:ui` entries. The icon board is kept as
  `docs/design/boards/0008-icon.html` for the record.

## Acceptance criteria

1. `pnpm typecheck`, `pnpm build`, `pnpm test` and `pnpm check:ui` green.
2. `dist/` has `manifest.webmanifest` with the fields in Decisions, the 3 icons and a
   service worker. `dist/` has no `spike.html` and no spike code.
3. **Headless check** against `vite preview` (production build):
   - **Service worker:** it registers and controls the page after the first load.
   - **Offline:** with the network off, a reload still opens the app.
   - **Survey offline:** a synthetic Excel can be loaded, a price typed and a photo
     taken; after another reload the values and the photo are still there.
   - **Download offline:** step 1 of the wizard downloads the Finalizado.
4. **Headless update check:**
   - after a second, different build is served, the open page is not reloaded and keeps
     working;
   - once every page is closed and the app is opened again, the new build is the one
     running.
5. The deploy workflow runs `pnpm test`, and its run on GitHub is green.
6. 📱 **Install:** Chrome offers to install the app, or the ⋮ menu has "Instalar app".
   Once installed, the home screen shows "Relevamiento" with the list-with-tick icon. It opens
   full screen, without Chrome's address bar, and the loading screen is dark with the
   icon.
7. 📱 **Offline:** in airplane mode, the installed app opens.
   - She loads the Excel from Descargas, surveys a few products with photos, closes the
     app and reopens it: everything is still there.
   - Step 1 of the wizard downloads the Finalizado.
   - Steps 2 and 3 (Google Photos, mail) are done once she is back online.
8. 📱 **Real run:** a real weekly survey done end to end with the installed app,
   delivered with the album link to the 3 recipients.
9. 👤 After a later deploy, the installed app shows the new version once she has closed
   it fully and opened it again.

## Out of scope

- ❌ An in-app install button or an update banner (see Decisions).
- ❌ iOS or browsers other than Chrome on Android (CLAUDE.md §2).
- ❌ Background sync or push notifications: there is no backend.
- ❌ Uploading photos or sending mail without a connection: Google Photos and the mail app
  handle their own queue.

## Steps

### 1. Icon
- [x] Copy the icon artifact to `docs/design/boards/0008-icon.html`.
- [x] Write `public/icon.svg` from option C of the board (was A; redone after the user switched to C).
- [x] Generate and commit `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `favicon.png` from it, with a small script under `scripts/` (Playwright screenshot or similar, no new heavy dependency).
- [x] Check that the maskable icon's art sits inside the 80% safe circle (option C: farthest point ≈ 70 px of 76.8 px).

### 2. Remove the spike page
- [x] Delete `spike.html` and `src/spike/`.
- [x] Remove the `spike` input from `vite.config.ts`.
- [x] `pnpm build` produces no `spike.html`.

### 3. PWA
- [x] Add `vite-plugin-pwa` as a dev dependency. If pnpm asks to approve build scripts, add them to `allowBuilds` in `pnpm-workspace.yaml`.
- [x] Configure it in `vite.config.ts`: the manifest from Decisions, the icons, `registerType: 'prompt'` with no prompt shown (no `skipWaiting`, no `clientsClaim`), and precaching of every built asset (JS, CSS, HTML, fonts, icons).
- [x] Register the service worker from `src/main.tsx`, only in production builds.
- [x] Add `<link rel="icon">` with the favicon to `index.html`. The manifest link is injected by the plugin.

### 4. CI
- [x] Add `- run: pnpm test` to `.github/workflows/deploy.yml`, after typecheck and before build.
- [x] Check that `pnpm test` passes with no `.xlsx` in the repo root (move them aside temporarily, then put them back).

### 5. Docs
- [x] CLAUDE.md §4: the service worker is precache-only, and updates apply on the next open.
- [ ] CLAUDE.md §7: tick the line when the issue closes (after the 📱 steps).

### 6. Verification
- [x] Criterion 1: typecheck, build, test, check:ui green.
- [x] Criterion 2: inspect `dist/`.
- [x] Criterion 3: headless Playwright script against `vite preview`, using `context.setOffline(true)`; delete it afterwards.
- [x] Criterion 4: headless Playwright script with two builds served one after the other; delete it afterwards.
- [ ] 👤 User: commit and push.
- [ ] 👤 Criterion 5: the GitHub Actions run, with `pnpm test`, is green.
- [ ] 📱 Criterion 6: install.
- [ ] 📱 Criterion 7: offline.
- [ ] 📱 Criterion 8: a real survey end to end.
- [ ] 👤 Criterion 9: a later deploy arrives after closing and reopening the app.
