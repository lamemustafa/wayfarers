import { Sound } from '../audio/effects.mjs'
import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { names } from '../ui/components.mjs'
import { toast } from '../ui/notifications.mjs'
import { material } from './budget.mjs'

function humanIncome() {
  const gains = material(session.game.sides[session.player].paid)
  return gains ? 'Turn income · ' + gains : ''
}
function incomeToast() {
  const h = session.game.sides[session.player]
  if (session.game.round > 1) {
    v.arrival = performance.now()
    const losses = session.game.volleys
      .filter((a) => a[2] === session.world.homes[session.player])
      .reduce((n, a) => n + a[3], 0)
    if (losses) {
      toast('Sunstone fire · −' + losses + ' capital wall', 2300)
      Sound.play('siege')
      return
    }
    const hits = session.game.volleys.filter((a) => a[1] === session.player).reduce((n, a) => n + a[3], 0)
    if (hits) {
      toast('Sunstone fire · −' + hits + ' rival wall', 2200)
      Sound.play('siege')
      return
    }
    const blocked = session.game.volleys.find((a) => a[1] === session.player && a[3] === 0)
    if (blocked) {
      toast('Move within 3 tiles of ' + G.town(session.game, blocked[2]).name + ' to finish the siege', 3200)
      return
    }
  }
  if (session.signal?.alarm) {
    toast(session.signal.desc + ' · tap Posts', 2800)
    return
  }
  if (G.vacancies(h)) {
    toast(G.vacancies(h) + ' replacements available · open Towns', 2600)
    return
  }
  if (session.signal?.kind === 'sword') {
    toast(session.signal.desc + ' · tap ' + session.signal.name + ' to find it', 2300)
    return
  }
  if (session.game.round > 1 && h.paid.some(Boolean))
    toast(
      'Received ' +
        h.paid
          .map((n, i) => (n ? '+' + n + ' ' + names[i] : null))
          .filter(Boolean)
          .join(' · '),
      2300
    )
}

export { humanIncome, incomeToast }
