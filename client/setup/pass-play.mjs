import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, folk, pic } from '../ui/components.mjs'
import { over } from '../runtime/selectors.mjs'
import { save } from '../persistence/local.mjs'
import { center, home } from '../map/camera.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { choose, sync } from '../runtime/selection.mjs'

import { incomeToast } from '../economy/income.mjs'
import { stage, stopStage } from '../spectate/playback.mjs'

import Captain from '../../server/app/captain.cjs'

/** @type {typeof import("../runtime/turns.mjs").finish} */
let finish
export function bindSetupPassPlay(ports) {
  ;({ finish } = ports)
}

function veil() {
  stopStage()
  v.busy = false
  v.aim = v.target = v.fx = v.motion = null
  session.notes = []
  session.history = []
  document.body.classList.add('covered')
  while (session.game.turn >= session.game.humans && !over()) {
    if (session.game.sides.slice(0, session.game.humans).every((h) => h.dead)) {
      session.game.mode = 'watch'
      session.player = session.game.turn
      document.body.classList.remove('covered')
      close()
      sync()
      save()
      stage()
      return
    }
    for (const a of Captain.plan(session.game)) {
      if (!G.execute(session.game, a)) throw Error('Invalid bot order ' + a.k)
      if (over()) break
    }
    G.end(session.game)
  }
  if (over()) {
    document.body.classList.remove('covered')
    finish()
    return
  }
  session.player = session.game.turn
  document.body.classList.add('covered')
  v.sel = session.world.spawns[session.player]
  v.mode = 'unit'
  choose()
  home()
  sync()
  save()
  show(
    'veil',
    'Pass the device',
    `<div class="handoff">${pic('fleet' + G.clan(session.game, session.player) * 4)}<h2>${folk(session.player)[0]}</h2><p>Player ${session.player + 1} · Round ${session.game.round}</p></div>` +
      btn('reveal', 'Begin turn', 'wide main')
  )
}
function reveal() {
  close()
  document.body.classList.remove('covered')
  choose()
  sync()
  center(v.sel, true)
  save()
  incomeToast()
}

export { reveal, veil }
