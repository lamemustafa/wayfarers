import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { folk } from '../ui/components.mjs'
import { add } from '../ui/notifications.mjs'

function castLog(p, a, text, prior) {
  let note = ''
  if (G.wake(session.game)) {
    const lamp = G.lamp(session.game, a.j) || G.lamp(session.game, a.i)
    for (let i = 0; i < session.game.count; i++) {
      const n = G.working(session.game, i).length
      if (prior[i] === n) continue
      const change =
        (lamp ? lamp.name + (n < prior[i] ? ' cut' : ' lit') + ' · ' : '') +
        folk(i)[0] +
        ' ' +
        prior[i] +
        ' → ' +
        n +
        ' lights'
      add(folk(p)[0] + ' · ' + change)
      note = change
    }
  }
  if (!note && ['port', 'light', 'hit', 'train', 'settle', 'perk', 'evolve', 'study', 'fly'].includes(a.k)) {
    const info = folk(p)[0] + ' · ' + text
    add(info)
    if (['hit', 'port', 'light', 'settle', 'perk', 'fly'].includes(a.k)) note = info
  }
  if (note) session.castMessage = note
}

export { castLog }
