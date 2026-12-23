import { $ } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

function atlasKeys(pan, positions, n, research) {
  pan.onkeydown = (e) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return
    e.preventDefault()
    const a = +e.target.closest('.node')?.dataset.op.split(':')[1],
      start = Number.isInteger(a) ? a : n,
      origin = positions[start]
    if (e.key === 'Home') {
      research(session.focusTech % 4)
      $('panAtlas').focus({ preventScroll: true })
      return
    }
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
    const best = positions
      .map(([x, y], i) => {
        x -= origin[0]
        y -= origin[1]
        const along = d[0] * x + d[1] * y
        return { i, c: along < 1 ? Infinity : Math.hypot(x, y) + 1.7 * Math.abs(x * d[1] - y * d[0]) }
      })
      .sort((a, b) => a.c - b.c)[0]
    if (isFinite(best.c)) {
      const el = pan.querySelector('[data-op="node:' + best.i + '"]')
      el.focus({ preventScroll: true })
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }
}

export { atlasKeys }
