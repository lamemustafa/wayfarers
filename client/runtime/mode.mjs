import { session } from './session.mjs'
import { over } from './selectors.mjs'

const watching = () => session.game.mode === 'watch' || session.room?.seat === -1
const canAct = () =>
  session.game.turn === session.player &&
  !watching() &&
  !over() &&
  !session.room?.sending &&
  !session.room?.locked
const sharing = () => location.protocol === 'http:' || location.protocol === 'https:'

export { canAct, sharing, watching }
