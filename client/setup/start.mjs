import { Scouting } from './scouting.mjs'
import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { folk } from '../ui/components.mjs'
import { add } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { home } from '../map/camera.mjs'
import { close } from '../ui/dialogs.mjs'
import { sync } from '../runtime/selection.mjs'
import { reply } from '../runtime/turns.mjs'
import { veil } from './pass-play.mjs'
import { stage, stopStage } from '../spectate/playback.mjs'
import { createRoom } from '../transport.mjs'

function restart(c) {
  const { seed, size, land, count, cl, first, options } = c
  return start(seed, size, land, count, cl, first, options)
}
function start(seed = 809, size = 1, land = 0, count = 2, cl = 0, first = 0, options = {}) {
  if (options.mode && location.hash.startsWith('#map=')) {
    try {
      window.history.replaceState(null, '', '#local')
    } catch {}
  }
  if (options.mode === 'room') return createRoom()
  if (options.mode) session.hasGame = true
  session.checkStep = false
  stopStage()
  session.castMessage = ''
  session.previewMoves = false
  session.room = null
  document.body.classList.remove('covered', 'broadcast')
  close()
  session.history = []
  session.notes = []
  session.parked = []
  session.routes = {}
  session.pins = {}
  v.busy = false
  v.arrival = v.aim = v.target = v.motion = v.fx = null
  session.game = Scouting.configure(G.start(seed, size, land, count, cl, first, options))
  session.world = G.W(session.game)
  session.player = session.game.mode === 'solo' ? 0 : session.game.turn
  v.sel = session.world.spawns[session.player]
  v.mode = 'unit'
  add(folk(session.player)[0] + ' · Map ' + seed)
  sync()
  home()
  save()
  if (session.game.mode === 'pass') veil()
  else if (session.game.mode === 'watch') stage()
  else if (session.game.turn) reply()
}

export { restart, start }
