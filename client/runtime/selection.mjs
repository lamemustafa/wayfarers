import { Sound } from '../audio/effects.mjs'
import { $, G, P } from './core.mjs'

import { session } from './session.mjs'
import { v } from './preferences.mjs'
import { active, army, over, ready, seat, townReady } from './selectors.mjs'
import { save } from '../persistence/local.mjs'
import { center, resize } from '../map/camera.mjs'
import { ordersAtSea } from '../navy/ports.mjs'

import { titleFor } from '../setup/opening.mjs'

import { canAct, watching } from './mode.mjs'

/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
/** @type {typeof import("../ui/hud.mjs").hud} */
let hud
/** @type {typeof import("../ui/selection.mjs").card} */
let card
/** @type {typeof import("../guide/unlocks.mjs").clearLesson} */
let clearLesson
/** @type {typeof import("../guide/unlocks.mjs").refreshLesson} */
let refreshLesson
/** @type {typeof import("../spectate/playback.mjs").cameraDeck} */
let cameraDeck
export function bindRuntimeSelection(ports) {
  ;({ Guide, hud, card, clearLesson, refreshLesson, cameraDeck } = ports)
}

function sync() {
  titleFor(session.game.style)

  v.s = session.game
  P.prepare(session.game, session.player, watching())
  const vis = G.sight(session.game, session.player),
    threat = session.game.units.some(
      (u) =>
        u.p !== session.player && vis.has(u.at) && army().some((a) => session.world.dist(a.at, u.at) <= 4)
    )
  Sound.scene(
    over() ? 'return' : threat ? 'battle' : G.cityBuilt(session.game, session.player) ? 'harbor' : 'sea'
  )
  v.opts = !canAct()
    ? []
    : v.mode === 'unit'
      ? G.field(session.game, active())
      : v.mode === 'town'
        ? G.city(session.game, seat())
        : []
  if (v.mode !== 'land' || v.busy || over()) session.rejected = null
  session.signal = ordersAtSea()
  card()
  hud()
  refreshLesson()
  cameraDeck()
  Guide.render()
  resize()
}
function select(i, mode, target = null, focus = false, problem = null) {
  session.checkStep = false
  session.rejected = problem
  if (v.lesson || !$('lesson').hidden) clearLesson()
  v.aim = null
  v.target = target
  v.sel = i
  v.mode = mode
  v.fx = null
  v.cursor = null
  sync()
  center(target ?? i, focus)
  save()
}
function choose() {
  const us = ready(),
    who =
      us.find((u) => G.field(session.game, u).some((a) => a.raid || a.k === 'light' || a.k === 'perk')) ||
      us.find((u) => G.field(session.game, u).some((a) => a.k === 'hit')) ||
      us[0],
    city = townReady()[0] || G.mine(session.game, session.player)[0]
  v.mode = who ? 'unit' : 'town'
  v.sel = who?.at ?? city?.at ?? session.world.homes[session.player]
  v.target = v.aim = null
}

export { choose, select, sync }
