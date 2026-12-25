import { G, panel, planning } from '../runtime/core.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, costText, pic } from '../ui/components.mjs'
import { seat } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { trainingRule, giftBrief, guardText } from './benefits.mjs'
import { short } from '../economy/shortage.mjs'
import { gateDefence } from './gate.mjs'
import { nextSchool, showTown, townStrip } from './strip.mjs'
import { select } from '../runtime/selection.mjs'
import { canAct } from '../runtime/mode.mjs'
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
// After a hire, let the new crew land, then open the next town that can train.
// Anything the player does in that moment wins.
function trainNext(at) {
  const t = nextSchool(at),
    orders = session.history.length
  if (!t || session.tutorial) return
  const last = session.game.units
    .filter((u) => u.p === session.player && u.born === session.game.round)
    .at(-1)
  setTimeout(
    () => {
      if (panel.open || v.busy || !canAct() || v.sel !== at || session.history.length !== orders) return
      select(t.at, 'town', null, true)
      train(undefined, last && G.roles[last.r][0] + ' ready in round ' + (session.game.round + 1))
    },
    v.still ? 0 : 550
  )
}
function train(pref, done) {
  const guard = v.opts.find((a) => a.reliefGuard)
  if (guard && (!planning || !session.room || Sail.actor())) return gateDefence(seat(), guard)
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
  if (planning && session.room) return Sail.school(seat(), info, pref, done)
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
    `${townStrip(seat(), done)}<div class="hireLimits"><b>${Math.max(0, cap - used)} of ${cap} beds free</b>${session.game.style === 'dominion' ? '<span>' + muster() + '</span>' : ''}</div>
    <p class="trainingHint">${v.opts.some((a) => a.k === 'train' && (a.expansion || G.afford(session.game, a))) ? 'Uses 1 bed. Ready in round ' + (session.game.round + 1) + '.' : 'Gather the missing supplies to train here.'}</p>` +
      trainingPrice(v.opts.find((a) => a.k === 'train')) +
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
  showTown()
}

function trainingPrice(offer) {
  if (!offer?.expansion) return ''
  const q = G.trainingSupply(session.game, session.player)
  const gap = q.next - q.supported
  const save =
    gap === 1
      ? 'Build a work site or claim a town first to save that Food.'
      : 'Add ' + gap + ' sites or settlements first to save that Food.'
  return `<div class="hireGrowth"><b>Prices include ${offer.expansion} extra Food</b><span>You can supply ${q.supported} crews. ${save}</span></div>`
}

function bedMath() {
  const s = session.game,
    p = session.player
  if (s.style !== 'dominion') return ''
  const q = G.trainingSupply(s, p)
  if (q) {
    const homes = G.mine(s, p)
    const row = (name, beds, supply) =>
      `<tr><th scope="row">${name}</th><td>${beds}</td><td>${supply}</td></tr>`
    const recovering = q.peak > q.supported && q.next <= q.peak
    return `<details class="bedMath"><summary>How beds and training prices work</summary>
      <p>Beds limit your army size. Supplies keep training costs down. Ships count too.</p>
      <table><thead><tr><th scope="col">Source</th><th scope="col">Beds</th><th scope="col">Crews supplied</th></tr></thead>
      <tbody>${row('Base beds', 3, 2)}${homes.map((t) => row(t.name, G.beds(s, t), G.townSupply(s, t))).join('')}</tbody>
      <tfoot>${row('Total', G.cap(s, p), q.supported)}</tfoot></table>
      <div>Every side starts with 3 beds plus 1 in the capital. Grow a town or build a port to add beds.</div>
      ${recovering ? '<p><b>Rebuild to ' + q.peak + ' crews without the extra training charge.</b></p>' : ''}
      ${trainingRule()}</details>`
  }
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
export { trainingPrice, bedMath, muster, rolesHelp, train, trainNext }
