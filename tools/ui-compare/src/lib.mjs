// Shared by the compare tools: paths, browser launch, opening a board and an app page.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(here, '..', '..', '..')
export const OUT = path.resolve(here, '..', 'out')
export const BOARDS = path.join(ROOT, 'docs', 'design', 'boards')
export const VIEWPORT = { width: 390, height: 844 }

export const launch = () => chromium.launch()

/** A board is a local path; a bare file name is looked up in docs/design/boards. */
export function resolveBoard(file) {
  const direct = path.resolve(file)
  if (fs.existsSync(direct)) return direct
  const inBoards = path.join(BOARDS, file)
  if (fs.existsSync(inBoards)) return inBoards
  throw new Error(`board not found: ${file}`)
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState('networkidle')
}

/** Opens a board file at phone size. */
export async function openBoard(browser, file) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  await page.goto(pathToFileURL(resolveBoard(file)).href, { waitUntil: 'load' })
  await settle(page)
  return { page, ctx }
}

/** Opens the app at phone size, runs the optional setup, and collects console errors. */
export async function openApp(browser, url, setup) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(url, { waitUntil: 'load' })
  if (setup) await setup(page)
  await settle(page)
  return { page, ctx, errors }
}
