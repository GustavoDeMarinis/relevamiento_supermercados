// Screens that `pnpm check:ui` compares against their boards.
//
// Each entry: { board, screen, path, setup?, root? }
//   board          file name in docs/design/boards/
//   screen         the data-ui-screen value to compare (e.g. "list" or "list:menu")
//   path           app path, served by Vite (base path is added automatically)
//   setup          optional async (page) => void that puts the app in the needed state
//                  (synthetic Excel fixture only, never the client files)
//   root           optional selector of a component drawn alone in the board; resolved inside the
//                  screen on both sides, and everything is measured relative to it
import { tsImport } from 'tsx/esm/api'

const { buildFixture } = await tsImport('../../src/excel/fixture.ts', import.meta.url)

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const { FIXTURE_PRODUCTS } = await tsImport('../../src/excel/fixture.ts', import.meta.url)
// The 0003 boards draw a list without categories.
const NO_CATEGORY = FIXTURE_PRODUCTS.map((p) => ({ ...p, category: '' }))
const plain = Buffer.from(await buildFixture({ products: NO_CATEGORY }))
const filled = Buffer.from(await buildFixture({ products: NO_CATEGORY, withValues: true }))
const other = Buffer.from(await buildFixture({ products: FIXTURE_PRODUCTS.slice(0, 3) }))

// The 0004 boards draw categories: 11 + 3 + 8 products (names are synthetic).
const NAV_NAMES = [
  'ACEITE GIRASOL SOL DORADO BTX1.5L',
  'ACEITE OLIVA EXTRA DEL VALLE BTX500ML',
  'ACEITE MEZCLA COCINERA BTX900ML',
  ...Array.from({ length: 8 }, (_, i) => `VINAGRE DE ALCOHOL MODELO ${i + 1} BTX500ML`),
  'AGUA SIN GAS MONTAÑA BTX2L',
  'AGUA SABORIZADA POMELO FRESCA BTX1.5L',
  'AGUA CON GAS SERRANA BTX2L',
  ...Array.from({ length: 8 }, (_, i) => `ARROZ LARGO FINO MARCA ${i + 1} PQX1KG`),
]
const NAV_PRODUCTS = NAV_NAMES.map((name, i) => ({
  category: i < 11 ? 'ACEITES COMESTIBLES' : i < 14 ? 'AGUAS' : 'ARROZ',
  code: String(2001 + i),
  name,
  ean: String(7790000000017 + i * 7),
}))
const nav = Buffer.from(await buildFixture({ products: NAV_PRODUCTS }))
const navPlain = Buffer.from(await buildFixture({ products: NAV_PRODUCTS.map((p) => ({ ...p, category: '' })) }))

const excel = (page) => page.locator('input[type=file][accept*=xlsx]')
const row = (n) => `.list .row:nth-child(${n})`

async function load(page, buffer, name = 'Ofertas Yaguar Diciembre.xlsx') {
  await page.locator('[data-ui-screen="start"]').waitFor()
  await excel(page).setInputFiles({ name, mimeType: XLSX, buffer })
  await page.locator('[data-ui-screen="list"]').waitFor()
}

/** A JPEG made in the page, so no image file is needed. */
async function jpeg(page) {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 300
    c.height = 200
    const g = c.getContext('2d')
    g.fillStyle = '#c94b3f'
    g.fillRect(0, 0, 300, 200)
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (const x of bytes) s += String.fromCharCode(x)
    return btoa(s)
  })
  return Buffer.from(b64, 'base64')
}

async function takePhoto(page, n) {
  const buffer = await jpeg(page)
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator(`${row(n)} .photo-btn`).click()])
  await chooser.setFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer })
  await page.locator(`${row(n)} .photo-done`).waitFor()
}

/** The list as drawn in the board: some prices, offers and photos. */
async function fillList(page) {
  await load(page, plain)
  await page.locator(`${row(1)} .price-input`).fill('5499.01')
  await page.locator(`${row(1)} .offer`).click()
  await takePhoto(page, 1)
  await page.locator(`${row(2)} .price-input`).fill('1319')
  await page.locator(`${row(4)} .price-input`).fill('987.86')
  await takePhoto(page, 4)
  await page.locator(`${row(5)} .offer`).click()
}

/** Rows of the 0004 fixture, found by name (they sit inside category groups). */
const named = (page, name) => page.locator('.list .row', { hasText: name }).first()

async function takePhotoOf(page, name) {
  const buffer = await jpeg(page)
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), named(page, name).locator('.photo-btn').click()])
  await chooser.setFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer })
  await named(page, name).locator('.photo-done').waitFor()
}

/** The categorised list as drawn in the 0004 board. */
async function fillNav(page) {
  await load(page, nav)
  const first = named(page, 'ACEITE GIRASOL')
  await first.locator('.price-input').fill('5499.01')
  await first.locator('.offer').click()
  await takePhotoOf(page, 'ACEITE GIRASOL')
  await named(page, 'ACEITE MEZCLA').locator('.price-input').fill('2310')
  await named(page, 'AGUA SIN GAS').locator('.price-input').fill('987.86')
  await takePhotoOf(page, 'AGUA SIN GAS')
  await page.locator('.list').evaluate((el) => (el.scrollTop = 0))
}

const searchFor = async (page, text) => {
  await page.locator('[data-ui=search-btn]').click()
  await page.locator('[data-ui=search-input]').fill(text)
}

const showLast = (page) => page.locator(`${row(7)}`).scrollIntoViewIfNeeded()

const B = '0003-survey.html'
export const PAGES = [
  { board: B, screen: 'start', path: '/', setup: (page) => page.locator('[data-ui-screen="start"]').waitFor() },
  {
    board: B,
    screen: 'start:error',
    path: '/',
    root: '.error',
    setup: async (page) => {
      await page.locator('[data-ui-screen="start"]').waitFor()
      await excel(page).setInputFiles({ name: 'x.xlsx', mimeType: XLSX, buffer: Buffer.from('no es un excel') })
      await page.locator('[data-ui-screen="start:error"]').waitFor()
    },
  },
  // The header grew search and categories buttons in 0004; its board covers it (user, 2026-12-09).
  { board: B, screen: 'list', path: '/', root: '.list', setup: fillList },
  {
    board: B,
    screen: 'list:menu',
    path: '/',
    root: '.scrim',
    setup: async (page) => {
      await load(page, plain)
      await page.locator('[data-ui=menu]').click()
      await page.locator('[data-ui=sheet]').waitFor()
    },
  },
  {
    board: B,
    screen: 'list:replace',
    path: '/',
    root: '.dialog',
    setup: async (page) => {
      await fillList(page)
      await page.locator('[data-ui=menu]').click()
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-ui=sheet-item]').click()])
      await chooser.setFiles({ name: 'Otro.xlsx', mimeType: XLSX, buffer: other })
      await page.locator('.dialog').waitFor()
    },
  },
  {
    board: B,
    screen: 'photo:confirm-delete',
    path: '/',
    root: '.dialog',
    setup: async (page) => {
      await fillList(page)
      await page.locator(`${row(1)} .photo-done`).click()
      await page.locator('[data-ui=delete]').click()
      await page.locator('.dialog').waitFor()
    },
  },
  {
    board: B,
    screen: 'row:empty',
    path: '/',
    root: '.row:last-child',
    setup: async (page) => {
      await load(page, plain)
      await showLast(page)
    },
  },
  {
    board: B,
    screen: 'row:full',
    path: '/',
    root: '.row:last-child',
    setup: async (page) => {
      await load(page, plain)
      await page.locator(`${row(7)} .price-input`).fill('1249.5')
      await page.locator(`${row(7)} .offer`).click()
      await takePhoto(page, 7)
      await showLast(page)
    },
  },
  {
    board: B,
    screen: 'row:f-missing',
    path: '/',
    root: '.row:last-child',
    setup: async (page) => {
      await load(page, filled)
      await showLast(page)
    },
  },
  {
    board: B,
    screen: 'row:f-missing-menu',
    path: '/',
    root: '.sheet',
    setup: async (page) => {
      await load(page, filled)
      await showLast(page)
      await page.locator(`${row(7)} .photo-missing`).click()
      await page.locator('.sheet').waitFor()
    },
  },
  {
    board: B,
    screen: 'list:file-error',
    path: '/',
    root: '.banner-error',
    setup: async (page) => {
      await load(page, plain)
      await page.locator('[data-ui=menu]').click()
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-ui=sheet-item]').click()])
      await chooser.setFiles({ name: 'x.xlsx', mimeType: XLSX, buffer: Buffer.from('no es un excel') })
      await page.locator('.banner-error').waitFor()
    },
  },
  {
    board: B,
    screen: 'list:photo-error',
    path: '/',
    root: '.banner-error',
    setup: async (page) => {
      await load(page, plain)
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator(`${row(1)} .photo-btn`).click()])
      await chooser.setFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no es una imagen') })
      await page.locator('.banner-error').waitFor()
    },
  },
  {
    board: B,
    screen: 'list:reimported',
    path: '/',
    root: '.banner',
    setup: (page) => load(page, filled),
  },
  {
    board: B,
    screen: 'photo',
    path: '/',
    setup: async (page) => {
      await fillList(page)
      await page.locator(`${row(1)} .photo-done`).click()
      await page.locator('.v-img img').waitFor()
    },
  },
]

const N = '0004-navigation.html'
PAGES.push(
  { board: N, screen: 'list', path: '/', setup: fillNav },
  {
    board: N,
    screen: 'list:no-categories',
    path: '/',
    // Drawn in a short frame: compare its header (disabled categories button). Rows are covered by
    // the 0003 entries; the absence of category headers by the headless check (criterion 4).
    root: '.header',
    setup: (page) => load(page, navPlain),
  },
  {
    board: N,
    screen: 'list:categories',
    path: '/',
    root: '.scrim',
    setup: async (page) => {
      await load(page, nav)
      // Pin the second category, as in the board.
      await page.locator('.list').evaluate((el) => {
        const second = el.querySelectorAll('[data-group]')[1]
        el.scrollTop += second.getBoundingClientRect().top - el.getBoundingClientRect().top + 100
      })
      await page.waitForTimeout(300)
      await page.locator('[data-ui=cats-btn]').click()
      await page.locator('[data-ui=cats-sheet]').waitFor()
    },
  },
  {
    board: N,
    screen: 'search',
    path: '/',
    setup: async (page) => {
      await fillNav(page)
      await searchFor(page, 'aceite')
      await page.locator('[data-ui=search-count]').waitFor()
    },
  },
  {
    board: N,
    screen: 'search:idle',
    path: '/',
    root: '.search-bar',
    setup: async (page) => {
      await load(page, nav)
      await page.locator('[data-ui=search-btn]').click()
      await page.locator('[data-ui=search-bar]').waitFor()
    },
  },
  {
    board: N,
    screen: 'search:empty',
    path: '/',
    root: '.empty',
    setup: async (page) => {
      await load(page, nav)
      await searchFor(page, 'mermelada')
      await page.locator('[data-ui=search-empty]').waitFor()
    },
  },
)
