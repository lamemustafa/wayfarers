import { Fieldbook } from '../people/fieldbook.mjs'
import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

function battleLedger(a) {
  const rows = Fieldbook.combat(session.game, a)
  const total = rows.reduce((n, [key, j]) => n + j, 0)
  const notes = [
    a.haul ? 'Privateer · 2 Logs and 1 Ore' : '',
    a.saved ? 'Shieldhand survives on 1 HP' : '',
    G.skill(session.game, G.unit(session.game, a.j)) === 29 &&
    G.kind(session.game, G.unit(session.game, a.i)) === 2 &&
    G.has(session.game, session.game.turn, 15)
      ? 'Armoured hull stops Fire arrows'
      : '',
    a.tower ? 'Tower blocked ' + a.tower : a.bypass ? 'Tower bypassed' : '',
    a.heal ? 'Recover ' + a.heal + ' HP after the kill' : '',
    a.prize ? 'Prize · 3 Logs and 2 Insight' : '',
  ].filter(Boolean)
  return (
    '<div class="account">' +
    rows
      .map(
        ([key, n], ix) =>
          '<div><span>' +
          key +
          '</span><b>' +
          (ix && n > 0 ? '+' : '') +
          String(n).replace('-', '−') +
          '</b></div>'
      )
      .join('') +
    '<div><strong>Damage</strong><b>' +
    total +
    '</b></div></div>' +
    (notes.length ? '<p>' + notes.join(' · ') + '</p>' : '')
  )
}

export { battleLedger }
