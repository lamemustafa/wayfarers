import { Fieldbook } from '../people/fieldbook.mjs'
import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'

function stationName(t) {
  const cl = G.clan(session.game, t.p)
  return '<blockquote class="hand">' + Fieldbook.towns[cl][t.lvl] + '</blockquote>'
}
function comboNote(j) {
  const [next, text] = Fieldbook.pair[j]
  if (session.game.style !== 'dominion' || (!next && next !== 0)) return ''
  const oath = G.oath(session.game, session.player),
    closed = next >= 16 && next < 24 && oath != null && oath !== 16 + (next % 4)
  if (closed) return ''
  const link = G.tech[next][0]
  return (
    '<details class="playTip combo"><summary>Pair with ' +
    link +
    '</summary><p>' +
    text +
    '</p>' +
    btn(
      'node:' + next,
      (G.has(session.game, session.player, next) ? 'Known · ' : 'View ') + link + ' ' + ic('next', 16),
      'key'
    ) +
    '</details>'
  )
}

export { comboNote, stationName }
