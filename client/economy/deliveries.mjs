import { G, ic } from '../runtime/core.mjs'
import { Sail } from '../online/planning.mjs'
import { session } from '../runtime/session.mjs'
import { btn, gkeys, names, costText } from '../ui/components.mjs'
import { show } from '../ui/dialogs.mjs'
import { sourceRows } from './sites.mjs'

function economy() {
  const g = session.game,
    p = session.player,
    h = g.sides[p],
    l = G.ledger(g, p)
  const table = `<table class="cargo"><thead><tr><th>Resource</th><th>Now</th><th>Income</th><th>Next turn</th></tr></thead><tbody>${names.map((name, i) => '<tr><th>' + ic(gkeys[i], 17) + name + '</th><td>' + h.stock[i] + '</td><td class="incoming">+' + l.total[i] + '</td><td>' + (h.stock[i] + l.total[i]) + '</td></tr>').join('')}</tbody></table>`
  const rows = G.mine(g, p)
    .map((t) => {
      const plots = l.out.filter((x) => x.town === t.at)
      return plots.length ? '<h3>' + t.name + '</h3>' + sourceRows(plots) : ''
    })
    .join('')
  const received = h.paid.some(Boolean) ? '<p>Last delivery · ' + costText({ cost: h.paid }) + '</p>' : ''
  const council = l.total[3] - l.out.reduce((n, o) => n + (o.stock === 3 ? o.n : 0), 0)
  const sources = rows
    ? rows + btn('chart:1', 'See supplies on the map', 'wide')
    : '<p class="emptySites">No working sites yet. Move a crew onto a resource near town. Take it once or build there to earn supplies every turn.</p>'
  const help = names
    .map(
      (name, i) =>
        '<div><b>' +
        name +
        '</b><span>' +
        [
          'Gather grain, fruit or fish. Train crews with Food.',
          'Gather from a grove. Build a timber yard with Trails.',
          'Gather at hills or peaks. Ore pays for armour and upgrades.',
          'Spend on one discovery per round. Search a barrow for more.',
        ][i] +
        '</span></div>'
    )
    .join('')
  show(
    'stores',
    'Supplies & income',
    table +
      '<p class="caption">Income arrives at the start of your turn. The last column assumes no spending or raids.</p>' +
      (Sail.actor() ? Sail.supplies() : '') +
      '<p class="councilLine">' +
      ic('idea', 19) +
      ' Council & towns <b>+' +
      council +
      ' Insight per turn</b></p>' +
      sources +
      '<details class="moreRules"><summary>Where do resources come from?</summary><div class="sourceHelp">' +
      help +
      '</div><p>Leave a site after building. An enemy on it or a port blockade stops deliveries. The council gives 2 Insight. Each Town or larger adds 1 and each Academy adds 2, up to 7 together. Besieged towns stop contributing.</p>' +
      received +
      '</details>' +
      '<p class="caption">Next settlement · ' +
      (costText({ cost: G.fare(g, p) }) || 'Free') +
      ' before crew discounts.</p>'
  )
}
export { economy }
