// In-page measuring of a screen and the diff between board and app.
const PROPS = [
  ['x', 'x'],
  ['y', 'y'],
  ['width', 'width'],
  ['height', 'height'],
  ['padding', 'padding'],
  ['border', 'border'],
  ['border-radius', 'borderRadius'],
  ['background-color', 'backgroundColor'],
  ['color', 'color'],
  ['font-family', 'fontFamily'],
  ['font-size', 'fontSize'],
  ['font-weight', 'fontWeight'],
  ['line-height', 'lineHeight'],
  ['letter-spacing', 'letterSpacing'],
  ['text-transform', 'textTransform'],
]
const BOX = new Set(['x', 'y', 'width', 'height'])
const TOL = 0.5

/** Runs in the page. Returns null if the screen root is missing, else the root size and every part. */
function measure({ screen, allowBody, rootSelector }) {
  const sel = `[data-ui-screen="${screen}"]`
  let root = document.querySelector(sel)
  if (!root && allowBody) root = document.body
  if (!root) return null
  // A component drawn alone: measure it (as "(root)") and what is inside it, relative to it.
  if (rootSelector) {
    root = root.querySelector(rootSelector)
    if (!root) return null
  }
  const rr = root.getBoundingClientRect()
  const four = (cs, pre) => ['Top', 'Right', 'Bottom', 'Left'].map((s) => cs[`${pre}${s}`])
  const collapse = (v) => (v.every((x) => x === v[0]) ? v[0] : v.join(' '))
  const r2 = (n) => Math.round(n * 100) / 100
  const parts = {}
  const els = [...root.querySelectorAll('[data-ui]')]
  if (rootSelector) els.unshift(root)
  for (const el of els) {
    const name = el === root && rootSelector ? '(root)' : el.getAttribute('data-ui')
    if (!name || name in parts) continue
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const side = (s) => (parseFloat(cs[`border${s}Width`]) ? `${cs[`border${s}Width`]} ${cs[`border${s}Style`]} ${cs[`border${s}Color`]}` : '0')
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map(side)
    parts[name] = {
      x: r2(r.x - rr.x),
      y: r2(r.y - rr.y),
      width: r2(r.width),
      height: r2(r.height),
      padding: collapse(four(cs, 'padding')),
      border: sides.every((x) => x === sides[0]) ? sides[0] : sides.join(' | '),
      borderRadius: collapse([cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]),
      backgroundColor: cs.backgroundColor,
      color: cs.color,
      fontFamily: cs.fontFamily,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      lineHeight: cs.lineHeight,
      letterSpacing: cs.letterSpacing,
      textTransform: cs.textTransform,
    }
  }
  return { root: { width: r2(rr.width), height: r2(rr.height) }, parts }
}

export const measurePage = (page, screen, side, rootSelector) => page.evaluate(measure, { screen, allowBody: side === 'app', rootSelector })

/** Mismatches as `{ name, prop, app, board }`. */
export function diff(board, app) {
  const out = []
  const names = [...new Set([...Object.keys(board.parts), ...Object.keys(app.parts)])]
  for (const name of names) {
    const b = board.parts[name]
    const a = app.parts[name]
    if (!a || !b) {
      out.push({ name, prop: 'part', app: a ? 'present' : 'missing', board: b ? 'present' : 'missing' })
      continue
    }
    for (const [label, key] of PROPS) {
      const same = BOX.has(key) ? Math.abs(a[key] - b[key]) <= TOL : a[key] === b[key]
      if (!same) out.push({ name, prop: label, app: BOX.has(key) ? `${a[key]}px` : a[key], board: BOX.has(key) ? `${b[key]}px` : b[key] })
    }
  }
  return out
}

export const formatMismatch = (m) => `${m.name} · ${m.prop}: app ${m.app} ≠ board ${m.board}`
