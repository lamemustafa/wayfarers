import { roomFlags, previous } from '../persistence/keys.mjs'
import { Glyph } from '../ui/glyphs.mjs'
import { Painter } from '../render/painter.mjs'

import Sea from '../../server/app/world.cjs'
import Game from '../../server/app/round.cjs'

const $ = (id) => document.getElementById(id),
  put = (id, html) => ($(id).innerHTML = html),
  // Rebuilding a button between press and release makes the browser drop its click.
  relabel = (id, html) => {
    if ($(id).innerHTML !== html) put(id, html)
  },
  ic = Glyph.mark
// Explain the actual research effect independently from the survey option.
// Keep display copy out of the shared rules and saved records.
const buildingEffects = [
  'Earn 2 Food each turn.',
  'Earn 1 Insight each turn. Extra towns add 1 less to research costs.',
  'Add 2 beds. Your crew on this tile gets 2 extra defence.',
  'Add 2 beds. Each turn your crews within 2 tiles heal up to 2 HP.',
]
const G = {
    ...Game,
    projects: Game.projects.map((entry, i) => [
      ...entry.slice(0, 4),
      buildingEffects[i] ?? entry[4],
      ...entry.slice(5),
    ]),
  },
  S = Sea,
  P = Painter,
  panel = $('panel'),
  land = $('land'),
  board = $('board')
// The shared-device shortcut owns a different slot, even under a common origin.
const planning = location.hash === '#host' || /^#join=[a-f0-9]{32}$/.test(location.hash)
// A room created on the original site remains authoritative there.
const planEndpoint = roomFlags(location).archive
  ? new URL('table', previous.find((site) => site.id === 'first').url).href
  : new URL('./table', location.href).href

export { $, G, P, S, board, ic, land, panel, planEndpoint, planning, put, relabel }
