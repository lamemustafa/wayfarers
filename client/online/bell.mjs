import { panel } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { toast } from '../ui/notifications.mjs'
import { suit } from '../ui/dialogs.mjs'
import { canAct } from '../runtime/mode.mjs'

const bell = (() => {
  const pref = 'starwake.turnBell.v1'
  let enabled = false,
    ctx,
    bus,
    missed = false,
    blocked = false,
    ringId = 0
  try {
    enabled = localStorage.getItem(pref) === 'on'
  } catch {}
  function arm() {
    if (!enabled || !session.room || session.room.seat < 0) return
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = new (window.AudioContext || window.webkitAudioContext)()
        bus = ctx.createGain()
        bus.connect(ctx.destination)
      }
      blocked = false
      if (ctx.state !== 'running')
        ctx.resume().catch(() => {
          blocked = true
        })
    } catch {
      blocked = true
    }
  }
  function stop() {
    ringId++
    missed = false
    if (bus) {
      bus.disconnect()
      bus = ctx.createGain()
      bus.connect(ctx.destination)
    }
  }
  function ring(sample = false) {
    if (!enabled || !session.room || session.room.seat < 0) return
    if (!ctx || ctx.state !== 'running') {
      if (!sample) missed = true
      return
    }
    missed = false
    const now = ctx.currentTime + 0.018
    // A rising harbour call with a soft, shorter answer. Separate from music and effects.
    for (const [f, d, length, amp] of [
      [523, 0, 0.61, 0.146],
      [784, 0.19, 0.66, 0.14],
      [1046, 0.39, 0.98, 0.13],
      [784, 1.07, 0.52, 0.085],
      [1046, 1.25, 0.89, 0.1],
    ]) {
      for (const [ratio, strength, decay] of [
        [1, 1, 1],
        [2.014, 0.21, 0.49],
        [3.98, 0.066, 0.24],
      ]) {
        const o = ctx.createOscillator(),
          gain = ctx.createGain(),
          t = now + d
        o.frequency.value = f * ratio
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.exponentialRampToValueAtTime(amp * strength, t + 0.014)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + length * decay)
        o.connect(gain)
        gain.connect(bus)
        o.onended = () => {
          o.disconnect()
          gain.disconnect()
        }
        o.start(t)
        o.stop(t + length * decay + 0.03)
      }
    }
  }
  const label = () => (enabled ? (ctx ? 'Bell on' : 'Arm bell') : 'Turn bell')
  const icon = () =>
    '<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11a7 7 0 0 1 14 0v3l2 3H3l2-3zM10 20q2 3 4 0M12 2v2"/>' +
    (enabled ? '<path d="M1 9q0-4 3-6m16 0q3 2 3 6"/>' : '') +
    '</svg>'
  const button = () =>
    btn(
      'bell',
      icon() + '<span>' + label() + '</span>',
      'turnBell',
      'aria-pressed="' +
        !!(enabled && ctx) +
        '" aria-label="' +
        (enabled && ctx ? 'Turn off the turn bell' : 'Turn on a chime when your turn starts') +
        '"'
    )
  const row = () =>
    session.room && session.room.seat >= 0
      ? '<div class="row bellRow"><strong>Turn alert<small class="sub">A chime on this device, even with game sounds off. Keep the tab open and the screen awake.</small></strong>' +
        button() +
        '</div>'
      : ''
  function toggle(off = false) {
    enabled = !off && (!enabled || !ctx)
    stop()
    if (enabled) arm()
    if (blocked) enabled = false
    try {
      localStorage.setItem(pref, enabled ? 'on' : 'off')
    } catch {}
    for (const el of document.querySelectorAll('.turnBell')) {
      el.innerHTML = icon() + '<span>' + label() + '</span>'
      el.setAttribute('aria-pressed', String(enabled))
      el.setAttribute(
        'aria-label',
        enabled && ctx ? 'Turn off the turn bell' : 'Turn on a chime when your turn starts'
      )
    }
    suit()
    if (off) return
    const info = blocked
      ? 'Sound is unavailable on this device.'
      : enabled
        ? 'Bell on · Keep this tab open and your screen awake.'
        : 'Turn bell off'
    if (panel.open) {
      const el = panel.querySelector('.bellRow .sub')
      if (el) el.textContent = info
    } else toast(info, 3500)
    if (enabled) {
      const id = ringId
      ctx
        .resume()
        .then(() => {
          if (id === ringId) ring(true)
        })
        .catch(() => {
          if (id === ringId) {
            toggle(true)
            toast('Tap Sound and try the bell again.')
          }
        })
    }
  }
  function catchup() {
    if (!missed || !enabled || document.hidden || !session.room || !session.game || !canAct()) return
    if (ctx?.state === 'running') ring()
    else if (ctx)
      ctx
        .resume()
        .then(() => {
          if (missed && session.room && session.game && canAct()) ring()
        })
        .catch(() => {})
  }
  function gesture(e) {
    if (!enabled || !session.room || e.target?.closest?.('.turnBell')) return
    const fresh = !ctx
    arm()
    missed = false
    if (fresh && ctx)
      for (const el of document.querySelectorAll('.turnBell')) {
        el.innerHTML = icon() + '<span>' + label() + '</span>'
        el.setAttribute('aria-pressed', 'true')
        el.setAttribute('aria-label', 'Turn off the turn bell')
      }
  }
  document.addEventListener('pointerdown', gesture, true)
  document.addEventListener('keydown', gesture, true)
  document.addEventListener('visibilitychange', catchup)
  window.addEventListener('pagehide', stop)
  return { button, row, toggle, ring, stop, on: () => enabled }
})()

export { bell }
