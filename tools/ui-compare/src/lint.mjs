// Static UI lint: tokens live in src/ui/tokens.css; everything else uses var(--…).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const SRC = path.join(ROOT, 'src')
const TOKENS = path.join(SRC, 'ui', 'tokens.css')

function walk(dir, exts, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, exts, out)
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p)
  }
  return out
}

/** Replaces matched text by spaces, keeping newlines so line numbers survive. */
const blank = (s) => s.replace(/[^\n]/g, ' ')

export function lintCss(text) {
  // Comments and @media preludes (breakpoints are allowed) are blanked out.
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/@media[^{]*/g, blank)
  const hits = []
  clean.split('\n').forEach((line, i) => {
    const n = i + 1
    const add = (rule) => hits.push({ line: n, rule, snippet: line.trim() })
    if (/\{\s*$/.test(line)) return // selector line, not a declaration
    if (/#[0-9a-fA-F]{3,8}\b/.test(line)) add('hex colour')
    if (/\b(rgba?|hsla?)\(/i.test(line)) add('rgb()/hsl() colour')
    if (/font-family\s*:/.test(line) && !/font-family\s*:\s*var\(--[\w-]+\)\s*;?\s*(\}|;|$)/.test(line.replace(/.*font-family\s*:/, 'font-family:'))) add('font-family declaration')
    for (const m of line.matchAll(/(?<![\w.#-])(-?\d*\.?\d+)(px|rem|em)\b/g)) {
      const v = parseFloat(m[1])
      if (v === 0 || (m[2] === 'px' && (v === 1 || v === 2))) continue
      add(`length ${m[0]}`)
    }
  })
  return hits
}

export function lintTsx(text) {
  const hits = []
  text.split('\n').forEach((line, i) => {
    if (/\bstyle\s*=/.test(line)) hits.push({ line: i + 1, rule: 'inline style= attribute', snippet: line.trim() })
  })
  return hits
}

export function lintTree() {
  const all = []
  for (const f of walk(SRC, ['.css'])) {
    if (f === TOKENS) continue
    for (const h of lintCss(fs.readFileSync(f, 'utf8'))) all.push({ file: f, ...h })
  }
  for (const f of walk(SRC, ['.tsx'])) {
    for (const h of lintTsx(fs.readFileSync(f, 'utf8'))) all.push({ file: f, ...h })
  }
  return all
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const hits = lintTree()
  for (const h of hits) console.log(`${path.relative(ROOT, h.file)}:${h.line} · ${h.rule} · ${h.snippet}`)
  console.log(hits.length ? `ui:lint: ${hits.length} problem(s)` : 'ui:lint: ok')
  process.exit(hits.length ? 1 : 0)
}
