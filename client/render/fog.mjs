import { Coast } from './coast.mjs'
import { S } from './brush.mjs'
import { paintState } from './state.mjs'

function fog(s, v) {
  const f = 0.46,
    sw = Math.floor(paintState.world.width * f),
    sh = Math.floor(paintState.world.height * f)
  const box = Coast.frame(paintState.world, v, sw, sh, paintState.fogBox)
  if (!box) return
  if (box !== paintState.fogBox) {
    const c = paintState.haze || document.createElement('canvas')
    if (c.width !== box.r - box.x) c.width = box.r - box.x
    if (c.height !== box.b - box.y) c.height = box.b - box.y
    const a = c.getContext('2d', { willReadFrequently: true })
    a.reset()
    a.setTransform(f, 0, 0, f, -box.x, -box.y)
    const r = S.rng(paintState.world.seed + 69)
    const away = (x, y, rad) =>
      x + rad < box.x / f || x - rad > box.r / f || y + rad < box.y / f || y - rad > box.b / f
    a.fillStyle = '#377c90'
    a.fillRect(0, 0, paintState.world.width, paintState.world.height)
    for (const i of paintState.world.C) {
      if (paintState.world.size >= 2 && i.fl % 8 > 1) continue
      const X = i.X + 90 * r() - 45,
        Y = i.Y + 90 * r() - 45,
        R = (84 + 75 * r()) * (paintState.world.size >= 2 ? 2.4 : 1),
        pale = r() > 0.42
      if (away(X, Y, R + 1)) continue
      const g = a.createRadialGradient(X, Y, 1, X, Y, R)
      g.addColorStop(0, pale ? '#c7e5dbb0' : '#245e7787')
      g.addColorStop(0.66, '#91c4cc47')
      g.addColorStop(1, '#a2d1d300')
      a.fillStyle = g
      a.fillRect(X - R, Y - R, 2 * R, 2 * R)
    }
    a.globalCompositeOperation = 'destination-out'
    for (const [i, c] of paintState.world.C.entries()) {
      if (!s.sides[paintState.viewer].seen[i] || away(c.X, c.Y, 90)) continue
      const g = a.createRadialGradient(c.X, c.Y, 42, c.X, c.Y, 83)
      g.addColorStop(0, '#fff')
      g.addColorStop(1, '#fff0')
      a.fillStyle = g
      a.fillRect(c.X - 88, c.Y - 88, 176, 176)
    }
    paintState.haze = c
    paintState.fogBox = box
  }
  paintState.context.drawImage(paintState.haze, box.l, box.t, box.w, box.h)
}

export { fog }
