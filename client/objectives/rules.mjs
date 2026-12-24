import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

function objective() {
  if (G.wake(session.game))
    return (
      'Hold three lights and a City with a Citadel or Academy at two consecutive round ends. At round ' +
      session.game.limit +
      ', holds resolve first, then highest points wins.'
    )
  if (session.game.style === 'season')
    return 'Lead on renown after round ' + session.game.limit + '. A tied lead is a draw.'
  if (session.game.style === 'dominion')
    return 'Keep your capital. Take the others. Break the last wall point with a Rider, Guard, Runner or Pike. Ships and Bows can weaken walls but cannot take the city.'
  return (
    'Reach ' +
    session.world.goal +
    ' renown and hold a Sunstone or rival capital at two consecutive round ends. The highest qualifying score wins. A tie continues. At round ' +
    session.game.limit +
    ', resolve holds first, then renown.'
  )
}
export { objective }
