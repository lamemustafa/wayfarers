import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

function portYield() {
  return G.clan(session.game, session.player) === 0 ? '+1 Food and +1 Log per turn' : '+1 Log per turn'
}
export { portYield }
