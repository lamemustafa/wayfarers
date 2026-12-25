import { $, G, P, board, land } from '../runtime/core.mjs'
import { arrivals } from '../orders/arrival.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { clamp } from '../ui/notifications.mjs'

import { canAct, watching } from '../runtime/mode.mjs'

/** @type {typeof import("../online/spectator.mjs").Stands} */
let Stands
/** @type {typeof import("../combat/tactics.mjs").Tactics} */
let Tactics
/** @type {typeof import("../online/replay.mjs").Film} */
let Film
/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
/** @type {typeof import("./safe-tap.mjs").SafeTap} */
let SafeTap
/** @type {typeof import("./navigation.mjs").navigation} */
let navigation
/** @type {typeof import("../guide/practice.mjs").learnLocate} */
let learnLocate
export function bindMapCamera(ports) {
  ;({ Stands, Tactics, Film, Guide, SafeTap, navigation, learnLocate } = ports)
}

const rect = () => board.getBoundingClientRect()
function resize() {
  const r = rect(),
    deck = $('deck').getBoundingClientRect(),
    wide = deck.width < r.width - 20
  v.wide = wide
  v.width = r.width
  v.height = r.height - (Tactics.active || wide || !deck.height ? 0 : deck.height - 10)
  v.dpr = Math.min(2, devicePixelRatio || 1)
  // Both layers end behind the fully opaque part of the crew panel.
  // Include rounded corners and leave the entire board for floating layouts.
  v.sourceRows = Math.round(r.height * v.dpr)
  const covered =
    !Tactics.active &&
    !wide &&
    deck.height &&
    deck.left <= r.left &&
    deck.right >= r.right &&
    deck.bottom >= r.bottom
  const extent = covered ? Math.min(r.height, Math.max(1, Math.ceil(deck.top - r.top + 28))) : r.height
  for (const b of [land, $('air')]) {
    const width = Math.round(r.width * v.dpr),
      height = Math.round(extent * v.dpr)
    const css = extent < r.height ? extent + 'px' : ''
    if (b.style.height !== css) b.style.height = css
    if (b.width !== width) b.width = width
    if (b.height !== height) b.height = height
  }
  if (session.world) paint()
}
const fitting = () =>
  Math.min(
    v.width / (session.world.width + 18),
    Math.max(70, v.height - (session.game && watching() ? 16 : 103)) / (session.world.height + 26)
  )
function inBounds() {
  const cam = v.cam
  if (cam.fit) {
    cam.x = session.world.width / 2
    cam.y = session.world.height / 2
    cam.z = fitting()
  }
  cam.z = clamp(cam.z, fitting(), 2.68)
  cam.x = clamp(cam.x, 0, session.world.width)
  cam.y = clamp(cam.y, -30, session.world.height + 30)
}
function paint() {
  if (Film.active) return Film.draw()
  if (Stands.active) return
  Guide.position()
  v.redraw = repaint
  if (!Tactics.active) inBounds()
  v.arrivals = arrivals(session.game, v.mode === 'unit' && G.unit(session.game, v.sel), v.opts)
  P.draw(v)
  if (Tactics.active) return
  navigation()
  if (session.tutorial) learnLocate()
  const hint = $('lesson')
  if (!hint.hidden) {
    const near = (i) => {
      const c = session.world.C[i]
      if (!c) return false
      const y = (c.Y - v.cam.y) * v.cam.z + v.height / 2
      return (
        y > v.height - 182 && y < v.height + 30 && (c.X - v.cam.x) * v.cam.z + v.width / 2 > v.width - 303
      )
    }
    hint.classList.toggle('raised', !!v.lesson && !v.lesson.confirm && (near(v.lesson.i) || near(v.lesson.j)))
  }
}
function repaint() {
  if (!session.dirty)
    requestAnimationFrame(() => {
      session.dirty = false
      if (session.world) paint()
    })
  session.dirty = true
}
function home(draw = true) {
  const c = session.world.C[session.world.homes[session.player]]
  v.cam = {
    x: c.X + 36,
    y: c.Y + (!v.wide && v.height < 448 ? 32 : 0),
    z: Math.min(v.wide ? 1.14 : 1.065, Math.max(0.76, v.width / 415), Math.max(0.68, v.height / 488)),
  }
  if (draw) paint()
}
function center(i, force = false, z = 0) {
  const c = session.world.C[i],
    a = v.cam
  if (!c) return
  if (z) a.z = z
  const px = (c.X - a.x) * a.z + v.width / 2,
    py = (c.Y - a.y) * a.z + v.height / 2
  if (
    force ||
    a.z < 0.52 ||
    px < 54 ||
    px > v.width - 54 ||
    py < 107 ||
    py > v.height - 96 ||
    (v.wide && px > v.width - 455 && py > v.height - 215)
  ) {
    v.cam = { x: c.X, y: c.Y + 4, z: Math.max(0.78, a.z) }
    if (force && v.mode === 'unit' && v.sel === i && !v.wide && canAct()) SafeTap.clearGate()
    paint()
  }
}
function zoom(by, dx = 0, dy = 0) {
  SafeTap.clear()
  let a = v.cam,
    z = clamp(a.z * by, fitting(), 2.68)
  a.x += dx * (1 / a.z - 1 / z)
  a.y += dy * (1 / a.z - 1 / z)
  a.z = z
  a.fit = z === fitting()
  repaint()
}
function tile(x, y) {
  const r = rect(),
    a = v.cam,
    px = (x - r.x - v.width / 2) / a.z + a.x,
    py = (y - r.y - v.height / 2) / a.z + a.y
  let i = -1,
    d = 999
  const row = Math.round(py / 76 - 0.65)
  for (let j = Math.max(0, row - 1); j <= Math.min(session.world.h - 1, row + 1); j++) {
    const k = j * session.world.w + clamp(Math.round(px / 100 - 0.5 - (j % 2) * 0.5), 0, session.world.w - 1),
      c = session.world.C[k],
      z = Math.hypot((px - c.X) / 52, (py - c.Y) / 49)
    if (z < d) {
      i = k
      d = z
    }
  }
  return d < 1.19 ? i : -1
}

export { center, home, inBounds, paint, rect, repaint, resize, tile, zoom }
