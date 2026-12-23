import { Glyph } from '../ui/glyphs.mjs'
import { paintState } from './state.mjs'

import Sea from '../../server/app/world.cjs'
import Game from '../../server/app/round.cjs'

const G = Game,
  S = Sea,
  tau = 2 * Math.PI,
  ink = '#153e38',
  cream = '#fff6d5',
  gold = '#ffd05b',
  wine = '#ae351e',
  deep = '#124452'
const shapes = Object.fromEntries(Object.entries(Glyph.paths).map(([k, v]) => [k, new Path2D(v)]))
const icons = ['food', 'wood', 'ore', 'idea']
let items,
  glyphs,
  active,
  origin,
  ticks = 0
const rect = (a, b, d, h, r, fill, stroke, sz = 1.5) => {
  paintState.context.beginPath()
  paintState.context.roundRect(a, b, d, h, r)
  paintState.context.fillStyle = fill
  paintState.context.fill()
  if (stroke) {
    paintState.context.strokeStyle = stroke
    paintState.context.lineWidth = sz
    paintState.context.stroke()
  }
}
function oval(a, b, u, v, fill, stroke, sw = 1) {
  paintState.context.beginPath()
  paintState.context.ellipse(a, b, u, v, 0, 0, tau)
  if (fill) {
    paintState.context.fillStyle = fill
    paintState.context.fill()
  }
  if (stroke) {
    paintState.context.lineWidth = sw
    paintState.context.strokeStyle = stroke
    paintState.context.stroke()
  }
}
function line(pts, c, width) {
  paintState.context.beginPath()
  for (let [i, v] of pts.entries()) {
    if (i === 0) paintState.context.moveTo(...v)
    else paintState.context.lineTo(...v)
  }
  paintState.context.strokeStyle = c
  paintState.context.lineWidth = width
  paintState.context.stroke()
}
function word(label, a, b, sz, col = ink, bold = 750) {
  paintState.context.font = bold + ' ' + sz + 'px "Avenir Next", system-ui, sans-serif'
  paintState.context.textAlign = 'center'
  paintState.context.textBaseline = 'middle'
  paintState.context.fillStyle = col
  paintState.context.fillText(label, a, b)
}
function glyph(key, a, b, size, col, fill, wide = 2) {
  paintState.context.save()
  paintState.context.translate(a - size / 2, b - size / 2)
  paintState.context.scale(size / 24, size / 24)
  if (fill) {
    paintState.context.fillStyle = fill
    paintState.context.fill(shapes[key])
  }
  paintState.context.strokeStyle = col
  paintState.context.lineWidth = wide
  paintState.context.stroke(shapes[key])
  paintState.context.restore()
}
const hex = new Path2D('M0 -49 L49 -25 L49 25 L0 49 L-49 25 L-49 -25Z')
function shade(a, b, fill, stroke, sw = 1) {
  paintState.context.save()
  paintState.context.translate(a, b)
  if (fill) {
    paintState.context.fillStyle = fill
    paintState.context.fill(hex)
  }
  if (stroke) {
    paintState.context.strokeStyle = stroke
    paintState.context.lineWidth = sw
    paintState.context.stroke(hex)
  }
  paintState.context.restore()
}

export { G, S, cream, deep, glyph, gold, icons, ink, line, oval, rect, shade, tau, wine, word }
