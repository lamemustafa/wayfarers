import { Coast } from './coast.mjs'
import { Optics } from './optics.mjs'
import { G, cream, deep, glyph, gold, ink, line, oval, rect, shade, word } from './brush.mjs'
import { paintState } from './state.mjs'
import { farms } from './regions.mjs'
import { art, color } from './sprites.mjs'
import { fog } from './fog.mjs'
import { pathwork } from './roads.mjs'
import { base, lawn } from './ground.mjs'
import { actor, body, drawOrder, piece } from './figures.mjs'
import { labels } from './labels.mjs'
import { weather } from './atmosphere.mjs'
import { init } from './surface.mjs'

function draw(v) {
  Optics.begin(v)
  const ctx = v.ctx
  init(v, ctx)
  const { cam, s, aim, mode, sel, opts } = v
  const dx = v.width / (paintState.scale * 2) + 110,
    dy = v.height / (paintState.scale * 2) + 133
  const ocean = Coast.deep[paintState.world.land]
  paintState.context.fillStyle = ocean
  paintState.context.fillRect(cam.x - dx, cam.y - dy, dx * 2, dy * 2)
  Coast.paint(paintState.context, paintState.coast, paintState.world, v, paintState.homelands)
  if (!paintState.watch && s.winner === null) fog(s, v)
  if (paintState.scale < 0.21) {
    paintState.context.save()
    paintState.context.setLineDash([14, 28])
    paintState.context.lineWidth = 1 / paintState.scale
    for (let i = 0; i < paintState.world.width; i += 500)
      line(
        [
          [i, 0],
          [i, paintState.world.height],
        ],
        '#1e606d36',
        0.8 / paintState.scale
      )
    for (let j = 0; j < paintState.world.height; j += 500)
      line(
        [
          [0, j],
          [paintState.world.width, j],
        ],
        '#1e606d36',
        0.8 / paintState.scale
      )
    paintState.context.restore()
  }
  // Feather the ocean into open water along all four chart edges.
  for (const [a, b, c, d] of [
    [0, 0, 56, 0],
    [paintState.world.width, 0, -56, 0],
    [0, 0, 0, 48],
    [0, paintState.world.height, 0, -48],
  ]) {
    const fade = paintState.scale < 0.21 ? Math.min(5, 0.44 / paintState.scale) : 1
    const g = paintState.context.createLinearGradient(a, b, a + c * fade, b + d * fade)
    g.addColorStop(0, ocean)
    g.addColorStop(1, ocean + '00')
    paintState.context.fillStyle = g
    paintState.context.fillRect(
      a - (c > 0 ? 1 : 0) + (c < 0 ? 1 : 0),
      b - (d > 0 ? 1 : 0) + (d < 0 ? 1 : 0),
      c * (fade + 0.025) || paintState.world.width,
      d * (fade + 0.025) || paintState.world.height
    )
  }
  const inside = (c) => Math.abs(c.X - cam.x) < dx && Math.abs(c.Y - cam.y) < dy
  paintState.tiles = paintState.cells.filter(inside)
  paintState.sea = []
  paintState.springs = []
  paintState.ships = []
  paintState.flags = []
  paintState.flowers = []
  paintState.stones = []
  paintState.residents = []
  paintState.beaconLights = []
  paintState.seasons = []
  paintState.reach = new Map()
  for (const a of opts)
    if (!aim || (a.k === 'hit' && a.j === aim.j)) {
      if (['go', 'hit'].includes(a.k) && !paintState.reach.has(a.j)) paintState.reach.set(a.j, a)
    }
  if (paintState.scale < 0.48) {
    if (paintState.scale >= 0.144) {
      for (const c of paintState.tiles) body(v, c)
      for (const c of paintState.tiles) piece(v, c)
    }
    for (const c of paintState.tiles) {
      const k = paintState.world.map[c.i],
        t = paintState.towns.get(c.i),
        u = paintState.troops.get(c.i)
      if (paintState.scale < 0.144 && [1, 2, 7].includes(k)) {
        if (k === 2) {
          paintState.context.beginPath()
          paintState.context.moveTo(c.X - 31, c.Y + 19)
          paintState.context.lineTo(c.X, c.Y - 30)
          paintState.context.lineTo(c.X + 31, c.Y + 19)
          paintState.context.fillStyle = '#62716e'
          paintState.context.fill()
        } else oval(c.X, c.Y, 24, 20, k === 1 ? '#497949' : '#888068')
      }
      if (v.grid && paintState.scale >= 0.13) shade(c.X, c.Y, null, '#19313c69', 0.9 / paintState.scale)
      const r = Math.min(8, Math.max(2.7, paintState.scale * 27))
      if (t && (paintState.scale < 0.144 || t.p >= 0)) {
        const cap = t.p >= 0 && t.home === t.p
        paintState.context.save()
        paintState.context.translate(
          c.X - (u ? (r / paintState.scale) * 0.8 : 0),
          c.Y + (paintState.scale < 0.144 ? 0 : 15)
        )
        paintState.context.scale(1 / paintState.scale, 1 / paintState.scale)
        const size = cap ? Math.max(5, r) : r * 0.68
        rect(
          -size,
          -size,
          2 * size,
          2 * size,
          cap ? 2 : 1,
          t.p < 0 ? '#e8ca82' : color(s, t.p),
          cap ? gold : cream,
          cap ? 1.8 : 1
        )
        if (cap && size >= 5) glyph('crown', 0, 0, size * 1.6, cream, undefined, 2.5)
        paintState.context.restore()
      }
      if (u) {
        if (paintState.scale >= 0.144 && G.isShip(s, u)) {
          let a = actor(s, u.at, u)
          art(a.key, a.x, a.y, a.k)
        }
        paintState.context.save()
        paintState.context.translate(
          c.X + (t ? r : 0) / paintState.scale,
          c.Y + (paintState.scale < 0.144 ? 12 : 21)
        )
        paintState.context.scale(1 / paintState.scale, 1 / paintState.scale)
        const col = color(s, u.p),
          own = u.p === paintState.viewer && !paintState.watch
        oval(0, 0, r, r, col, own && u.done ? ink : cream, 1.4)
        if (paintState.scale > 0.2)
          glyph(
            own ? (u.done ? 'check' : u.boat ? 'anchor' : 'next') : 'guard',
            0,
            0,
            Math.max(9, r * 1.5),
            cream,
            undefined,
            2.6
          )
        paintState.context.restore()
      } else if (paintState.scale >= 0.215 && paintState.reach.has(c.i) && !v.busy) {
        const a = paintState.reach.get(c.i)
        paintState.context.save()
        paintState.context.translate(c.X, c.Y + 6)
        paintState.context.scale(1 / paintState.scale, 1 / paintState.scale)
        if (a.stop) {
          rect(-5, -5, 10, 10, 2, deep, cream, 1.4)
          line(
            [
              [-3, 2],
              [3, 2],
            ],
            cream,
            1.6
          )
        } else oval(0, 0, 4.4, 4.4, cream, deep, 1.8)
        paintState.context.restore()
      }
    }
  } else {
    farms(v)
    for (const c of paintState.tiles) lawn(v, c)
    pathwork(v)
    for (const c of paintState.tiles) base(v, c)
    for (const c of paintState.tiles) body(v, c)
    drawOrder(v)
    for (const c of paintState.tiles) piece(v, c)
    if (!v.study) for (const c of paintState.tiles) labels(v, c)
  }
  for (const light of s.lights || []) {
    const c = paintState.world.C[light.at]
    if (!inside(c)) continue
    const known = paintState.seen.has(c.i) || paintState.watch || s.winner !== null,
      owner = known ? light.p : -1
    const open =
      light.p >= 0 &&
      s.pending.includes(light.p) &&
      light.p !== paintState.viewer &&
      G.claim(s, light.p) &&
      !G.unit(s, c.i)
    const col = owner >= 0 ? color(s, owner) : open ? '#a63119' : deep
    const small = paintState.scale < 0.48,
      off = !small && (paintState.watch || s.winner !== null || s.sides[paintState.viewer].seen[c.i]),
      occupied = paintState.troops.has(c.i)
    paintState.context.save()
    paintState.context.translate(c.X - (occupied && off ? 24 : 0), c.Y - (off ? 48 : 0))
    paintState.context.scale(1 / paintState.scale, 1 / paintState.scale)
    const rad = small ? 9 : 13
    oval(0, 0, rad + 1, rad + 1, col, open ? gold : cream, open ? 3 : 1.7)
    glyph(
      owner >= 0 && !G.lit(s, light, owner) ? 'sword' : 'star',
      0,
      0,
      rad * 1.55,
      cream,
      owner < 0 && !open ? undefined : gold,
      1.75
    )
    if (!small && !occupied && !paintState.reach.has(c.i) && !aim && paintState.scale > 0.56) {
      rect(-26, 15, 52, 18, 8, col, cream, 1.25)
      word(light.name, 0, 24, 11.5, cream)
    }
    paintState.context.restore()
  }
  if (!G.wake(s))
    for (const j of paintState.world.stones)
      if (
        ((!s.sides[paintState.viewer].seen[j] && !paintState.watch && s.winner === null) ||
          paintState.scale < 0.48) &&
        inside(paintState.world.C[j])
      ) {
        const c = paintState.world.C[j]
        glyph('stone', c.X, c.Y, Math.min(140, 19 / paintState.scale), '#865018', gold)
      }
  if (paintState.scale < 0.21) {
    for (const [p, i] of paintState.world.homes.entries()) {
      if (i < 0) continue
      if (!s.sides[paintState.viewer].seen[i] && !paintState.watch && s.winner === null) continue
      const c = paintState.world.C[i],
        t = paintState.towns.get(i)
      paintState.context.save()
      paintState.context.translate(c.X, c.Y)
      paintState.context.scale(1 / paintState.scale, 1 / paintState.scale)
      oval(0, 0, 8.5, 8.5, color(s, t?.p ?? p), cream, 1.4)
      glyph('flag', 0, 0, 11, cream, cream, 2.2)
      paintState.context.restore()
    }
  }
  if (paintState.scale < 0.48) {
    // Cluster only visible units. The overview is for navigation and never commits an order.
    const groups = []
    for (const u of paintState.troops.values()) {
      const c = paintState.world.C[u.at]
      if (!inside(c)) continue
      const near = groups.find((g) => g.p === u.p && Math.hypot(g.x - c.X, g.y - c.Y) * paintState.scale < 25)
      const group = near || { p: u.p, x: c.X, y: c.Y, n: 0, selected: false }
      if (!near) groups.push(group)
      group.n++
      if (u.at === v.sel) group.selected = true
    }
    for (const g of groups.sort((a, b) => Number(a.selected) - Number(b.selected))) {
      paintState.context.save()
      paintState.context.translate(g.x, g.y)
      paintState.context.scale(1 / paintState.scale, 1 / paintState.scale)
      if (g.selected) oval(0, 0, 14, 14, ink, gold, 2)
      const tone = color(s, g.p)
      if (g.p !== paintState.viewer) {
        rect(-9, -9, 18, 18, 5, tone, cream, 1.6)
      } else oval(0, 0, 9.5, 9.5, tone, cream, 1.7)
      if (g.n === 1) glyph(g.p !== paintState.viewer ? 'guard' : 'flag', 0, 0, 13, cream, undefined, 2.3)
      else word(String(g.n), 0, 0, 12, cream)
      paintState.context.restore()
    }
  }
  if (v.cursor !== null) {
    const c = paintState.world.C[v.cursor]
    shade(c.X, c.Y, null, cream, 3.4)
  }
  weather(v, performance.now())
  Optics.finish(v)
}

export { draw }
