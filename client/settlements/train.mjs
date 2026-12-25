import { G, planning } from '../runtime/core.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, costText, pic } from '../ui/components.mjs'
import { seat } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { giftBrief, guardText } from './benefits.mjs'
import { short } from '../economy/shortage.mjs'
import { roleArt } from '../setup/preset.mjs'

/** @type {typeof import("../online/planning.mjs").Sail} */
let Sail
export function bindSettlementsTrain(ports) {
  ;({ Sail } = ports)
}

function muster() {
  const h = session.game.sides[session.player]
  let r = session.game.round + 1
  while (!G.harvest(session.game, session.player) && (r - 1) % (r > session.world.limit ? 3 : 2) !== 0) r++
  return (
    'Shared recruits ' +
    h.draft +
    '/' +
    G.reserve(session.game, session.player) +
    (h.draft >= G.reserve(session.game, session.player) ? '' : ' · +1 in round ' + r)
  )
}
const rolesHelp = [
  'Pike · +3 against Riders and Runners. Retaliates for 2.',
  'Thrower · range 3. Hit walls for 6. Move or shoot until Mobile siege.',
  'Runner · see 4 tiles, cross groves, strike after 2 steps. +2 vs Bows and Throwers.',
  'Banner · Nearby allies recover up to 2 HP at round end. Plan healing shows who benefits. Cannot take towns.',
  'Galley · range 3. +2 vs ships and walls. Block adjacent ports. Never lands.',
]
function train(pref) {
  const info = [
    'Explore up to ' + (G.has(session.game, session.player, 3) ? 3 : 2) + ' tiles per move.',
    guardText(),
    'Shoot up to 2 tiles. Deal 2 more damage to Guards. Cannot take a town.',
    'Carry a Guard by sea. Land to take a town.',
    'Take 1 extra resource on land.' + (G.has(session.game, session.player, 6) ? ' Move up to 2 tiles.' : ''),
    'Stop Riders and Runners. Hit them for 3 more. Hit back for 2.',
    'Shoot a wall for 6 from up to 3 tiles away. Stay still to shoot until you learn Mobile siege.',
    'See 4 tiles away. Run 2 steps and strike. Hit Bows and Throwers for 2 more.',
    'Heals adjacent allies by up to 2 HP at round end. Cannot take a town.',
    'Shoot up to 3 tiles. Hit ships and walls for 2 more. Stop trade at the next port. Cannot land.',
  ]
  if (planning && session.room) return Sail.school(seat(), info, pref)
  const cap = G.cap(session.game, session.player),
    used = G.regular(session.game, session.player)
  const offer = (a) => {
    const name = G.roles[a.v][0],
      can = G.afford(session.game, a),
      price = costText(a) || 'Free'
    const note = [
      a.slip ? 'Second launch beside your ship. Price includes 1 extra Log.' : '',
      a.boon ? a.boon + ' · ' + giftBrief[G.clan(session.game, session.player)] : '',
      a.ration ? 'Farm saves 1 Log' : '',
      a.barter ? 'Emergency trade at 3 for 1' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    const id = 'crewCost' + a.v
    const noContribution = !can && a.cost.every((n, k) => !n || !session.game.sides[session.player].stock[k])
    const pay = noContribution ? '' : '<b id="' + id + '">' + price.replace(/(\d) /g, '$1&nbsp;') + '</b>'
    return `<section class="hireChoice">${pic(roleArt(session.player, a.v))}<div><strong>${name}</strong><span>${info[a.v]}</span>${note ? '<small>' + note + '</small>' : ''}</div>
    <div class="hireLine">${pay}${can ? btn('hire:' + a.v, (a.launch ? 'Launch ' : 'Train ') + name, 'main', 'aria-describedby="' + id + '"') : '<span class="missingCost">Need ' + short(a) + '</span>'}</div></section>`
  }
  show(
    'train',
    'Train at ' + seat().name,
    `<div class="hireLimits"><b>${Math.max(0, cap - used)} of ${cap} beds free</b>${session.game.style === 'dominion' ? '<span>' + muster() + '</span>' : ''}</div>
    <p class="trainingHint">${v.opts.some((a) => a.k === 'train' && G.afford(session.game, a)) ? 'Uses 1 bed. Ready in round ' + (session.game.round + 1) + '.' : 'Gather the missing supplies to train here.'}</p>` +
      (v.opts[0]?.replacement
        ? '<div class="reinforce"><b>' +
          (v.opts[0].extra ? 'Second order · ' : '') +
          G.vacancies(session.game.sides[session.player]) +
          ' left to replace</b><br>' +
          (v.opts[0].relief
            ? 'Prices include 2 extra Food.'
            : session.game.sides[session.player].draft
              ? 'Uses a recruit at the normal price.'
              : 'First crew at normal price. A Steward is free.') +
          '</div>'
        : '') +
      v.opts
        .filter((a) => a.k === 'train')
        .map(offer)
        .join('') +
      bedMath() +
      (seat().port >= 0 && !v.opts.some((o) => o.launch)
        ? btn('fleet', 'Why can’t I launch a ship?', 'wide')
        : '')
  )
}

function bedMath() {
  const s = session.game,
    p = session.player
  if (s.style !== 'dominion') return ''
  return (
    '<details class="bedMath"><summary>Where do my ' +
    G.cap(s, p) +
    ' beds come from?</summary>' +
    '<p>Every side starts with 3 beds plus 1 in the capital. Each regular crew needs a bed, even at sea.</p>' +
    '<div>Base beds<b>3</b></div>' +
    G.mine(s, p)
      .map((t) => '<div>' + t.name + '<b>+' + G.beds(s, t) + '</b></div>')
      .join('') +
    '<p>Grow a settlement or add a port for more beds. Gathering once can pay for a crew without building a farm.</p></details>'
  )
}
export { bedMath, muster, rolesHelp, train }
