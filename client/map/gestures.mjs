import { Sound } from '../audio/effects.mjs'
import { board, panel } from '../runtime/core.mjs'
import { Stands } from '../online/spectator.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { media, v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { clamp } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { paint, rect, repaint, resize, tile, zoom } from './camera.mjs'
import { SafeTap } from './safe-tap.mjs'
import { preview } from './move-preview.mjs'
import { lookAt, lookInfo } from '../online/waiting.mjs'
import { looking } from '../online/access.mjs'
import { tap } from './tap.mjs'
import { learnDo } from '../guide/practice.mjs'
import { pointers } from './pointers.mjs'

let consumeRelease = false
// iOS can synthesize a second click over a sheet or a button shifted by the order.
// Discard just that click. Any fresh pointer press gets normal behavior immediately.
document.addEventListener(
  'pointerdown',
  (e) => {
    consumeRelease = false
    if (!board.contains(e.target)) SafeTap.clear()
  },
  true
)
document.addEventListener(
  'click',
  (e) => {
    if (consumeRelease && e.detail > 0) {
      consumeRelease = false
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },
  true
)
board.addEventListener('contextmenu', (e) => e.preventDefault())
function mid(r) {
  const a = [...pointers.values()],
    f = a[0],
    g = a[1] || f
  return [
    (f.x + g.x) / 2 - r.x - v.width / 2,
    (f.y + g.y) / 2 - r.y - v.height / 2,
    Math.hypot(f.x - g.x, f.y - g.y),
  ]
}
board.addEventListener('pointerdown', (e) => {
  if (!session.game || e.button !== 0 || Stands.active || Tactics.active) return
  Sound.arm()
  if (!pointers.size) session.dragged = false
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, a: e.clientX, b: e.clientY })
  board.setPointerCapture(e.pointerId)
  session.dragged ||= pointers.size > 1
  if (session.dragged) SafeTap.clear()
  else SafeTap.begin(e)
  clearTimeout(session.pressTimer)
  if (!session.tutorial && !session.dragged && !v.aim && !v.busy && v.cam.z >= 0.48) {
    const i = tile(e.clientX, e.clientY)
    if (i >= 0)
      session.pressTimer = setTimeout(() => {
        if (!session.dragged && pointers.size === 1 && !v.busy && !panel.open) {
          session.dragged = true
          consumeRelease = true
          if (looking()) {
            lookAt(i)
            if (!panel.open) lookInfo()
          } else preview(i)
        }
      }, 390)
  }
})
board.addEventListener('pointerleave', SafeTap.leave)
window.addEventListener('blur', SafeTap.clear)
window.addEventListener('resize', SafeTap.clear)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') SafeTap.clear()
})
let dragRest
board.addEventListener('pointermove', (e) => {
  const old = pointers.get(e.pointerId)
  if (!old) return SafeTap.hover(e)
  if (!session.dragged && Math.hypot(e.clientX - old.a, e.clientY - old.b) < 6) return
  SafeTap.clear()
  clearTimeout(session.pressTimer)
  session.dragged = true
  v.panning = true
  clearTimeout(dragRest)
  dragRest = setTimeout(() => {
    v.panning = false
    repaint()
  }, 155)
  // A single-pointer pan needs only deltas. Do not make the browser
  // synchronously resolve layout twice for every mouse or touch event.
  const bounds = pointers.size > 1 ? rect() : null
  const [x, y, d] = bounds ? mid(bounds) : [old.x, old.y, 0]
  old.x = e.clientX
  old.y = e.clientY
  const [a, b, l] = bounds ? mid(bounds) : [old.x, old.y, 0]
  v.cam.fit = false
  v.cam.x += (x - a) / v.cam.z
  v.cam.y += (y - b) / v.cam.z
  if (d > 10) zoom(l / d, a, b)
  else repaint()
})
for (const k of ['pointerup', 'pointercancel'])
  board.addEventListener(k, (e) => {
    clearTimeout(session.pressTimer)
    if (!pointers.delete(e.pointerId) || pointers.size) return
    clearTimeout(dragRest)
    if (v.panning) {
      v.panning = false
      repaint()
    }
    if (!session.dragged && k === 'pointerup') {
      consumeRelease = true
      let i = tile(e.clientX, e.clientY)
      if (i < 0) SafeTap.clear()
      if (i >= 0 && !SafeTap.guarded(e, i)) session.tutorial ? learnDo(i) : tap(i, e.clientX, e.clientY)
    } else {
      SafeTap.clear()
      if (!v.busy) save()
    }
  })
let settledZoom
board.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (!session.game) return
    clearTimeout(settledZoom)
    v.rolling = true
    settledZoom = setTimeout(() => {
      v.rolling = false
      repaint()
    }, 95)
    const r = rect()
    zoom(
      Math.exp(-clamp(e.deltaY, -140, 140) * 0.003),
      e.clientX - r.x - v.width / 2,
      e.clientY - r.y - v.height / 2
    )
    clearTimeout(session.saving)
    session.saving = setTimeout(() => {
      if (!v.busy) save()
    }, 260)
  },
  { passive: false }
)
let sizeFrame = 0
function requestSize() {
  if (!sizeFrame)
    sizeFrame = requestAnimationFrame(() => {
      sizeFrame = 0
      resize()
    })
}
window.addEventListener('resize', requestSize)
window.visualViewport?.addEventListener('resize', requestSize)
document.fonts?.ready.then(requestSize)
media.onchange = () => {
  v.still = media.matches
  if (session.world) paint()
}
