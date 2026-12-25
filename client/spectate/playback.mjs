import { Sound } from '../audio/effects.mjs'
import { $, G, put } from '../runtime/core.mjs'
import { pause, v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { banner, btn, folk } from '../ui/components.mjs'
import { over } from '../runtime/selectors.mjs'
import { save } from '../persistence/local.mjs'
import { resize } from '../map/camera.mjs'
import { continueAfterLoss } from './continuation.mjs'
import { castLog } from './history.mjs'
import { sync } from '../runtime/selection.mjs'
import { effect, motion, strikeFx } from '../orders/feedback.mjs'

import { formatNames } from '../setup/preset.mjs'
import { watching } from '../runtime/mode.mjs'

import Captain from '../../server/app/captain.cjs'

/** @type {typeof import("../runtime/turns.mjs").finish} */
let finish
export function bindSpectatePlayback(ports) {
  ;({ finish } = ports)
}

function stopStage() {
  session.runToken++
  session.defeatWatch = null
  clearTimeout(session.watchTimer)
  clearTimeout(session.roomWait)
  session.paused = true
  session.castBusy = false
  session.clean = false
  document.body.classList.remove('broadcast')
}
function cameraDeck() {
  const display = watching(),
    changed = document.body.classList.contains('broadcast') !== display
  document.body.classList.toggle('broadcast', display)
  if (!display) {
    if (changed) resize()
    return
  }
  $('broadcast').classList.toggle('clean', session.clean && !over())
  const header = G.wake(session.game)
    ? 'Dusk ' + session.game.round + '/' + session.game.limit
    : 'Round ' + session.game.round + (session.game.style === 'dominion' ? '' : '/' + session.game.limit)
  const controls =
    session.room || over()
      ? ''
      : btn(
          'tempo',
          session.castSpeed + '×',
          'castTempo',
          'aria-label="Playback speed ' + session.castSpeed + ' times"'
        ) + btn('log', 'History', 'castHistory')
  put(
    'broadcast',
    `<div class="castHead"><span>${formatNames[session.game.style]} · ${header}</span>${controls}</div><div class="castScores">${session.game.sides.map((h, p) => `<b class="${p === session.game.turn ? 'turn' : ''}">${banner(p)} ${h.dead ? 'out' : session.game.style === 'dominion' ? G.town(session.game, session.world.homes[p]).wall : G.wake(session.game) ? G.working(session.game, p).length + '/3 ★ ' + (G.crowned(session.game, p) ? '♛ ' : '') + G.raceValue(session.game, p) + (session.game.pending.includes(p) && G.claim(session.game, p) ? ' · 1/2' : '') : G.points(session.game, p)}</b>`).join('')}</div>` +
      '<div class="castControls">' +
      (over()
        ? ''
        : session.room
          ? '<b>Watching · ' + folk(session.game.turn)[0] + '</b>'
          : btn('play', session.paused ? 'Play' : 'Pause', 'main') + btn('step', 'One turn', 'key')) +
      (session.defeatWatch ? btn('returnResult', 'My result', 'key') : '') +
      btn('goal', 'Scores', 'key') +
      btn('menu', 'Menu', 'key') +
      '</div>' +
      (session.castMessage && !session.room && !over()
        ? '<div class="castNews" role="status">' + session.castMessage + '</div>'
        : '')
  )
  const rect = $('broadcast').getBoundingClientRect()
  const gap = Math.ceil(rect.height + 20) + 'px'
  if (document.body.style.getPropertyValue('--cast-gap') !== gap || changed) {
    document.body.style.setProperty('--cast-gap', gap)
    resize()
  }
}
function stage(original = null) {
  stopStage()
  session.defeatWatch = original
  session.player = session.game.turn
  v.cam = { fit: true }
  v.mode = 'land'
  v.sel = session.world.homes[session.player]
  sync()
  save()
}
function watchBotsFinish() {
  if (session.defeatWatch) return false
  const copy = continueAfterLoss(session.game, session.room)
  if (!copy) return false
  // The player's result stays authoritative, including their fog and turn log.
  // Only the simulation lives in memory. A fresh game discards it via stopStage.
  const { game, player, notes, castSpeed, castMessage } = session
  const { sel, mode, cam } = v
  session.game = copy
  session.notes = []
  session.castMessage = 'Tap Play to follow the survivors. Tap the speed to change it.'
  session.castSpeed = 1
  stage({ game, player, notes, castSpeed, castMessage, view: { sel, mode, cam } })
  return true
}
function returnToResult() {
  if (!session.defeatWatch) return false
  const { view, ...original } = session.defeatWatch
  stopStage()
  Object.assign(session, original)
  Object.assign(v, view, { fx: null, motion: null, arrival: null })
  sync()
  return true
}
async function runCast() {
  if (session.castBusy || over() || session.room || session.game.mode !== 'watch') return
  const token = session.runToken
  session.castBusy = true
  if (session.defeatWatch) session.castMessage = ''
  const p = session.game.turn
  session.player = p
  for (const a of Captain.plan(session.game)) {
    if (token !== session.runToken) return
    const [label, tone] = effect(a),
      prior = session.game.sides.map((_, i) => G.working(session.game, i).length)
    const important =
      ['signal', 'hit', 'settle', 'evolve', 'port', 'fly', 'light', 'perk'].includes(a.k) ||
      (a.k === 'go' && (G.lamp(session.game, a.j) || G.lamp(session.game, a.i)))
    if (important) {
      v.sel = a.i
      v.cam = { x: session.world.C[a.j].X, y: session.world.C[a.j].Y, z: Math.min(1.12, v.width / 330) }
      sync()
      if (!v.still) await motion(a)
      if (token !== session.runToken) return
    }
    if (!G.execute(session.game, a)) throw Error('Watch order failed')
    castLog(p, a, label, prior)
    if (important) {
      v.fx = {
        i: a.j,
        start: performance.now(),
        label,
        hit: a.k === 'hit',
        impact: strikeFx(a),
        water: tone === 'water',
        power: ['fly', 'light', 'evolve', 'project'].includes(a.k) || a.splash?.length,
        targets: a.splash,
      }
      Sound.play(tone)
      sync()
      await pause((v.still ? 20 : 540) / session.castSpeed)
    }
    if (over()) break
  }
  if (token !== session.runToken) return
  G.end(session.game)
  session.castBusy = false
  session.notes = session.notes.slice(-100)
  v.fx = null
  if (session.game.turn === session.game.first && session.game.volleys.length) v.arrival = performance.now()
  if (over()) {
    session.paused = true
    finish()
    return
  }
  session.player = session.game.turn
  v.cam = { fit: true }
  v.sel = session.world.homes[session.player]
  sync()
  save()
  if (!session.paused) session.watchTimer = setTimeout(runCast, 1100 / session.castSpeed)
}

export { cameraDeck, runCast, stage, stopStage, watchBotsFinish, returnToResult }
