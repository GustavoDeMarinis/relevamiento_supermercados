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
    screen: 'list:replace',
    path: '/',
    root: '.dialog',
    setup: async (page) => {
      await fillList(page)
      await page.locator('[data-ui=menu]').click()
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-ui=sheet-item-2]').click()])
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
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-ui=sheet-item-2]').click()])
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

// ===== 0006: submit wizard =====
const S = '0006-submit.html'
const LINK = 'https://photos.app.goo.gl/Xb7Qp2mN4kR8'

/** Stubs the share sheet and the clipboard, and keeps mailto: links from navigating. */
async function stubs(page, { shareFirstRefused = false, shareError = '' } = {}) {
  await page.evaluate(
    ({ link, refuse, error }) => {
      let calls = 0
      navigator.canShare = () => true
      navigator.share = async () => {
        calls += 1
        if (error) throw new DOMException('refused', error)
        if (refuse && calls === 1) throw new DOMException('refused', 'NotAllowedError')
      }
      navigator.clipboard.writeText = async () => {}
      navigator.clipboard.readText = async () => link
      document.addEventListener('click', (e) => e.target.closest?.('a[href^="mailto:"]') && e.preventDefault(), true)
    },
    { link: LINK, refuse: shareFirstRefused, error: shareError },
  )
}

const wizard = async (page, screen) => {
  await page.locator('[data-ui=menu]').click()
  await page.locator('[data-ui=sheet-item]').click()
  await page.locator(`[data-ui-screen="${screen}"]`).waitFor()
}
const screenOf = (page, screen) => page.locator(`[data-ui-screen="${screen}"]`).waitFor()
const download = async (page) => {
  await Promise.all([page.waitForEvent('download'), page.locator('[data-ui=download]').click()])
  await screenOf(page, 'submit:excel-done')
}
const next = (page) => page.locator('[data-ui=wiz-next]').click()

/** Writes a photo for every product row straight into IndexedDB, then reloads (the 0004 fixture has 22 products). */
async function seedPhotos(page, rows) {
  await page.evaluate(async (list) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('keyval-store')
      r.onsuccess = () => res(r.result)
      r.onerror = () => rej(r.error)
    })
    await new Promise((res, rej) => {
      const tx = db.transaction('keyval', 'readwrite')
      const st = tx.objectStore('keyval')
      const g = st.get('entries')
      g.onsuccess = () => {
        const entries = g.result ?? {}
        for (const row of list) {
          entries[row] = { price: '', offer: false, photo: 'local' }
          st.put(new Blob(['x'], { type: 'image/jpeg' }), `photo:${row}`)
        }
        st.put(entries, 'entries')
      }
      tx.oncomplete = () => res()
      tx.onerror = () => rej(tx.error)
    })
    db.close()
  }, rows)
  await page.reload()
  await page.locator('[data-ui-screen="list"]').waitFor()
}

async function toAlbum(page) {
  await fillList(page)
  await stubs(page)
  await wizard(page, 'submit:excel')
  await download(page)
  await next(page)
  await screenOf(page, 'submit:album')
}
async function toAlbumDone(page) {
  await toAlbum(page)
  await page.locator('[data-ui=copy]').click()
  await page.locator('[data-ui=share]').click()
  await page.locator('[data-ui=paste]').click()
  await screenOf(page, 'submit:album-done')
}
async function toMail(page) {
  await toAlbumDone(page)
  await next(page)
  await screenOf(page, 'submit:mail')
}

// ===== 0009: share in batches, download photos =====
const P = '0009-photos.html'
const MANY = Buffer.from(
  await buildFixture({
    products: Array.from({ length: 40 }, (_, i) => ({
      category: '',
      code: String(3001 + i),
      name: `PRODUCTO DE PRUEBA ${i + 1} BTX1KG`,
      ean: String(7791000000017 + i * 7),
    })),
  }),
)

/** Step 2 with `count` seeded photos (rows 3..) and the stubs in place. */
async function toAlbumWith(page, count, stubOptions = {}) {
  await load(page, MANY)
  await seedPhotos(page, Array.from({ length: count }, (_, i) => i + 3))
  await stubs(page, stubOptions)
  await wizard(page, 'submit:excel')
  await download(page)
  await next(page)
  await screenOf(page, 'submit:album')
}
async function toAlbumBatches(page) {
  await toAlbumWith(page, 38)
  await page.locator('[data-ui=batch]').first().click()
  await page.locator('[data-ui=batch-done]').waitFor()
}
async function toAlbumShareError(page) {
  await toAlbumWith(page, 8, { shareError: 'NotAllowedError' })
  await page.locator('[data-ui=share]').click()
  await screenOf(page, 'submit:album-share-error')
}

// ===== 0007: mail texts and recipients (example addresses only) =====
const M = '0007-mail.html'
const TO = ['calidad@ejemplo.com', 'gestion@ejemplo.com', 'compras@ejemplo.com']

/** Step 3 with the three example recipients saved. */
async function toMailTo(page) {
  await toMail(page)
  await page.locator('[data-ui=to-add]').click()
  await page.locator('[data-ui=to-input]').fill(TO.join('\n'))
  await page.locator('[data-ui=dialog-confirm]').click()
  await page.locator('[data-ui=to-list]').waitFor()
}

PAGES.push(
  {
    board: S,
    screen: 'list:menu',
    path: '/',
    root: '.sheet',
    setup: async (page) => {
      await load(page, plain)
      await page.locator('[data-ui=menu]').click()
      await page.locator('[data-ui=sheet]').waitFor()
    },
  },
  {
    board: S,
    screen: 'submit:excel',
    path: '/',
    setup: async (page) => {
      await fillList(page)
      await wizard(page, 'submit:excel')
    },
  },
  {
    board: S,
    screen: 'submit:excel-done',
    path: '/',
    root: '.card',
    setup: async (page) => {
      await fillList(page)
      await wizard(page, 'submit:excel')
      await download(page)
    },
  },
  {
    board: S,
    screen: 'submit:excel-done',
    path: '/',
    root: '[data-ui=download-again]',
    setup: async (page) => {
      await fillList(page)
      await wizard(page, 'submit:excel')
      await download(page)
    },
  },
  {
    board: S,
    screen: 'submit:excel-changed',
    path: '/',
    root: '.banner',
    setup: async (page) => {
      await fillList(page)
      await wizard(page, 'submit:excel')
      await download(page)
      await page.locator('[data-ui=wiz-close]').click()
      await page.locator(`${row(2)} .price-input`).fill('1320')
      await page.waitForTimeout(300)
      await wizard(page, 'submit:excel-changed')
    },
  },
  // 0009: step 2 with batches of 10, a refusal notice and "Descargar fotos".
  { board: P, screen: 'submit:album', path: '/', root: '.wiz-body', setup: toAlbumBatches },
  { board: P, screen: 'submit:album', path: '/', root: '.wiz-foot', setup: toAlbumBatches },
  { board: P, screen: 'submit:album-share-error', path: '/', root: '.banner', setup: toAlbumShareError },
  {
    board: S,
    screen: 'submit:album-empty',
    path: '/',
    root: '[data-ui=no-photos]',
    setup: async (page) => {
      await load(page, plain)
      await wizard(page, 'submit:excel')
      await download(page)
      await next(page)
      await screenOf(page, 'submit:album-empty')
    },
  },
  {
    board: S,
    screen: 'submit:album-missing',
    path: '/',
    root: '.banner',
    setup: async (page) => {
      await load(page, filled)
      await wizard(page, 'submit:excel')
      await download(page)
      await next(page)
      await screenOf(page, 'submit:album-missing')
    },
  },
  { board: S, screen: 'submit:album-done', path: '/', root: '.wiz-body', setup: toAlbumDone },
  { board: S, screen: 'submit:album-done', path: '/', root: '.wiz-foot', setup: toAlbumDone },
  {
    board: S,
    screen: 'submit:album-missing-list',
    path: '/',
    root: '.scrim',
    setup: async (page) => {
      await load(page, filled)
      await wizard(page, 'submit:excel')
      await download(page)
      await next(page)
      await page.locator('[data-ui=missing-see]').click()
      await screenOf(page, 'submit:album-missing-list')
    },
  },
  { board: M, screen: 'submit:mail', path: '/', root: '.wiz-body', setup: toMailTo },
  { board: M, screen: 'submit:mail', path: '/', root: '.wiz-foot', setup: toMailTo },
  {
    board: M,
    screen: 'submit:mail-nolink',
    path: '/',
    root: '[data-ui=mail-card]',
    setup: async (page) => {
      await toAlbum(page)
      await next(page)
      await screenOf(page, 'submit:mail-nolink')
    },
  },
  {
    board: M,
    screen: 'submit:mail-noto',
    path: '/',
    root: '[data-ui=to-card]',
    setup: toMail,
  },
  {
    board: M,
    screen: 'submit:recipients',
    path: '/',
    root: '.scrim',
    setup: async (page) => {
      await toMail(page)
      await page.locator('[data-ui=to-add]').click()
      await page.locator('[data-ui=to-input]').fill(TO.join('\n'))
      await screenOf(page, 'submit:recipients')
    },
  },
  {
    board: M,
    screen: 'submit:sent',
    path: '/',
    root: '.scrim',
    setup: async (page) => {
      await toMail(page)
      await page.locator('[data-ui=open-gmail]').click()
      await page.locator('[data-ui=wiz-next]').click()
      await screenOf(page, 'submit:sent')
    },
  },
  {
    board: S,
    screen: 'submit:done',
    path: '/',
    root: '.done-wrap',
    setup: toDone,
  },
  { board: S, screen: 'submit:done', path: '/', root: '.wiz-foot', setup: toDone },
)

async function toDone(page) {
  await toMail(page)
  await page.locator('[data-ui=open-gmail]').click()
  await page.locator('[data-ui=wiz-next]').click()
  await page.locator('[data-ui=dialog-confirm]').click()
  await screenOf(page, 'submit:done')
}

// ===== 0010: completed categories =====
const C = '0010-categories.html'
const markDone = (page, name) => page.locator('[data-group]', { hasText: name }).first().locator('.cat-check').click()

const INFANTIL = ['LECHE INFANTIL NUTRIBEBE 1 LATA X800G', 'PURE DE FRUTAS PEQUEÑIN POUCH X90G', 'CEREAL INFANTIL CRECER CAJA X200G']
// The 0010 board draws ACEITES COMESTIBLES (11) and AGUAS (3) completed, ALIMENTACION INFANTIL (3) and ALIMENTO PARA ANIMALES (50).
const catsProducts = (animalCount) => [
  ...NAV_PRODUCTS.slice(0, 14),
  ...INFANTIL.map((name, i) => ({ category: 'ALIMENTACION INFANTIL', code: String(4001 + i), name, ean: String(7790000000123 + i * 7) })),
  ...Array.from({ length: animalCount }, (_, i) => ({
    category: 'ALIMENTO PARA ANIMALES',
    code: String(4100 + i),
    name: `ALIMENTO PERRO ADULTO MODELO ${i + 1} X15KG`,
    ean: String(7790000001000 + i * 7),
  })),
]
const cats = Buffer.from(await buildFixture({ products: catsProducts(50) }))
// The board hooks only the first row, so `list` uses a short group whose rows all have their photo (no photo-btn / offer-on parts).
const catsShort = Buffer.from(await buildFixture({ products: catsProducts(3) }))
const animals = Buffer.from(await buildFixture({ products: catsProducts(50).slice(17) }))

/** The 0010 fixture with ACEITES COMESTIBLES and AGUAS completed and some values in ALIMENTACION INFANTIL. */
async function twoDone(page, buffer = cats) {
  await load(page, buffer)
  const [a, b, c] = INFANTIL.map((name) => named(page, name))
  await a.locator('.price-input').fill('18999')
  await takePhotoOf(page, INFANTIL[0])
  await b.locator('.price-input').fill('1250.5')
  await takePhotoOf(page, INFANTIL[1])
  await c.locator('.price-input').fill('32990')
  await takePhotoOf(page, INFANTIL[2])
  if (buffer === catsShort) for (const n of [1, 2, 3]) await takePhotoOf(page, `ALIMENTO PERRO ADULTO MODELO ${n} `)
  await markDone(page, 'ACEITES COMESTIBLES')
  await markDone(page, 'AGUAS')
  await page.locator('.list').evaluate((el) => (el.scrollTop = 0))
}

PAGES.push(
  { board: C, screen: 'list', path: '/', setup: (page) => twoDone(page, catsShort) },
  {
    board: C,
    screen: 'list:categories',
    path: '/',
    root: '.scrim',
    setup: async (page) => {
      await twoDone(page)
      // Pin ALIMENTACION INFANTIL, as in the board.
      await page.locator('.list').evaluate((el) => {
        const third = el.querySelectorAll('[data-group]')[2]
        el.scrollTop += third.getBoundingClientRect().top - el.getBoundingClientRect().top + 10
      })
      await page.waitForTimeout(300)
      await page.locator('[data-ui=cats-btn]').click()
      await page.locator('[data-ui=cats-sheet]').waitFor()
    },
  },
  // The mini screens draw one header: the app shows the first one of its list.
  { board: C, screen: 'cat:open', path: '/', root: '.cat-header', setup: (page) => load(page, animals) },
  {
    board: C,
    screen: 'cat:done',
    path: '/',
    root: '.cat-header',
    setup: async (page) => {
      await load(page, nav)
      await markDone(page, 'ACEITES COMESTIBLES')
    },
  },
  {
    board: C,
    screen: 'cat:search',
    path: '/',
    root: '.cat-header',
    setup: async (page) => {
      await twoDone(page)
      await searchFor(page, 'agua')
      await page.locator('[data-ui=search-count]').waitFor()
    },
  },
)
