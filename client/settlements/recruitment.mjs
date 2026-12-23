import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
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
function trainingStatus(t) {
  if (session.room && !canAct()) return 'Train on your turn'
  const actions = G.city(session.game, t),
    h = session.game.sides[session.player],
    slot = actions[0]
  if (G.siege(session.game, t)) return 'Under siege'
  if (slot)
    return (
      (slot.extra
        ? 'Train a replacement'
        : G.vacancies(h) > 1 &&
            t.lvl >= 2 &&
            G.cap(session.game, session.player) - G.regular(session.game, session.player) >= 2
          ? '2nd hire possible'
          : 'Train a crew') +
      (slot.relief
        ? ' · extra Food'
        : actions.some((a) => G.afford(session.game, a))
          ? ''
          : ' · need supplies')
    )
  if (t.used && (!t.second || !G.vacancies(h))) return 'Used this round'
  if (G.regular(session.game, session.player) >= G.cap(session.game, session.player)) return 'Beds full'
  return !h.draft && !G.vacancies(h) ? 'Waiting for recruits' : 'No open ground'
}

export { replacementNote, trainingStatus }
