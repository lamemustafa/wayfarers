import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'

// A waiting seat can read its own map. This never changes whose turn
// the rules engine thinks it is. In particular, never fabricate G.field().
const looking = () =>
  !!session.room &&
  session.room.seat >= 0 &&
  !session.room.sending &&
  session.game &&
  session.game.winner === null &&
  (session.game.turn !== session.player || session.room.locked)
const myInsight = (a) => !!a && a.cost.every((n, i) => n <= session.game.sides[session.player].stock[i])
function viewUnit(u) {
  return !!u && u.p === session.player
}
function inView(i = v.sel) {
  return !!session.world.C[i] && G.sight(session.game, session.player).has(i)
}
export { looking, myInsight, viewUnit, inView }
