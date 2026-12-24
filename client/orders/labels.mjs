import { Pearward } from '../settlements/visit.mjs'
import { Kin } from '../people/customs.mjs'
import { G, P } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { amountName, costText, names, teamPic } from '../ui/components.mjs'
import { growthNote } from '../settlements/benefits.mjs'
import { portYield } from '../navy/yield.mjs'
import { dockArt } from '../navy/dock-art.mjs'
import { roleArt } from '../setup/preset.mjs'
import { evolutionText } from '../units/descriptions.mjs'

const craft = (k, l) => P.harvestArt(G.clan(session.game, session.player), k, l)
const regionalMount = ['Reed pony', 'Mountain ibex', 'Orchard mule', 'Forest stag']
function label(a, full = false) {
  if (a.k === 'watch') return 'Town watch'
  if (a.k === 'signal') return 'Survey kite'
  if (a.k === 'fly') return (a.raid ? 'Skybreak · ' : 'Fly to ') + a.name
  if (a.k === 'light') return (a.v === 1 ? 'Hearth' : 'Skylift') + (full ? ' at ' + a.name : '')
  if (a.k === 'project') return G.projects[a.v][0]
  if (a.k === 'evolve') return 'Evolve'
  if (a.k === 'charter') return G.harborNames[a.v]

  if (a.k === 'gather') return 'Take +' + a.amount + (full ? ' ' + names[a.stock] : '')
  if (a.k === 'build' || a.k === 'upgrade')
    return !full && a.tile === 1 && a.v === 1 ? 'Yard' : G.industries[a.tile][a.v - 1]
  if (a.k === 'perk') return a.v === 1 ? 'Citadel' : 'Academy'
  if (a.k === 'promote') return a.v === 1 ? 'Hit harder' : 'Take less damage'
  return { settle: 'Settle', repair: 'Repair', salvage: 'Salvage', port: 'Build port' }[a.k]
}
function iconFor(a, u) {
  if (a.k === 'light' || a.k === 'fly')
    return 'lights' + ((a.k === 'light' ? a.v * 4 : 12) + G.clan(session.game, session.player))
  if (a.k === 'project') return 'invention' + (8 + a.v)
  if (a.k === 'evolve') return roleArt(session.player, a.v % 10, true)
  if (a.k === 'charter') return dockArt(G.port(session.game, a.i), a.v)
  if (a.k === 'build' || a.k === 'upgrade') return craft(a.tile, a.v)
  if (a.k === 'port') return 'town' + (12 + G.clan(session.game, session.player))
  if (a.k === 'settle' || a.k === 'repair' || a.k === 'perk')
    return 'town' + ((a.k === 'perk' ? 8 : 0) + G.clan(session.game, session.player))
  if (a.k === 'salvage') return 'trades15'

  if (a.k === 'gather')
    return a.level
      ? craft(a.tile, a.level)
      : ['trades4', 'trades11', 'trades7', 'trades5', null, 'craft9', null, 'trades7'][a.tile]
  return teamPic(u)
}
function siteGain(a, state = session.game) {
  const gains = Kin.output(state, a)
  return (
    gains
      .map((n, i) => (n ? (n > 0 ? '+' : '') + n + ' ' + amountName(n, i) : ''))
      .filter(Boolean)
      .join(' ') + '/turn'
  )
}
function explain(a) {
  if (a.k === 'signal') return 'Scout the fog or guide a march · 2 logs'
  if (a.k === 'light')
    return a.v === 2
      ? 'Reinforce here by air once a round'
      : '+1 food per turn · rest heals 3' + (a.bonus ? ' · +2 home growth' : '')
  if (a.k === 'fly')
    return a.raid ? 'Once per game · silence their light' : 'Arrive spent · one landing per round'
  if (a.k === 'project') {
    const gain = growthNote(a)
    const effect = G.projects[a.v][4]
    return gain ? effect.replace(/\.$/, '') + gain : effect
  }
  if (a.k === 'settle' && session.game.style === 'dominion')
    return (
      (G.has(session.game, session.player, 18) ? 'Town · +2 beds' : 'Hamlet · +1 bed') +
      ' · research costs up to 2 more insight'
    )
  if (a.k === 'evolve') return G.ascents[a.v][0] + ' · ' + evolutionText(a.v)
  if (a.k === 'charter')
    return a.v === 1 ? 'One extra per kind of local output.' : 'Sail two steps and gather on landing.'
  if (a.k === 'gather')
    return (
      'Take now. Gather again in 4 turns if still unbuilt.' +
      growthNote(a) +
      (a.insight ? ' · +1 Insight' : '')
    )
  if (['build', 'upgrade'].includes(a.k))
    return (
      (costText(a) ? 'Pay ' + costText(a) + ' now. ' : 'Free to build. ') +
      siteGain(a) +
      ' from next turn.' +
      (a.enlist ? ' · +1 recruit' : '') +
      growthNote(a)
    )
  return {
    settle:
      session.game.style === 'dominion'
        ? (G.has(session.game, session.player, 18) ? 'Found a Town' : 'Found a hamlet') +
          ' · Research will cost more.'
        : 'Found a hamlet · +1 renown',
    repair: 'Restore ' + a.restore + ' wall',
    salvage: '+3 insight · +2 ore',
    port:
      'Launch a Cutter · ' +
      portYield() +
      (session.game.style === 'dominion' ? '' : ' · +1 renown') +
      growthNote(a),
    perk: Pearward.perkEffect(session.game.style, a.v),
    promote:
      a.v === 1
        ? 'Edge · Deal 2 more damage, even at sea.'
        : 'Bulwark · Get 3 more health. Block 1 more damage. Each hit still costs at least 1 health.',
  }[a.k]
}

export { craft, explain, iconFor, label, regionalMount, siteGain }
