import { G, ic } from '../runtime/core.mjs'
import { Sail } from '../online/planning.mjs'
import { session } from '../runtime/session.mjs'
import { amountName, btn, gkeys, names, pic } from '../ui/components.mjs'
import { show } from '../ui/dialogs.mjs'
import { craft } from '../orders/labels.mjs'
import { dockArt } from '../navy/dock-art.mjs'
import { material } from './budget.mjs'

function economy() {
  const h = session.game.sides[session.player],
    l = G.ledger(session.game, session.player)
  const summary = `<p class="stockRule">Stock is yours to spend now. The <b>+</b> numbers arrive at the start of your next turn.</p><table class="cargo"><thead><tr><th>Resource</th><th>Stock</th><th>Received</th><th>Next turn</th></tr></thead><tbody>${names.map((name, j) => '<tr><th>' + ic(gkeys[j], 17) + name + '</th><td>' + h.stock[j] + '</td><td>+' + (h.paid[j] || 0) + '</td><td>+' + l.total[j] + '</td></tr>').join('')}</tbody></table>`
  const rows = G.mine(session.game, session.player)
    .map((t) => {
      const plots = l.out.filter((x) => x.town === t.at)
      if (!plots.length) return ''
      return (
        '<h3>' +
        t.name +
        '</h3>' +
        plots
          .map((o) =>
            btn(
              'dock:' + o.i,
              (session.game.works[o.i] && session.world.map[o.i] !== 9
                ? pic(craft(session.world.map[o.i], session.game.works[o.i].level))
                : o.source === 'Port'
                  ? pic(dockArt(t))
                  : '') +
                '<strong>' +
                o.source +
                (o.plus ? ' · Store +1' : '') +
                '</strong>' +
                (o.blocked
                  ? '<span class="impact">' +
                    (G.town(session.game, o.town)?.port === o.i &&
                    G.blockaded(session.game, G.town(session.game, o.town))
                      ? 'Blockade'
                      : 'Occupied') +
                    ' · 0 ' +
                    names[o.stock] +
                    '</span>'
                  : '<b>+' + o.n + ' ' + amountName(o.n, o.stock) + '</b>'),
              'row'
            )
          )
          .join('')
      )
    })
    .join('')
  show(
    'stores',
    'Deliveries',
    summary +
      (Sail.actor()
        ? Sail.supplies()
        : '<p>For Logs, move to a grove. Trails lets you build a timber yard near town.</p>') +
      '<p class="caption">Food feeds new crews. Logs and Ore pay for equipment and buildings. Spend Insight on one discovery per round.</p><p class="caption">The forecast assumes sites stay open. The builder can leave. An occupying rival or a naval blockade stops delivery. Sites belong to their town.</p>' +
      rows +
      '<p>Council · 2 Insight per turn. Town or larger · +1. Academy · +2. Siege pauses the town’s contribution. Combined limit · 7.</p><p>Next settlement · ' +
      material(G.fare(session.game, session.player)) +
      '</p>' +
      btn('chart:1', 'Show existing sites', 'wide')
  )
}

export { economy }
