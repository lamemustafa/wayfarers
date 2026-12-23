import { Glyph } from '../ui/glyphs.mjs'
import { Painter } from '../render/painter.mjs'

import Sea from '../../server/app/world.cjs'
import Game from '../../server/app/round.cjs'

const $ = (id) => document.getElementById(id),
  put = (id, html) => ($(id).innerHTML = html),
  ic = Glyph.mark
// Explain the actual research effect independently from the survey option.
const G = {
    ...Game,
    tech: Game.tech.map((t, i) =>
      i !== 12 ? t : [t[0], t[1], t[2], 'Ships see at least 6 tiles. Tidebound adds 1 more.', t[4]]
    ),
  },
  S = Sea,
  P = Painter,
  panel = $('panel'),
  land = $('land'),
  board = $('board')
// The shared-device shortcut owns a different slot, even under a common origin.
const planning = location.hash === '#host' || /^#join=[a-f0-9]{32}$/.test(location.hash)
const planEndpoint = new URL('./table', location.href).href

export { $, G, P, S, board, ic, land, panel, planEndpoint, planning, put }
