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
    'Recruits ' +
    h.draft +
    '/' +
    G.reserve(session.game, session.player) +
    (h.draft >= G.reserve(session.game, session.player) ? '' : ' · +1 in round ' + r)
  )
}
const rolesHelp = [
  'Pike · +3 against Riders and Runners. Retaliates for 2.',
  'Thrower · range 3. Hit walls for 6. Move or shoot until War train.',
  'Runner · see 4 tiles, cross groves, strike after 2 steps. +2 vs Bows and Throwers.',
  'Banner · Tap Heal to check who can recover. Adjacent allies heal up to 2 HP at round end. Cannot take towns.',
  'Galley · range 3. +2 vs ships and walls. Block adjacent ports. Never lands.',
]
function train(pref) {
  const info = [
    'Explore. Move 2 tiles, or 3 with Trails.',
    guardText(),
    'Shoot up to 2 tiles. Deal 2 more damage to Guards. Cannot take a town.',
    'Carry a Guard by sea. Land to take a town.',
    'Take 1 extra resource on land. Caravans lets you move 2 tiles.',
    'Stop Riders and Runners. Hit them for 3 more. Hit back for 2.',
    'Shoot a wall for 6 from up to 3 tiles away. Stay still to shoot until you learn War train.',
    'See 4 tiles away. Run 2 steps and strike. Hit Bows and Throwers for 2 more.',
    'Tap Heal to find wounded allies. Neighbours recover up to 2 HP after combat. Cannot take a town.',
    'Shoot up to 3 tiles. Hit ships and walls for 2 more. Stop trade at the next port. Cannot land.',
  ]
  if (planning && session.room) return Sail.school(seat(), info, pref)
  show(
    'train',
    'Train at ' + seat().name,
    `<div class="sum">${G.regular(session.game, session.player)}/${G.cap(session.game, session.player)} beds used · ${session.game.style === 'dominion' ? muster() + ' · ' : ''}Ready next turn</div><p class="trainingHint">Tap a crew to train it now. Pay once. It can move and attack on your next turn.</p>` +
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
        .map((a) =>
          btn(
            'hire:' + a.v,
            `${pic(roleArt(session.player, a.v))}<strong>${G.roles[a.v][0]}<small class="sub">${a.slip ? 'Second launch · 1 extra Log included. Beside the new ship.' : info[a.v]}${a.boon ? '<br><b class="tradePerk">' + a.boon + ' · ' + giftBrief[G.clan(session.game, session.player)] + '</b>' : ''}${a.ration ? ' · Farm saves 1 log' : ''}${a.barter ? ' · Emergency trade at 3 for 1' : ''}</small></strong><small class="hirePrice">${G.afford(session.game, a) ? (costText(a) ? 'Pay ' + costText(a) : 'Free') : 'Cost ' + costText(a) + '<br>Need ' + short(a)}</small>`,
            'row'
          )
        )
        .join('') +
      (session.game.style === 'dominion'
        ? '<details><summary>Unlock more troops</summary>' +
          G.unlock
            .map((j, k) =>
              j == null
                ? ''
                : btn(
                    'node:' + j,
                    G.roles[k][0] + ' · ' + G.tech[j][0] + (k === 9 || k === 3 ? ' + port' : ''),
                    'wide'
                  )
            )
            .join('') +
          '</details>'
        : '') +
      (seat().port >= 0 ? btn('fleet', 'Port busy? Check fleet', 'wide') : '') +
      btn('manage', 'Town details', 'wide')
  )
}

export { muster, rolesHelp, train }
