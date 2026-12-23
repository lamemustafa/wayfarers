import { Optics } from './optics.mjs'
import { G } from './brush.mjs'
import { paintState } from './state.mjs'

function coldPlates(k, a, b, z) {
  art('frost-' + k, a, b, z)
}
function art(k, a, b, z = 1) {
  const d = 170.21 * z,
    crew = /^(roots|journeys|guilds|honours)\d+$/.test(k)
  const lifted = /^(?:city|town)(?:Elite|Dress)(?:4|12)$/.test(k)
  const span = crew ? (d * 400) / 352 : d
  Optics.use(
    k,
    paintState.context,
    a - span * 0.5,
    b - d * (0.68125 + (crew ? 40 / 352 : lifted ? 10 / 352 : 0)),
    span
  )
}
const color = (s, p, j = 0) => (p < 0 ? '#8c5a27' : G.peoples[G.clan(s, p)][3 + j])

export { art, coldPlates, color }
