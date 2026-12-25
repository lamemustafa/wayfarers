import { Sound } from '../audio/effects.mjs'
import { $, G } from './core.mjs'
import { replyPace } from './reply-pace.mjs'
import { pause, v } from './preferences.mjs'
import { session } from './session.mjs'
import { folk } from '../ui/components.mjs'
import { over } from './selectors.mjs'
import { add, toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { center } from '../map/camera.mjs'
import { close } from '../ui/dialogs.mjs'
import { knownSide, publicShots } from '../objectives/progress.mjs'
import { beKnown } from '../objectives/lights.mjs'
import { threatText } from '../objectives/race.mjs'
import { clearLesson } from '../guide/unlocks.mjs'
import { choose, sync } from './selection.mjs'
import { cancel } from '../combat/aim.mjs'
import { effect, motion, strikeFx } from '../orders/feedback.mjs'
import { veil } from '../setup/pass-play.mjs'
import { humanIncome, incomeToast } from '../economy/income.mjs'
import { canAct } from './mode.mjs'

import { score } from '../objectives/score.mjs'

import Captain from '../../server/app/captain.cjs'

/** @type {typeof import("../transport.mjs").submitTurn} */
let submitTurn
export function bindRuntimeTurns(ports) {
  ;({ submitTurn } = ports)
}

function finish() {
  v.busy = false
  v.aim = v.fx = v.motion = null
  v.mode = 'land'
  v.target = null
  session.history = []
  close()
  sync()
  save()
  Sound.play(session.game.winner === session.player ? 'win' : 'loss')
  score()
}
async function reply() {
  const sightings = () => {
    const vis = G.sight(session.game, session.player)
    return session.game.units.filter((e) => vis.has(e.at) && e.p !== session.player)
  }
  const known = new Set(sightings().map((e) => e.id))
  v.busy = true
  session.skip = session.swift
  const pace = replyPace(G, session.game, session.player)
  const homeCam = { ...v.cam }
  let n = 0,
    damage = 0,
    loss = 0
  v.mode = 'land'
  while (session.game.turn !== session.player && !over()) {
    const p = session.game.turn
    sync()
    for (const a of Captain.plan(session.game)) {
      const view = G.sight(session.game, session.player),
        visible = view.has(a.j),
        from = view.has(a.i),
        hit = a.k === 'hit'
      let [label, tone] = effect(a)
      if (hit && !from) label = 'Under fire · −' + a.hit
      const playerTarget =
        hit &&
        (G.unit(session.game, a.j)?.p === session.player || G.town(session.game, a.j)?.p === session.player)
      const show = visible && !session.skip && !v.still && pace.show(n, playerTarget)
      const seenMove = show && from && (!a.path || a.path.every((i) => view.has(i)))
      const routine =
        seenMove &&
        a.k === 'go' &&
        known.has(G.unit(session.game, a.i)?.id) &&
        !a.land &&
        !a.board &&
        !a.rescue &&
        !a.pilot &&
        !a.road &&
        !a.guided &&
        !(a.special >= 0) &&
        ![5, 6, 8].includes(session.world.map[a.j]) &&
        !G.town(session.game, a.j)
      if (show) {
        center(a.j)
        if (seenMove) await motion(a)
      }
      const litBefore = G.wake(session.game) ? G.working(session.game, session.player).length : 0
      if (!G.execute(session.game, a)) throw Error('Invalid rival order ' + a.k)
      if (litBefore && G.working(session.game, session.player).length < litBefore) {
        const here = G.lamp(session.game, a.j)
        add(
          (here && beKnown(here) ? here.name : 'A light') +
            ' cut · ' +
            litBefore +
            ' → ' +
            G.working(session.game, session.player).length +
            ' lights'
        )
      }
      if (visible && (knownSide(p) || playerTarget)) {
        add((knownSide(p) ? folk(p)[0] : 'Beyond sight') + ' · ' + label)
        if (playerTarget) {
          damage += a.hit
          if (a.kill) loss++
        }
        if (show && !session.skip) {
          v.fx = {
            i: a.j,
            label,
            start: performance.now(),
            water: tone === 'water',
            power: ['fly', 'light', 'evolve', 'project'].includes(a.k) || a.splash?.length,
            targets: a.splash?.filter((i) => view.has(i)),
            hit,
            impact: strikeFx(a, from),
          }
          Sound.play(tone)
          sync()
          await pause(pace.pauseAfter(a, n, routine))
        }
        n++
      }
      if (over()) break
    }
    if (!v.still && !session.skip && n === 0 && pace.waitForRival()) await pause(270)
    G.end(session.game)
  }
  v.busy = false
  v.fx = null
  session.skip = false
  v.cam = homeCam
  if (over()) {
    finish()
    return
  }
  choose()
  sync()
  center(v.sel)
  save()
  const danger = session.game.sides.some(
    (z, p) =>
      p !== session.player &&
      (knownSide(p) || (G.wake(session.game) && session.game.pending.includes(p))) &&
      G.claim(session.game, p)
  )
  const msg = danger
    ? threatText()
    : session.game.pending.includes(session.player)
      ? G.claim(session.game, session.player)
        ? 'Held once · defend this round'
        : 'Hold broken · reclaim before dusk'
      : damage
        ? 'You took ' + damage + ' damage' + (loss ? ' · ' + loss + ' lost' : '')
        : ''
  const recovery = G.vacancies(session.game.sides[session.player])
    ? G.vacancies(session.game.sides[session.player]) + ' replacements · open Towns'
    : ''
  const count = sightings().filter((e) => !known.has(e.id)).length
  const arrival = count ? count + (count === 1 ? ' rival crew' : ' rival crews') + ' newly in sight' : ''
  const recap = [msg, arrival, recovery, humanIncome()].filter(Boolean).join(' · ')
  if (recap) {
    add(recap)
    save()
  }
  if ((msg || arrival || recovery) && !publicShots().length && !session.signal?.alarm)
    toast(
      [msg, arrival, recovery].filter(Boolean).join(' · '),
      arrival ? 3800 : recovery ? 3400 : danger ? 3000 : 2000
    )
  else incomeToast()
  Sound.play('turn')
}
function end() {
  if (!canAct()) return
  clearLesson()
  close()
  cancel()
  if (session.room) {
    submitTurn()
    return
  }
  session.history = []
  session.notes = session.notes.slice(-90)
  v.fx = null
  $('toast').hidden = true
  G.end(session.game)
  if (over()) {
    finish()
    return
  }
  if (session.game.mode === 'pass') {
    veil()
    return
  }
  save()
  reply()
}

export { end, finish, reply }
