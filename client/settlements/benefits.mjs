import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

// The same helpers drive the map, lists, recruitment, battle and victory panels.
function growthLine(t, full = false) {
  const target = G.milestone(t)
  if (!target) return 'Beacon · reach ' + G.range(t)
  return t.grow + '/' + target + ' to ' + G.tiers[t.lvl + 1] + (full && !t.lvl ? ' · City at 7' : '')
}
function growthNote(a) {
  const g = G.gains(session.game, a)
  return !g || g.amount === 0
    ? ''
    : ' · ' +
        g.name +
        ' +' +
        g.amount +
        ' growth' +
        (session.game.style === 'dominion' && g.level > g.was
          ? ' · ' + ['', 'Tower & roads', 'City training', 'Beacon tower'][g.level]
          : '') +
        (session.game.style !== 'dominion' && g.renown ? ' · +' + g.renown + ' renown' : '')
}
const watchHelp =
  'A full wall blocks up to 1 damage on its first hit, or 2 at a Beacon. Repair to full to reset. Throwers and paired melee attackers bypass it. Sunstone strikes ignore it. Every hit still deals at least 1.'
const roadHelp =
  'Start along your own Town road for one extra land step. Two steps keep your action. Longer road moves spend it. A crew or an enemy zone can block the route.'
const giftBrief = [
  'Embark from shore with Nets',
  'Soldiers start with +1 XP',
  'Land soldiers cost 1 less food',
  'Land soldiers get +1 move on their first turn',
]
const townEffect = (t) => {
  if (session.game.style !== 'dominion') return ''
  const c = G.clan(session.game, t.p),
    name = G.legacies[c][0],
    gift = G.cityGift(session.game, t)
  if (!t.lvl) return 'Roads and tower at 3'
  const gear = G.watchPower(session.game, t)
  return (
    (gear ? 'Tower blocks ' + gear : 'Tower offline') +
    (gift ? ' · ' + name : t.lvl > 1 ? ' · Needs ' + G.legacies[c][1].toLowerCase() : ' · City at 7')
  )
}
function townPowers(t, n = t.grow, preview = false) {
  if (session.game.style !== 'dominion') return ''
  const tier = G.tierAt(n),
    cl = G.clan(session.game, t.p),
    [title, resource, action] = G.legacies[cl]
  const paved = G.links(session.game, t).some((edge) => !edge[3])
  const tower = tier === 3 ? 2 : 1
  const full = t.wall === G.maxwall(t),
    watch = tier
      ? preview || full
        ? 'Full wall blocks up to ' + tower + ' on the first hit.'
        : 'Repair the wall to full to rearm the tower.'
      : 'At 3 growth, roads open and a full wall blocks 1 damage.'
  const road = paved ? 'Roads give +1 step. Move 2 and act.' : 'Connect a land site to open a road.'
  const live = !!G.cityGift(session.game, { ...t, lvl: tier })
  const tag =
    tier < 2 ? 'At 7 growth' : live ? (preview ? 'Site ready' : 'Active') : 'Needs ' + resource.toLowerCase()
  const need = tier < 2 ? 'Requires a working ' + resource.toLowerCase() + '. ' : ''
  return `<div class="townEffects"><div>${ic('guard', 21)}<span>${watch}${tier ? ' ' + road : ''}</span></div>
  <div>${ic(['anchor', 'peak', 'food', 'wood'][cl], 21)}<span><b>${title} · ${tag}</b><br>${need}${action}</span></div></div>`
}
function guardText() {
  return G.has(session.game, session.player, 9)
    ? 'Hit walls for 6 if you stay still or have help. Hit troops in the open for 1 more.'
    : 'Hit walls for 3. Learn Forging to deal 3 more if you stay still or have help.'
}

export { giftBrief, growthLine, growthNote, guardText, roadHelp, townEffect, townPowers, watchHelp }
