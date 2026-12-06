// Screens that `pnpm check:ui` compares against their boards. Empty until the first issue with views.
//
// Each entry: { board, screen, path, setup? }
//   board   file name in docs/design/boards/
//   screen  the data-ui-screen value to compare (e.g. "list" or "list:empty")
//   path    app path, served by Vite (base path is added automatically)
//   setup   optional async (page) => void that puts the app in the needed state
//           (use a synthetic Excel fixture, never the client files)
//
// Example:
//   { board: '0003-list.html', screen: 'list', path: '/', setup: async (page) => { await page.click('[data-ui=load]') } },
export const PAGES = []
