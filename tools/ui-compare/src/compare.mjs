// pnpm ui:compare <board> <screen> <app-url>
// Compares one screen of the app against its board; exit 1 on any mismatch.
import { fileURLToPath } from 'node:url'
import { diff, formatMismatch, measurePage } from './engine.mjs'
import { launch, openApp, openBoard } from './lib.mjs'
import { shoot } from './shots.mjs'

/** Returns `{ mismatches, errors }`; throws if a screen root is missing. */
export async function compareScreen({ board, screen, url, setup, root, browser: shared }) {
  const browser = shared ?? (await launch())
  try {
    const b = await openBoard(browser, board)
    const a = await openApp(browser, url, setup)
    const bm = await measurePage(b.page, screen, 'board', root)
    if (!bm) throw new Error(`board has no [data-ui-screen="${screen}"]${root ? ` containing ${root}` : ''}`)
    const am = await measurePage(a.page, screen, 'app', root)
    if (!am) throw new Error(`app has no ${root} in the screen`)
    const mismatches = diff(bm, am)
    await shoot(browser, b.page, a.page, screen, root)
    await b.ctx.close()
    await a.ctx.close()
    return { mismatches, errors: a.errors }
  } finally {
    if (!shared) await browser.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [board, screen, url] = process.argv.slice(2)
  if (!board || !screen || !url) {
    console.error('usage: pnpm ui:compare <board> <screen> <app-url>')
    process.exit(2)
  }
  const { mismatches, errors } = await compareScreen({ board, screen, url })
  for (const m of mismatches) console.log(formatMismatch(m))
  for (const e of errors) console.log(`app console error: ${e}`)
  console.log(mismatches.length ? `ui:compare ${screen}: ${mismatches.length} mismatch(es)` : `ui:compare ${screen}: ok`)
  process.exit(mismatches.length ? 1 : 0)
}
