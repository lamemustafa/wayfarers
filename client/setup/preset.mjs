import { G, P } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

const formatNames = {
  crown: 'Sunstone Crown',
  season: 'Turn limit',
  dominion: 'Domination',
  wake: 'Starwake',
}
// Keep the local match role explicit: room creation is a setup choice too, not
// an accidental fall-through to solo when a host revisits the course screen.
const types = { solo: 'Vs bots', pass: 'Pass & play', watch: 'Watch bots', room: 'Play online' }
const roleArt = (p, k, up = false) =>
  P.livery(session.game, p, k, up) ||
  (k === 9
    ? 'invention' + G.clan(session.game, p)
    : k >= 5
      ? 'battalion' + (4 * G.clan(session.game, p) + k - 5)
      : k === 4
        ? (up ? 'summits' : 'craft') + ((up ? 4 : 0) + G.clan(session.game, p))
        : (up ? 'guild' : 'fleet') + (4 * G.clan(session.game, p) + k))

export { parsePreset, preset } from './coast-code.mjs'
export { formatNames, roleArt, types }
