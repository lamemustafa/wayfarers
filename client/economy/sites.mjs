import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { amountName, btn, pic } from '../ui/components.mjs'
import { craft } from '../orders/labels.mjs'
import { dockArt } from '../navy/dock-art.mjs'

// Several payments can come from one tile, for example a Veyra port.
export function sourceRows(rows) {
  const groups = new Map()
  for (const entry of rows) {
    if (!groups.has(entry.i)) groups.set(entry.i, [])
    groups.get(entry.i).push(entry)
  }
  return [...groups.values()]
    .map((plots) => {
      const first = plots[0],
        i = first.i,
        t = G.town(session.game, first.town),
        site = session.game.works[i],
        dock = t?.port === i
      const img = dock
        ? pic(dockArt(t))
        : site
          ? pic(
              site.project != null
                ? 'invention' + (8 + site.project)
                : craft(session.world.map[i], site.level)
            )
          : ic('star', 22)
      const note = first.blocked
        ? dock && G.blockaded(session.game, t)
          ? 'Blockaded · no income'
          : 'Occupied · no income'
        : plots.map((o) => '+' + o.n + ' ' + amountName(o.n, o.stock)).join(' · ') + ' per turn'
      const names = plots.slice(1).map((o) => o.source)
      if (plots.some((o) => o.plus)) names.push('Storehouse bonus')
      const label = dock ? G.harborNames[t.charter || 0] : first.source
      return btn(
        'dock:' + i,
        img +
          '<strong>' +
          label +
          '<small class="sub">' +
          note +
          '</small>' +
          (names.length ? '<small class="siteExtra">' + names.join(' · ') + '</small>' : '') +
          '</strong>' +
          ic('center', 18),
        'row siteLink',
        'aria-label="Show ' + label + ' on map. ' + note + '"'
      )
    })
    .join('')
}
