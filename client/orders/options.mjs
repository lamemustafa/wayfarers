import { G, ic, planning } from '../runtime/core.mjs'
import { FirstPlay } from '../guide/first-round.mjs'
import { session } from '../runtime/session.mjs'
import { btn, price } from '../ui/components.mjs'
import { label, siteGain } from './labels.mjs'
import { short } from '../economy/shortage.mjs'
import { orderKey } from './available.mjs'

function chooseOrder(a) {
  if (a.k === 'signal') {
    const can = G.afford(session.game, a),
      hint = can ? '2 Logs · Uses action' : 'Need ' + short(a)
    return btn(
      'wind:' + a.i,
      '<span>' + ic('kite', 16) + 'Scout by kite</span><small>' + hint + '</small>',
      can ? 'kiteButton' : 'kiteButton short',
      'aria-haspopup="dialog" aria-label="Preview scouting by kite. ' +
        hint +
        '. Reveal fog and guide a march."'
    )
  }
  if (a.k === 'perk') {
    const town = G.town(session.game, a.i)
    const extra =
      G.income(
        { ...session.game, towns: session.game.towns.map((t) => (t === town ? { ...t, perk: 2 } : t)) },
        session.player
      )[3] - G.income(session.game, session.player)[3]
    const effect = a.v === 1 ? 'Wall ' + town.wall + ' → ' + (town.wall + 5) : '+' + extra + ' Insight/turn'
    const cap = G.cap(session.game, session.player),
      next = G.cap(
        { ...session.game, towns: session.game.towns.map((t) => (t === town ? { ...town, perk: a.v } : t)) },
        session.player
      )
    const beds = next - cap
    return btn(
      orderKey(a),
      label(a) +
        '<span class="gain">' +
        effect +
        '</span>' +
        (beds ? '<span class="gain">+' + beds + (beds === 1 ? ' bed' : ' beds') + '</span>' : ''),
      'townFork'
    )
  }
  if (a.k === 'light')
    return price(
      orderKey(a),
      label(a) +
        '<span class="gain">' +
        (a.v === 1 ? (a.bonus ? '+2 growth' : '+1 food') : 'Fly here') +
        '</span>',
      a,
      a.v === 1 ? 'gold' : 'main'
    )
  if (a.k === 'evolve') return btn('guild:' + (a.v % 10), 'Evolve', 'gold')
  if (a.k === 'port')
    return price(
      orderKey(a),
      'Build port<span class="gain">' +
        (G.clan(session.game, session.player) === 0 ? '+1 Food +1 Log' : ' +1 Log') +
        ' / turn</span>',
      a
    )
  let txt = label(a, a.k === 'gather')
  if (a.k === 'gather') txt += ' now'
  if (a.k === 'salvage') txt += '<span class="gain">+3 Insight</span><span class="gain">+2 Ore</span>'
  if (a.k === 'repair') txt += '<span class="gain">+' + a.restore + ' wall</span>'
  if (a.insight) txt += '<span class="gain">+1 Insight</span>'
  if (['build', 'upgrade'].includes(a.k)) txt += ' <span class="gain">' + siteGain(a) + '</span>'
  const gain = G.gains(session.game, a),
    crowns = (gain?.renown || 0) + Number(a.k === 'port' || a.k === 'settle')
  if (G.wake(session.game) && gain && a.k === 'gather' && !G.crowned(session.game, session.player))
    txt += '<span class="gain">+' + gain.amount + ' growth</span>'
  else if (session.game.style === 'dominion' && !['build', 'upgrade'].includes(a.k)) {
    if (a.k === 'settle')
      txt +=
        '<span class="gain">' +
        (G.has(session.game, session.player, 18) ? 'Town' : 'Hamlet') +
        '</span>' +
        (planning && session.room
          ? '<span class="gain settlePayoff">' + FirstPlay.settled(a) + '</span>'
          : '')
    else if (gain?.amount) txt += '<span class="gain">+' + gain.amount + ' growth</span>'
  } else if (crowns && !['build', 'upgrade'].includes(a.k))
    txt += '<span class="gain">' + ic('crown', 14) + ' +' + crowns + ' renown</span>'
  return price(orderKey(a), txt, a, a.k === 'gather' ? 'harvestNow' : 'gold')
}

export { chooseOrder }
