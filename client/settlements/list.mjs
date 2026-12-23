import { G, ic } from '../runtime/core.mjs'
import { Sail } from '../online/planning.mjs'
import { Compass } from '../guide/strategy.mjs'
import { session } from '../runtime/session.mjs'
import { btn, house, pic, teamPic } from '../ui/components.mjs'
import { army } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { growthLine, townEffect } from './benefits.mjs'
import { actionState } from '../orders/readiness.mjs'
import { replacementNote, trainingStatus } from './recruitment.mjs'
import { muster } from './train.mjs'

function cities() {
  const war = session.game.style === 'dominion',
    h = session.game.sides[session.player],
    home = G.mine(session.game, session.player),
    active = war && home.some((t) => G.alarm(session.game, t))
  const head = war
    ? '<div class="sum">' +
      G.regular(session.game, session.player) +
      '/' +
      G.cap(session.game, session.player) +
      ' beds used · ' +
      muster() +
      '</div>' +
      replacementNote() +
      (active ? btn('posts', ic('sword', 20) + ' Inspect posts', 'wide gold') : '') +
      '<details><summary>How can I train more?</summary><p>Food and equipment pay for a crew. It also needs a free bed and usually a recruit. Each safe settlement can train once per round. Recruits come from a shared pool. Ships share beds with land troops. Grow a town, build a port or add a City perk for more space. A working windmill or press with Free towns brings one recruit each turn.</p><p>Lose two or more troops between your turns, or lose your last one, to replace each loss over your next two turns. Each hire fills a loss first. If a replacement is still due after the first hire, a City or Beacon can train again. With no recruits, a replacement costs 2 extra Food. You still need beds and supplies. Each port normally launches one ship. Lose two ships in one turn cycle and one City or Beacon may launch an extra Cutter this turn. You need a clear water tile beside the new ship and 1 extra Log.</p></details>'
    : '<div class="sum">' +
      army().length +
      '/' +
      G.cap(session.game, session.player) +
      ' army · ' +
      home.length +
      ' settlements</div>'
  show(
    'towns',
    'Your realm',
    Compass.training() +
      head +
      (Sail.actor()
        ? '<div class="townLinks">' +
          btn('guide:places', ic('flag', 19) + 'Settle a village', '') +
          btn('fleet', ic('anchor', 19) + 'Fleet & ports', '') +
          '</div>'
        : btn('fleet', ic('anchor', 21) + ' Fleet & ports', 'wide')) +
      home
        .map(
          (t) =>
            (Sail.actor() ? '<div class="townEntry">' : '') +
            btn(
              'town:' + t.at,
              `${pic(house(t))}<strong>${t.name}<small class="sub">${growthLine(t)} · Wall ${t.wall}${war ? '<br><b>' + trainingStatus(t) + '</b><br>' + townEffect(t) : ''}${t.port >= 0 ? ' · ' + (session.game.charters && t.lvl && !t.charter ? 'Port upgrade available' : G.harborNames[t.charter || 0]) : ''}</small></strong>${G.siege(session.game, t) ? ic('sword') : t.used && !G.city(session.game, t).length ? ic('check') : ic('hammer')}`,
              'row'
            ) +
            (Sail.actor()
              ? btn(
                  'schoolAt:' + t.at,
                  G.city(session.game, t).length ? 'Train' : 'Crews',
                  'townHire',
                  'aria-label="Choose a crew at ' + t.name + '"'
                ) + '</div>'
              : '')
        )
        .join('') +
      '<h3>Army</h3>' +
      army()
        .map((u) =>
          btn(
            'select:' + u.at,
            `${pic(teamPic(u))}<strong>${G.title(session.game, u)}<small class="sub">${u.hp}/${G.hp(u)} HP · ${actionState(u)}</small></strong>${ic(u.done ? 'check' : 'next')}`,
            'row'
          )
        )
        .join('')
  )
}

export { cities }
