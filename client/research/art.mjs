import { Kin } from '../people/customs.mjs'
import { craft } from '../orders/labels.mjs'
import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { roleArt } from '../setup/preset.mjs'

// One semantic illustration per discovery. Both the route inspector and goal
// finder use this map so a sea discovery stays a ship, not just a branch tint.
function researchArt() {
  const cl = G.clan(session.game, session.player)
  const art = [
    roleArt(session.player, 3),
    'trade8',
    'trades4',
    'woods0',
    'craft9',
    'woods6',
    'craft0',
    roleArt(session.player, 2),
    'town' + (12 + cl),
    'trade9',
    craft(0, 2),
    roleArt(session.player, 0),
    'guild3',
    roleArt(session.player, 1),
    'craft12',
    roleArt(session.player, 2, true),
    'fleet3',
    'fleet5',
    'town6',
    'fleet14',
    'guild3',
    'guild5',
    'summits2',
    'guild14',
    roleArt(session.player, 9),
    roleArt(session.player, 5),
    'invention8',
    roleArt(session.player, 7),
    'trades15',
    roleArt(session.player, 6),
    'invention9',
    roleArt(session.player, 8),
    'harbor' + (4 + cl),
    'invention10',
    'invention11',
    'woods7',
    'invention' + cl,
    'battalion' + (4 * cl + 1),
    'invention' + (12 + cl),
    roleArt(session.player, 2, true),
  ]
  art[Kin.study(session.game, cl)] = 'guilds' + (4 + cl)
  return art
}

export { researchArt }
