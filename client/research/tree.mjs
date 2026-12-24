import { Kin } from '../people/customs.mjs'
import { islands } from './islands.mjs'
import { $, G, ic } from '../runtime/core.mjs'
import { Sail } from '../online/planning.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, pic } from '../ui/components.mjs'
import { active, pin } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { myInsight } from '../online/access.mjs'
import { craft } from '../orders/labels.mjs'
import { comboNote } from './combinations.mjs'
import { kitNames } from '../guide/opening-plans.mjs'
import { roleArt } from '../setup/preset.mjs'
import { canAct } from '../runtime/mode.mjs'
import { discoveryBenefit, purpose } from './effects.mjs'
import { currentGraph, quote } from './route.mjs'

function research(j) {
  const h = session.game.sides[session.player],
    study = G.choices(session.game, session.player),
    war = session.game.style === 'dominion',
    vow = G.oath(session.game, session.player)
  if (!war && session.focusTech >= 16) session.focusTech = 0
  const plan = pin(),
    planOpen =
      plan != null &&
      !G.has(session.game, session.player, plan) &&
      !(vow != null && plan >= 16 && plan < 24 && plan % 4 !== vow % 4)
  if (j == null && planOpen) j = plan
  if (j == null) {
    const front = [
      [2, 3, 0, 1],
      [1, 3, 2, 0],
      [0, 4, 2, 3],
      [3, 2, 1, 0],
      [0, 3, 2, 1],
    ][session.game.land]
    const list = study.filter(myInsight)
    j =
      list.find((a) => a.v >= 16 && a.v < 24)?.v ??
      front.find((k) => list.some((a) => a.v === k)) ??
      list[0]?.v ??
      study[0]?.v ??
      session.focusTech
  }
  const graph = currentGraph(),
    price = (k) => G.price(session.game, session.player, k)
  if (!graph.ids.includes(j)) j = graph.ids[0]
  session.focusTech = j
  const earned = (k) => G.has(session.game, session.player, k)
  const cl = G.clan(session.game, session.player)
  const art = [
    roleArt(session.player, 3),
    'trade8',
    'trades4',
    'woods0',
    'craft9',
    'woods6',
    'craft0',
    roleArt(session.player, 2),
    'town' + (12 + cl),
    'trade9',
    craft(0, 2),
    roleArt(session.player, 0),
    'guild3',
    roleArt(session.player, 1),
    'craft12',
    roleArt(session.player, 2, true),
    'fleet3',
    'fleet5',
    'town6',
    'fleet14',
    'guild3',
    'guild5',
    'summits2',
    'guild14',
    roleArt(session.player, 9),
    roleArt(session.player, 5),
    'invention8',
    roleArt(session.player, 7),
    'trades15',
    roleArt(session.player, 6),
    'invention9',
    roleArt(session.player, 8),
    'harbor' + (4 + cl),
    'invention10',
    'invention11',
    'woods7',
    'invention' + cl,
    'battalion' + (4 * cl + 1),
    'invention' + (12 + cl),
    roleArt(session.player, 2, true),
  ]
  art[Kin.study(session.game, cl)] = 'guilds' + (4 + cl)
  const { pending } = graph
  const [title] = G.tech[j],
    n = price(j),
    available = new Map(study.map((a) => [a.v, a]))
  const { remaining: chain } = graph.trail(j)
  const missing = graph.parents(j).filter((k) => !earned(k))
  const next = graph.children(j)
  const income = G.income(session.game, session.player)[3]
  const estimate = quote(j, graph, income)
  const ready = (k) => canAct() && myInsight(available.get(k))
  const future = {
    ...session.game,
    sides: session.game.sides.map((h, p) =>
      p !== session.player
        ? h
        : j >= 31
          ? { ...h, extra: [...(h.extra || []), j] }
          : { ...h, learned: h.learned | (1 << j) }
    ),
  }
  const { change, how } = discoveryBenefit(j, future)
  const u = active(),
    moveCount = (g) => G.field(g, u).filter((a) => a.k === 'go').length
  const delta =
    !earned(j) && !missing.length && u?.p === session.player && !u.done && !u.moved
      ? moveCount(future) - moveCount(session.game)
      : 0
  const group = v.mode === 'unit' && u?.p === session.player ? G.kind(session.game, u) : 0
  const combos = G.ascents
    .flatMap((a, k) =>
      (war ? k % 10 === group && v.mode === 'unit' && u?.p === session.player : k < 5) && a[1].includes(j)
        ? [btn('guild:' + k, a[0], 'key')]
        : []
    )
    .join('')
  const overhead = G.burden(session.game, session.player, j)
  const step = (k) => btn('node:' + k, G.tech[k][0] + '<small>' + price(k) + ' Insight</small>', 'routeKey')
  const first = chain[0],
    stepCount = chain.length
  const status = (message) => '<div class="studyMessage">' + message + '</div>'
  let action = ''
  if (earned(j))
    action =
      (Sail.enabled() && Sail.learned(j)) ||
      status(
        'Already learned. ' +
          (next.length ? 'Choose a connected island to see the next step.' : 'This path is complete.')
      )
  else if (estimate.closed) action = status('You chose ' + G.tech[vow][0] + '. This tradition is closed.')
  else if (missing.length)
    action = btn(
      'node:' + first,
      'See the first requirement<small>' + G.tech[first][0] + ' · ' + price(first) + ' Insight</small>',
      'wide routeFirst payStudy'
    )
  else if (pending(j)) action = status('Grow a hamlet to a Town first. It needs 3 growth.')
  else if (!canAct()) action = status('You can learn on your turn.')
  else if (h.study) action = status('You learned something this round. Choose again next round.')
  else if (h.stock[3] < n)
    action = status(
      'You need ' + (n - h.stock[3]) + ' more Insight. ' + estimate.eta + ' at your current income.'
    )
  else if (ready(j))
    action = btn(
      'study:' + j,
      (j >= 16 && j < 20 ? 'Choose ' : 'Learn ') +
        title +
        '<small>Pay ' +
        n +
        ' Insight · ' +
        (h.stock[3] - n) +
        ' left</small>',
      'wide main payStudy'
    )
  else action = status('Unavailable this turn.')
  const route =
    stepCount > 1 && !estimate.closed
      ? `<details class="journey"><summary>${stepCount} steps · ${estimate.sum} Insight total · ${estimate.eta}</summary>
   <p>Learn these in order. You can learn one discovery each turn.</p><ol>${chain.map((k) => '<li>' + step(k) + '</li>').join('')}</ol></details>`
      : ''
  const follow =
    !earned(j) && !estimate.closed && (!session.room || Sail.enabled())
      ? btn(
          'pin:' + j,
          ic('flag', 16) + (plan === j ? 'Pinned' : 'Pin goal'),
          'pinButton',
          'aria-pressed="' + (plan === j) + '"'
        )
      : ''
  const compareGoal =
    planOpen && plan !== j
      ? btn(
          'node:' + plan,
          ic('flag', 17) +
            '<strong>' +
            G.tech[plan][0] +
            '<small>' +
            quote(plan, graph, income).line +
            '</small></strong>',
          'wide trackGoal'
        )
      : ''
  const warning =
    j >= 16 && j < 20 && !estimate.closed && !earned(j)
      ? '<div class="studyWarning">Choosing this tradition rules out the other three.</div>'
      : ''
  const compare =
    war && vow == null && G.chartered(session.game, session.player)
      ? btn('pledges', 'Compare the four traditions', 'wide compare')
      : ''
  const alternatives = graph.ids.filter((k) => k !== j && !earned(k) && ready(k))
  const readyChoices = alternatives.length
    ? `<details class="readyChoices moreRules"><summary>Compare ${alternatives.length} other ${alternatives.length === 1 ? 'choice' : 'choices'} you can learn now</summary><div>${alternatives.map((k) => btn('node:' + k, '<span>' + G.tech[k][0] + '<small>' + purpose[k] + '</small></span><b>' + price(k) + ' Insight</b>', 'compareDiscovery')).join('')}</div></details>`
    : ''
  const start = graph.group(j)
  const box = `<div class="journeyMap">
    <div class="atlasTools">
      ${btn('overview', ic('tree', 18) + 'All ' + graph.ids.length, 'catalog', 'aria-label="Browse all ' + graph.ids.length + ' discoveries"')}
      ${btn('findTech', ic('compass', 18) + 'Find by goal')}
      ${btn('guild', ic('guard', 17) + 'Skills', '', 'aria-label="View unit evolutions"')}
    </div>
    <div id="panAtlas" role="group" aria-label="Discovery map. Select an island to see what it unlocks.">
      <div class="routes"><canvas aria-hidden="true"></canvas></div>
    </div>
    <div class="routeLegend">${graph.parents(j).length ? btn('node:' + start, ic('home', 16) + 'Start paths', 'roots') : ''}
      <span>${ic('check', 15)} Learned</span><span>${ic('lock', 15)} Locked</span><span>${ic('idea', 15)} Cost</span>
    </div>
  </div>
  <div class="study" aria-label="Selected discovery" tabindex="0">
   <div class="techTitle"><strong>${title}</strong><b>${earned(j) ? 'Learned' : n + ' Insight'}</b>${follow}</div>
   <div class="outcome">${pic(art[j] || art[start] || 'trades4')}<div><strong>${purpose[j] || title}</strong><span>${change}</span></div></div>
   ${delta > 0 ? '<div class="canReach">Your ' + G.title(session.game, u) + ' can reach ' + delta + ' more ' + (delta === 1 ? 'tile' : 'tiles') + ' from here.</div>' : ''}
   ${route}${warning}${action}${readyChoices}${compareGoal}
   <details class="howStudy"><summary>How to use ${title}</summary><p>${how}</p>
   ${j === Kin.study(session.game, cl) ? '<p>Your Riders and Stewards also wear ' + kitNames[cl] + ' to show your progress.</p>' : ''}
   <p>Learn one discovery per turn. Unspent Insight carries over. ${war && overhead ? 'Your extra towns add ' + overhead + ' Insight to this price.' : war ? 'New towns can raise future prices.' : ''}</p></details>
   ${comboNote(j)}${compare}
   ${combos ? '<div class="leads">Skills for this ' + G.roles[group][0] + ' ' + combos + '</div>' : ''}
  </div>`
  show('tree', 'Research', box)
  $('topic').insertAdjacentHTML(
    'afterend',
    `<div class="insight">${ic('idea', 18)} ${h.stock[3]} Insight <span>+${income}/turn</span></div>`
  )
  // Reveal the route within the inspector. Keep the islands stationary
  // and put the selected benefit back in view when the list is closed.
  const journey = $('body').querySelector('.journey')
  if (journey)
    journey.ontoggle = () => {
      const inspector = journey.parentElement
      if (!journey.isConnected) return
      inspector.scrollTop = journey.open
        ? inspector.scrollTop + journey.getBoundingClientRect().top - inspector.getBoundingClientRect().top
        : 0
    }
  islands($('panAtlas'), { graph, selected: j, art, earned, price, ready, plan, open: research })
}
export { research }
