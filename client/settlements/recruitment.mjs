import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { recruitment } from './availability.mjs'
import { canAct } from '../runtime/mode.mjs'

function replacementNote() {
  const h = session.game.sides[session.player],
    n = G.vacancies(h)
  if (session.game.style !== 'dominion' || !n) return ''
  return (
    '<div class="reinforce"><b>' +
    n +
    (n === 1 ? ' replacement' : ' replacements') +
    '</b><br>' +
    [
      h.older ? h.older + (h.older === 1 ? ' expires' : ' expire') + ' this turn' : '',
      h.fresh ? h.fresh + ' through round ' + (session.game.round + 1) : '',
    ]
      .filter(Boolean)
      .join(' · ') +
    '<br>' +
    (G.regular(session.game, session.player)
      ? 'Use recruits first, then pay 2 extra Food per unit.'
      : 'First crew at normal price. A Steward is free.') +
    ' Cities and Beacons can train twice.' +
    (h.slip && n > 1 ? ' One City port can launch twice this turn.' : '') +
    '</div>'
  )
}
function trainingChoice(t, orders = G.city(session.game, t)) {
  const g = session.game,
    p = session.player,
    h = g.sides[p],
    war = g.style === 'dominion'
  const n = G.regular(g, p)
  return recruitment(orders, (o) => G.afford(g, o), {
    siege: war && G.siege(g, t),
    used: t.used && !(war && t.lvl >= 2 && t.second && G.vacancies(h)),
    full: n >= G.cap(g, p),
    waiting: war && !h.draft && !G.vacancies(h) && n > 0,
  })
}
function trainingStatus(t) {
  if (session.room && !canAct()) return 'Train on your turn'
  const state = trainingChoice(t)
  return state.reason || state.label
}
export { replacementNote, trainingStatus, trainingChoice }
