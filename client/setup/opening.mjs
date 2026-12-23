import { planning } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { over } from '../runtime/selectors.mjs'
import { formatNames } from './preset.mjs'
import { canAct, watching } from '../runtime/mode.mjs'

// The opening uses legal orders taken from a fresh copy of this turn. No plan is a script.

const edition = 'Hearthlight 8.5 · Fair passage · Homelands · Close detail'
function titleFor(style) {
  document.title =
    planning && session.room && !over()
      ? (session.room.locked ? 'Locked' : 'Planning') + ' · Round ' + session.game.round + ' · Wayfarers'
      : (session.room && !over() && !watching()
          ? (canAct()
              ? 'Your turn'
              : session.room.sending
                ? 'Sending moves'
                : session.game.turn >= session.game.humans
                  ? 'Bots playing'
                  : 'Player ' + (session.game.turn + 1) + '’s turn') + ' · '
          : '') +
        'Wayfarers · ' +
        formatNames[style]
  document.body.dataset.edition = edition
}
function benefit(cl, style) {
  return [
    'Sails · Step onto a shoal near town. Build a port for 2 logs to earn 1 food and 1 log per turn.',
    'Masonry · Cross peaks immediately.' +
      (style === 'dominion'
        ? ' Work ore for +1 insight per town. Guards and Pikes strike after crossing a ridge.'
        : ' Build mines and quarries to equip Guards.'),
    'Sowing · Gather 2 extra food from meadows and orchards. Farms keep paying after you leave.',
    'Trails · Gather 2 extra logs in groves.' +
      (style === 'dominion'
        ? ' A working timber yard adds 1 food per town. Ride through a grove and strike.'
        : ' Riders can move three tiles through groves.'),
  ][cl]
}

export { benefit, edition, titleFor }
