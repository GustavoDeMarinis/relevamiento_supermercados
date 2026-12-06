// pnpm ui:selftest — the fixtures differ in exactly one property of one part; only that mismatch may be reported.
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { compareScreen } from './compare.mjs'
import { formatMismatch } from './engine.mjs'
import { ROOT } from './lib.mjs'

const fx = (f) => path.join(ROOT, 'tools', 'ui-compare', 'fixtures', f)
const { mismatches } = await compareScreen({ board: fx('board.html'), screen: 'fixture', url: pathToFileURL(fx('app.html')).href })
const lines = mismatches.map(formatMismatch)
for (const l of lines) console.log(l)
const ok = mismatches.length === 1 && mismatches[0].name === 'button' && mismatches[0].prop === 'padding'
console.log(ok ? 'ui:selftest: ok (only button · padding reported)' : 'ui:selftest: FAILED (expected exactly one mismatch: button · padding)')
process.exit(ok ? 0 : 1)
