import { Sound } from '../audio/effects.mjs'
import { $, land, panel } from './core.mjs'
import { Stands } from '../online/spectator.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { Film } from '../online/replay.mjs'
import { session } from './session.mjs'
import { v } from './preferences.mjs'
import { clamp } from '../ui/notifications.mjs'
import { center, paint } from '../map/camera.mjs'
import { audio, suit, wasDismissed } from '../ui/dialogs.mjs'
import { battleInfo, legend } from '../map/legend.mjs'
import { preview } from '../map/move-preview.mjs'
import { groundInfo } from '../map/terrain.mjs'
import { titleFor } from '../setup/opening.mjs'
import { dismissStudy } from '../guide/unlocks.mjs'
import { cancel } from '../combat/aim.mjs'
import { tap } from '../map/tap.mjs'
import { op } from './dispatch.mjs'
import { learnExit } from '../guide/practice.mjs'

// The first actual choice (including Sail) may start audio. Never start it
// during page load, while opening sound settings or when switching it off.
document.addEventListener(
  'click',
  (e) => {
    const b = e.target.closest('button')
    if (e.isTrusted && b && !b.disabled && !['mute', 'music', 'audio'].includes(b.dataset.op || b.id)) {
      const before = Sound.state().music
      Sound.arm()
      if (!before && Sound.state().music) suit()
    }
  },
  true
)

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-ground]') && !v.busy && session.game) {
    groundInfo()
    return
  }
  if (e.target.closest('[data-battle]') && v.aim) {
    battleInfo()
    return
  }
  if (e.target.closest('[data-detail]') && !v.busy && session.game) {
    op(e.target.closest('[data-detail]').dataset.detail === 'manage' ? 'manage' : 'unit')
    return
  }
  const b = e.target.closest('button')
  if (!b || b.disabled || (!session.game && !b.dataset.op?.startsWith('har:'))) return
  op(b.dataset.op || b.id)
})
document.addEventListener('keydown', (e) => {
  if (!session.game || v.busy || panel.open || Film.active || Stands.active || Tactics.active) return
  if (e.key === 'Escape') {
    if (!$('lesson').hidden) return dismissStudy()
    cancel()
    return
  }
  if (e.key === '?' || e.key === 'F1') {
    e.preventDefault()
    legend()
    return
  }
  if (e.key === 'Enter' && e.target.closest('[data-battle]')) {
    battleInfo()
    return
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-ground],[data-detail]')) {
    e.preventDefault()
    e.target.closest('[data-ground]')
      ? groundInfo()
      : op(e.target.closest('[data-detail]').dataset.detail === 'manage' ? 'manage' : 'unit')
    return
  }

  if (e.key === '+' || e.key === '=') {
    op('plus')
    return
  }
  if (e.key === '-') {
    op('minus')
    return
  }
  if (e.target !== land) return
  const n = v.cursor ?? v.sel,
    c = session.world.C[n]
  if (e.key === 'Enter') {
    e.preventDefault()
    if (e.shiftKey) preview(n)
    else tap(n)
    return
  }
  const d = { ArrowUp: -session.world.w, ArrowDown: session.world.w, ArrowLeft: -1, ArrowRight: 1 }[e.key]
  if (d) {
    e.preventDefault()
    v.cursor = clamp(n + d, 0, session.world.n - 1)
    center(v.cursor)
    paint()
  }
})
// Escape on a dialog. 'stay' keeps it open, 'handled' has already moved on,
// and undefined lets the browser close it.
function escapeDialog() {
  const { kind } = panel.dataset
  if (kind === 'harbour') return 'stay'
  if (session.tutorial) {
    learnExit()
    return 'handled'
  }
  if (kind === 'veil' || (kind === 'lobby' && !session.hasGame)) return 'stay'
  if (kind === 'settings' || (!session.hasGame && !session.room)) {
    op('close')
    return 'handled'
  }
}
panel.addEventListener('cancel', (e) => {
  if (escapeDialog()) e.preventDefault()
})
panel.addEventListener('close', () => {
  const ours = wasDismissed()
  if (panel.open) return
  // Reopen the same dialog. Drawing it again would replay its game steps.
  if (!ours && escapeDialog() === 'stay') panel.showModal()
  else if (session.game) titleFor(session.game.style)
})
panel.addEventListener('click', (e) => {
  if (!session.tutorial && e.target === panel && panel.dataset.kind !== 'veil') {
    const r = panel.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) op('close')
  }
})
document.addEventListener('visibilitychange', () => {
  if (session.game) {
    suit()
    if (!document.hidden && panel.open && panel.dataset.kind === 'sound') audio()
  }
})
