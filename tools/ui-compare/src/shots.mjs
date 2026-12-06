// Screenshots of the board frame and the app root, and the side-by-side compare.png.
import fs from 'node:fs'
import path from 'node:path'
import { OUT } from './lib.mjs'

export async function shoot(browser, boardPage, appPage, screen, root) {
  fs.mkdirSync(OUT, { recursive: true })
  const sel = `[data-ui-screen="${screen}"]`
  const within = (page, base) => (root ? base.locator(root).first() : base)
  const boardShot = await within(boardPage, boardPage.locator(sel).first()).screenshot({ path: path.join(OUT, 'board.png') })
  const appBase = (await appPage.locator(sel).count()) ? appPage.locator(sel).first() : appPage.locator('body')
  const appRoot = within(appPage, appBase)
  const appShot = await appRoot.screenshot({ path: path.join(OUT, 'app.png') })

  const ctx = await browser.newContext({ viewport: { width: 820, height: 900 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const img = (buf) => `data:image/png;base64,${buf.toString('base64')}`
  const cell = (label, buf) => `<figure><figcaption>${label}</figcaption><img src="${img(buf)}"></figure>`
  await page.setContent(
    `<body style="margin:0;padding:10px;display:flex;gap:20px;align-items:flex-start;background:#ddd;font:14px sans-serif">
     <style>figure{margin:0}img{display:block;outline:1px solid #888}</style>
     ${cell('board', boardShot)}${cell('app', appShot)}</body>`,
  )
  await page.screenshot({ path: path.join(OUT, 'compare.png'), fullPage: true })
  await ctx.close()
}
