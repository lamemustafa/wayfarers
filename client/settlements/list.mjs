import { G, ic } from '../runtime/core.mjs'
import { Sail } from '../online/planning.mjs'
import { Compass } from '../guide/strategy.mjs'
import { session } from '../runtime/session.mjs'
import { btn, house, pic, teamPic } from '../ui/components.mjs'
import { army } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { trainingRule, growthLine } from './benefits.mjs'
import { actionState } from '../orders/readiness.mjs'
import { replacementNote, trainingChoice } from './recruitment.mjs'
import { gateMove } from './gate.mjs'
import { muster } from './train.mjs'
import { canAct } from '../runtime/mode.mjs'

function cities() {
  const g = session.game,
    p = session.player,
    homes = G.mine(g, p),
    war = g.style === 'dominion'
  const planning = Sail.actor(),
    player = canAct(),
    capacity = G.cap(g, p),
    free = capacity - G.regular(g, p)
  const head = `<div class="hireLimits"><b>${Math.max(0, free)} of ${capacity} beds free</b>${war ? '<span>' + muster() + '</span>' : ''}</div>`
  const gateOffer =
    player && g.reliefRule === 1 && homes.some((t) => t.home === p && G.city(g, t).some((o) => o.reliefGuard))
  const rows = homes
    .map((t) => {
      const choice = trainingChoice(t),
        alert = war && player && G.alarm(g, t)
      const text = [growthLine(t), 'Wall ' + t.wall + '/' + G.maxwall(t)]
      const sub = [
        alert ? 'Raid nearby' : '',
        player ? choice.reason : '',
        t.port >= 0 ? G.harborNames[t.charter || 0] : '',
      ].filter(Boolean)
      const focus = btn(
        'town:' + t.at,
        `${pic(house(t))}<strong>${t.name}<small class="sub">${text.join(' · ')}</small>${sub.length ? '<small class="townReason">' + sub.join(' · ') + '</small>' : ''}</strong>`,
        'row'
      )
      const gate = choice.gate
      const hire =
        player && (choice.ready || gate)
          ? btn(
              (planning ? 'schoolAt:' : 'localTrain:') + t.at,
              gate
                ? choice.ready
                  ? 'Defend gate'
                  : 'See options'
                : choice.label === 'Launch ship'
                  ? 'Launch'
                  : choice.label === 'Train again'
                    ? 'Train again'
                    : 'Train',
              'townHire',
              'aria-label="' + choice.label + ' at ' + t.name + '"'
            )
          : ''
      return '<div class="townEntry">' + focus + hire + '</div>' + (player && !gate ? gateMove(t) : '')
    })
    .join('')
  const armyList = army()
    .map((u) =>
      btn(
        'select:' + u.at,
        `${pic(teamPic(u))}<strong>${G.title(g, u)}<small class="sub">${u.hp}/${G.hp(u)} HP · ${actionState(u)}</small></strong>${ic(u.done ? 'check' : 'next')}`,
        'row'
      )
    )
    .join('')
  const help = war
    ? '<details class="moreRules"><summary>How do I train more crews?</summary>' +
      Compass.training() +
      trainingRule() +
      '<p>Each crew needs a free bed and supplies. Grow a settlement, add a port or build a City perk to make room. Ships use the same beds.</p><p>Normally, each safe settlement trains once per round. All towns share recruits. With Free towns, a working windmill or press brings a recruit each turn.</p><p>Lose at least two crews between turns or lose your last crew and you can replace them over the next two turns. A City or Beacon can train twice while a replacement is still due. After recruits run out, a replacement costs 2 extra Food.</p><p>After two ship losses, one City or Beacon port can launch a second Cutter this turn for 1 extra Log. It needs clear water beside your first launch.</p></details>'
    : ''
  const hasFleet = homes.some((t) => t.port >= 0) || army().some((u) => u.boat)
  const links =
    (planning ? btn('guide:places', 'Where to settle', 'wide') : '') +
    btn('fleet', ic('anchor', 18) + (hasFleet ? 'Fleet & ports' : 'How to build a port'), 'wide')
  show(
    'towns',
    'Towns & crews',
    head +
      (player && homes.length > 1
        ? '<p class="trainingHint">Each town can usually train once per turn. ' +
          (war ? 'They share beds and recruits.' : 'Each can train once if beds and supplies last.') +
          '</p>'
        : '') +
      (gateOffer ? '' : replacementNote()) +
      (war && player && homes.some((t) => G.alarm(g, t))
        ? btn('posts', ic('sword', 20) + 'Check threatened sites', 'wide attack')
        : '') +
      rows +
      (gateOffer ? replacementNote() : '') +
      help +
      (armyList ? '<h3>Crews</h3>' + armyList : '') +
      '<div class="placeLinks">' +
      links +
      '</div>'
  )
}
export { cities }
