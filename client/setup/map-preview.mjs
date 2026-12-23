import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { pin } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { looking, myInsight } from '../online/access.mjs'
import { currentGraph, subject } from '../research/route.mjs'
import { purpose } from '../research/effects.mjs'

function overview() {
  const graph = currentGraph(),
    choices = new Map(G.choices(session.game, session.player).map((a) => [a.v, a])),
    plan = pin(),
    goal = session.focusTech
  const roots = ['Ships', 'Soldiers', 'Food & towns', 'Woodland']
  let out =
    btn('findTech', 'Find by goal', 'wide main') +
    '<p class="atlasKey">Choose a discovery to see its route. Prices here are for one step.</p>'
  const info = (k) => {
    const knows = G.has(session.game, session.player, k),
      closed = graph.blocked(k),
      open = choices.get(k),
      ready = open && myInsight(open) && !looking(),
      price = G.price(session.game, session.player, k),
      name = G.tech[k][0],
      state = knows
        ? 'Learned'
        : closed
          ? 'Closed'
          : graph.pending(k)
            ? 'Town needed'
            : graph.parents(k).some((parent) => !G.has(session.game, session.player, parent))
              ? 'Locked'
              : looking()
                ? 'On your turn'
                : session.game.sides[session.player].study
                  ? 'Next turn'
                  : ready
                    ? 'Ready'
                    : 'Save up'
    return btn(
      'node:' + k,
      '<strong>' +
        name +
        (k === plan ? ' ⚑' : '') +
        '<small>' +
        (purpose[k] || name) +
        '</small><span class="availability">' +
        state +
        (knows || closed ? '' : ' · ' + ic('idea', 13) + price) +
        '</span></strong>',
      'indexNode ' + (k === goal ? 'marked ' : '') + (ready ? 'canLearn' : ''),
      'aria-label="' +
        name +
        ' · ' +
        (purpose[k] || name) +
        ' · ' +
        state +
        (knows || closed ? '' : ' · ' + price + ' Insight') +
        '"'
    )
  }
  const route = graph.trail(goal).remaining
  if (route.length && !route.some(graph.blocked))
    out +=
      '<div class="routeSum"><strong>' +
      (plan === goal ? 'Pinned · ' : '') +
      G.tech[goal][0] +
      ' · ' +
      route.reduce((n, k) => n + G.price(session.game, session.player, k), 0) +
      ' insight</strong>' +
      (route.length > 1 ? ' · ' + route.length + ' steps, starting with ' + G.tech[route[0]][0] : '') +
      '</div>'
  out +=
    '<div class="atlasColumns">' +
    graph.roots
      .map(
        (k) =>
          '<section><h3>' +
          (roots[k] || G.tech[k][0]) +
          '</h3>' +
          graph.ids
            .filter((id) => subject(graph, id) === k)
            .map(info)
            .join('') +
          '</section>'
      )
      .join('') +
    '</div>'
  out +=
    '<p>For example, learn Sails, then Nets. Move a Cutter onto an unused shoal to gather food after a long trip. A fish rack on that shoal earns food automatically instead.</p>'
  show('overview', 'All discoveries', out + btn('node:' + goal, 'Return to the chart', 'wide main'))
}

export { overview }
