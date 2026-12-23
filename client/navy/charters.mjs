import { $, G, S, panel } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn, names, pic } from '../ui/components.mjs'
import { active } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { options, orderKey } from '../orders/available.mjs'
import { dockArt } from './dock-art.mjs'
import { bearingName } from '../map/scout.mjs'
import { canAct } from '../runtime/mode.mjs'

function cargo(t) {
  const simulated = {
    ...session.game,
    towns: session.game.towns.map((o) => (o === t ? { ...o, charter: 1 } : o)),
  }
  const bonus = G.ledger(simulated, t.p).out.filter((o) => o.town === t.at && o.plus)
  return bonus.map((o) => '+' + o.plus + ' ' + names[o.stock]).join(' · ')
}
function charters() {
  const u = active(),
    t = u && G.port(session.game, u.at)
  if (!t || t.p !== session.player || !options().some((a) => a.k === 'charter')) return
  const pass = options().find((a) => a.k === 'charter' && a.v === 2)
  show(
    'charter',
    'Upgrade this port',
    '<p class="harborLead">' +
      t.name +
      ' · Choose once. Both add a crew slot and use this crew’s action. No resources needed.</p><div class="portPair">' +
      [1, 2]
        .map((n) =>
          btn(
            'portPick:' + n,
            pic(dockArt(t, n)) +
              '<b>' +
              G.harborNames[n] +
              '</b><small>' +
              (n === 1
                ? cargo(t) || 'No bonus yet'
                : pass
                  ? pass.landings.length + ' landing ' + (pass.landings.length === 1 ? 'site' : 'sites')
                  : 'No landing now') +
              '</small>',
            'portFace',
            'aria-controls="portInfo" aria-pressed="false"'
          )
        )
        .join('') +
      '</div><div id="portInfo" aria-live="polite"></div>' +
      btn('close', 'Decide later', 'wide')
  )
  selectPort(cargo(t) || !pass ? 1 : 2)
}
function selectPort(k) {
  if (panel.dataset.kind !== 'charter' || !panel.open || ![1, 2].includes(k)) return
  const u = active(),
    t = u && G.port(session.game, u.at)
  if (!t || t.p !== session.player) return
  for (const b of panel.querySelectorAll('.portFace'))
    b.setAttribute('aria-pressed', String(b.dataset.op === 'portPick:' + k))
  const a = options().find((o) => o.k === 'charter' && o.v === k)
  const bonus = cargo(t)
  const detail =
    k === 1
      ? '<b>' +
        (bonus ? bonus + ' each round at current production' : 'No extra deliveries yet') +
        '</b><p>Gain one extra per resource type from working sites. Two farms still give only one extra Food. Blockades stop the bonus.</p>'
      : '<b>Land and gather in one turn</b><p>Once a round, send a Cutter two tiles via water to an free resource tile. An enemy next to the landing blocks it.</p>' +
        (a
          ? '<p>' +
            a.landings
              .map((i) => S.biomes[session.world.map[i]] + ' · ' + bearingName(u.at, i))
              .join('<br>') +
            '</p>'
          : '<p class="reason">Unavailable. You need a Cutter here with a valid two-step landing.</p>')
  $('portInfo').innerHTML =
    detail +
    (a && canAct() ? btn(orderKey(a), 'Build ' + G.harborNames[k] + ' · +1 crew slot', 'wide main') : '')
}

export { charters, selectPort }
