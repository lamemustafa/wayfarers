import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

const dockArt = (t, type = t.charter) =>
  type ? 'harbor' + ((type - 1) * 4 + G.clan(session.game, t.p)) : 'town' + (12 + G.clan(session.game, t.p))
export { dockArt }
