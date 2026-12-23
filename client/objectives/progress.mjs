import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { over } from '../runtime/selectors.mjs'
import { watching } from '../runtime/mode.mjs'

const knownSide = (p) =>
  p === session.player || over() || watching() || session.game.sides[session.player].met[p]
const wallReport = (p) => {
  const i = session.world.homes[p]
  return over() || watching() || G.sight(session.game, session.player).has(i)
    ? (G.town(session.game, i)?.wall ?? '?')
    : '?'
}
const publicShots = () =>
  session.game.volleys.filter(
    ([i, p, j]) =>
      watching() ||
      over() ||
      p === session.player ||
      (j === session.world.homes[session.player] &&
        knownSide(p) &&
        G.sight(session.game, session.player).has(i))
  )
const liveRival = () =>
  session.game.sides
    .map((h, p) => p)
    .filter((p) => p !== session.player && knownSide(p) && !session.game.sides[p].dead)
    .sort((a, b) => priority(b) - priority(a))[0]
function priority(p) {
  const r = G.tally(session.game, p)
  if (G.wake(session.game)) return r.held * 500 + Number(r.eligible) * 200 + G.raceValue(session.game, p)
  return r.held * 500 + Number(r.eligible) * 200 + r.total
}
function holdTitle(r) {
  if (r.held === 2) return 'Crowned · 2/2'
  if (r.held === 1) return r.eligible ? 'Held once · 1/2' : 'At risk · 1/2'
  return r.eligible
    ? 'Eligible · 0/2'
    : r.total >= session.world.goal
      ? 'Need a stone or capital'
      : 'Need ' + (session.world.goal - r.total) + ' renown'
}
function progress(r) {
  return (
    '<span class="pips" aria-label="' +
    holdTitle(r) +
    '">' +
    [1, 2]
      .map(
        (i) =>
          '<i class="' + (r.held >= i ? 'banked' : r.eligible && r.held === i - 1 ? 'due' : '') + '"></i>'
      )
      .join('') +
    '</span>'
  )
}

export { holdTitle, knownSide, liveRival, progress, publicShots, wallReport }
