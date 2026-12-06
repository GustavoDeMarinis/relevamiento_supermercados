// pnpm check:ui — lint, then compare each page in pages.mjs against its board, on a Vite server
// started on a free port and stopped at the end. One summary line per step; exit 1 if any fails.
import { spawn, spawnSync } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { PAGES } from '../pages.mjs'
import { compareScreen } from './compare.mjs'
import { formatMismatch } from './engine.mjs'
import { launch, ROOT } from './lib.mjs'

const summary = []
let failed = false

console.log('== ui:lint ==')
const lint = spawnSync('node', [path.join(ROOT, 'tools/ui-compare/src/lint.mjs')], { stdio: 'inherit' })
summary.push(`ui:lint: ${lint.status === 0 ? 'ok' : 'FAILED'}`)
failed ||= lint.status !== 0

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = net.createServer()
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
    s.on('error', reject)
  })

let vite = null
const stop = () => {
  if (!vite) return
  try {
    process.kill(-vite.pid, 'SIGTERM')
  } catch {}
  vite = null
}
process.on('exit', stop)
process.on('SIGINT', () => process.exit(130))

async function startVite() {
  const port = await freePort()
  vite = spawn('pnpm', ['exec', 'vite', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore', detached: true })
  const origin = `http://127.0.0.1:${port}`
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(origin)).status < 500) return origin
    } catch {}
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('Vite did not start')
}

if (PAGES.length === 0) {
  console.log('\n== ui:compare ==\nno pages configured')
  summary.push('ui:compare: no pages configured')
} else {
  let browser
  try {
    const origin = await startVite()
    // vite.config.ts sets a base path; Vite redirects "/" to it, so follow it for every path.
    const base = new URL((await fetch(origin, { redirect: 'manual' })).headers.get('location') ?? '/', origin).pathname.replace(/\/$/, '')
    browser = await launch()
    for (const p of PAGES) {
      const title = `ui:compare ${p.board} ${p.screen}`
      console.log(`\n== ${title} ==`)
      try {
        const { mismatches, errors } = await compareScreen({ board: p.board, screen: p.screen, url: origin + base + p.path, setup: p.setup, root: p.root, browser })
        for (const m of mismatches) console.log(formatMismatch(m))
        for (const e of errors) console.log(`app console error: ${e}`)
        summary.push(`${title}: ${mismatches.length === 0 ? 'ok' : `${mismatches.length} mismatch(es)`}`)
        failed ||= mismatches.length > 0
      } catch (e) {
        console.log(`crashed: ${e instanceof Error ? e.message : e}`)
        summary.push(`${title}: CRASHED`)
        failed = true
      }
    }
  } catch (e) {
    console.log(`!! ui:compare crashed: ${e instanceof Error ? e.message : e}`)
    summary.push('ui:compare: CRASHED')
    failed = true
  } finally {
    await browser?.close()
    stop()
  }
}
console.log('\n== summary ==\n' + summary.join('\n'))
process.exit(failed ? 1 : 0)
