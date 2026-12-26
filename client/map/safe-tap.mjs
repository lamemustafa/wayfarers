import { $, G, panel, planning } from '../runtime/core.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { active } from '../runtime/selectors.mjs'
import { rect, tile } from './camera.mjs'
import { canAct } from '../runtime/mode.mjs'

import { stepHint } from './step-hint.mjs'
import { arrivals } from '../orders/arrival.mjs'

// A press highlights the tile. A boundary hit may orient you, but never spends an order.
const SafeTap = (() => {
  let press, ring, timeout, pending, hoverStep
  const hint = (step) => stepHint(step, arrivals(session.game, active(), v.opts).get(step.j))
  function hide() {
    clearTimeout(timeout)
    hoverStep = null
    ring?.remove()
  }
  function clear() {
    press = pending = null
    hide()
  }
  // A confirmation never outlives its exact legal move, seat or board version.
  function confirm(step) {
    const same =
      pending?.step === step &&
      pending.game === session.game &&
      pending.version === session.room?.version &&
      pending.round === session.game.round &&
      pending.player === session.player &&
      pending.id === active()?.id
    clear()
    if (same) return true
    pending = {
      step,
      game: session.game,
      version: session.room?.version,
      round: session.game.round,
      player: session.player,
      id: active()?.id,
    }
    mark(step.j, hint(step), 'Tap again to move')
    timeout = setTimeout(clear, 6000)
    return false
  }
  function hover(e) {
    if (
      press ||
      pending ||
      e.pointerType !== 'mouse' ||
      e.buttons ||
      !session.game ||
      session.tutorial ||
      panel.open ||
      v.aim ||
      v.busy ||
      v.cam.z < 0.48 ||
      !canAct()
    )
      return
    const i = tile(e.clientX, e.clientY)
    const step = v.opts.find((o) => o.k === 'go' && o.j === i)
    if (step === hoverStep) return
    if (!step) return leave()
    mark(i, hint(step))
    hoverStep = step
  }
  function leave() {
    if (hoverStep) hide()
  }
  function mark(i, text, instruction) {
    hide()
    if (!ring) {
      ring = document.createElement('div')
      ring.id = 'placeCue'
      ring.setAttribute('role', 'status')
    }
    const r = rect(),
      c = session.world.C[i],
      a = v.cam
    const x = r.x + v.width / 2 + (c.X - a.x) * a.z,
      y = r.y + v.height / 2 + (c.Y - a.y) * a.z
    ring.style.cssText =
      'left:' +
      Math.round(x) +
      'px;top:' +
      Math.round(y) +
      'px;width:' +
      Math.round(92 * a.z) +
      'px;height:' +
      Math.round(95 * a.z) +
      'px'
    ring.textContent = ''
    if (hint) {
      const label = document.createElement('span')
      label.textContent = hint === true ? 'Tap closer to the centre' : hint
      if (instruction) {
        const b = document.createElement('b')
        b.textContent = instruction
        label.append(b)
      }
      label.style.left = Math.min(innerWidth - 115, Math.max(115, x)) - x + 'px'
      label.style.top =
        (y < 155 ? Math.min(75, a.z * 50) + 6 : -Math.min(75, a.z * 50) - (instruction ? 51 : 36)) + 'px'
      ring.append(label)
    }
    document.body.append(ring)
    if (hint === true) timeout = setTimeout(hide, 2300)
  }
  function nearEdge(i, x, y, type) {
    // Compare the selected hex to all its neighbours using the game's pick metric.
    // Normalise the perpendicular margin in CSS pixels, independent of DPR.
    const a = v.cam,
      r = rect(),
      c = session.world.C[i]
    const px = (x - r.x - v.width / 2) / a.z + a.x - c.X,
      py = (y - r.y - v.height / 2) / a.z + a.y - c.Y
    const gap = Math.min(type === 'mouse' ? 2.15 : 2.75, 4.35 * a.z)
    return session.world.near[i].some((j) => {
      const dx = session.world.C[j].X - c.X,
        dy = session.world.C[j].Y - c.Y,
        nx = dx / (52 * 52),
        ny = dy / (49 * 49)
      return (((dx / 2 - px) * nx + (dy / 2 - py) * ny) / Math.hypot(nx, ny)) * a.z < gap
    })
  }
  function begin(e) {
    hide()
    if (!canAct() || session.tutorial || v.aim || v.busy || panel.open || v.cam.z < 0.48) return
    const i = tile(e.clientX, e.clientY),
      who = active(),
      z = v.cam.z
    press = {
      i,
      selection: v.sel,
      version: session.room?.version,
      x: e.clientX,
      y: e.clientY,
      z,
      cx: v.cam.x,
      cy: v.cam.y,
      unit: who?.id,
    }
    const step = v.opts.find((o) => o.k === 'go' && o.j === i)
    if (pending && pending.step !== step) pending = null
    if (step) mark(i, hint(step), pending ? 'Release to move' : '')
  }
  function guarded(e, i) {
    const down = press
    press = null
    hide()
    if (
      !planning ||
      !session.room ||
      !canAct() ||
      session.tutorial ||
      v.aim ||
      v.cam.z < 0.48 ||
      v.busy ||
      panel.open
    )
      return false
    const step = v.opts.find((o) => o.k === 'go' && o.j === i)
    if (
      !down ||
      down.version !== session.room.version ||
      down.selection !== v.sel ||
      down.unit !== active()?.id ||
      down.z !== v.cam.z ||
      down.cx !== v.cam.x ||
      down.cy !== v.cam.y ||
      down.i !== i ||
      Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 6
    ) {
      clear()
      if (step) mark(i, true)
      return true
    }
    if (!step || session.checkStep) return false
    if (nearEdge(i, e.clientX, e.clientY, e.pointerType) || nearEdge(i, down.x, down.y, e.pointerType)) {
      clear()
      mark(i, true)
      return true
    }
    return false
  }
  // When the roster focuses a crew, keep a reachable friendly gate clear of floating controls.
  // User-controlled pans and zooms are never corrected.
  function clearGate() {
    const home = v.opts.find(
      (o) =>
        o.k === 'go' &&
        G.town(session.game, o.j)?.home === session.player &&
        G.town(session.game, o.j).p === session.player
    )
    if (!home) return
    const b = rect(),
      a = v.cam,
      c = session.world.C[home.j],
      x = b.x + v.width / 2 + (c.X - a.x) * a.z,
      y = b.y + v.height / 2 + (c.Y - a.y) * a.z
    const blocks = ['goal', 'bearing', 'activation', 'tableBtn', 'legend', 'map', 'deck', 'camera']
      .map((k) => $(k)?.getBoundingClientRect())
      .filter((q) => q?.width && q.left - 18 < x && x < q.right + 18)
    const clearAt = (j) =>
      j >= b.top + 24 &&
      j <= b.top + v.height - 20 &&
      !blocks.some((q) => j > q.top - 20 && j < q.bottom + 20)
    if (clearAt(y)) return
    for (let n = 6; n <= Math.min(140, 0.32 * v.height); n += 6) {
      for (const dy of [-n, n]) {
        if (!clearAt(y + dy)) continue
        const ownY = b.top + v.height / 2 - 4 * a.z + dy
        if (ownY < b.top + 70 || ownY > b.top + v.height - 64) continue
        a.y -= dy / a.z
        return
      }
    }
  }
  return { clear, begin, guarded, clearGate, confirm, hover, leave }
})()

export { SafeTap }
