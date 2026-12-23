import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { pin } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { looking, myInsight } from '../online/access.mjs'
import { purpose } from '../research/effects.mjs'

function overview() {
  const limit = session.game.style === 'dominion' ? 40 : 16,
    plan = pin(),
    goal = plan ?? session.focusTech
  const roots = ['Ships', 'Soldiers', 'Food & towns', 'Woodland']
  let out =
    btn('findTech', 'Find by goal', 'wide main') +
    '<p class="atlasKey">Pick what you want to do. Tap to see how.<br>✓ Learned · ◆ Ready · ○ Need Insight · ◇ Locked · × Closed</p>'
  const vow = G.oath(session.game, session.player),
    info = (k) => {
      const knows = G.has(session.game, session.player, k),
        closed = k >= 16 && k < 24 && vow != null && vow % 4 !== k % 4,
        open = G.choices(session.game, session.player).find((a) => a.v === k),
        symbol = knows ? '✓' : closed ? '×' : open ? (myInsight(open) ? '◆' : '○') : '◇'
      const name = G.tech[k][0],
        state = knows
          ? 'Learned'
          : closed
            ? 'Closed by tradition'
            : open
              ? myInsight(open)
                ? looking()
                  ? 'Study on your turn'
                  : 'Ready to study'
                : 'Save insight'
              : 'Locked'
      return btn(
        'node:' + k,
        '<span>' +
          symbol +
          '</span><strong>' +
          name +
          (k === plan ? ' ⚑' : '') +
          '<small>' +
          purpose[k] +
          '</small></strong>',
        'indexNode ' + (k === goal ? 'marked' : ''),
        'aria-label="' +
          name +
          ' · ' +
          purpose[k] +
          ' · ' +
          state +
          (knows ? '' : ' · ' + G.price(session.game, session.player, k) + ' insight') +
          '"'
      )
    }
  const route = [],
    visit = (k) => {
      if (!G.has(session.game, session.player, k) && !route.includes(k)) {
        G.tech[k][2].forEach(visit)
        route.push(k)
      }
    }
  visit(goal)
  if (route.length)
    out +=
      '<div class="routeSum"><strong>' +
      (plan != null ? 'Pinned · ' : '') +
      G.tech[goal][0] +
      ' · ' +
      route.reduce((n, k) => n + G.price(session.game, session.player, k), 0) +
      ' insight</strong>' +
      (route.length > 1 ? '<br>' + route.map((k) => G.tech[k][0]).join(' → ') : '') +
      '</div>'
  out +=
    '<div class="atlasColumns">' +
    roots
      .map(
        (name, k) =>
          '<section><h3>' +
          name +
          '</h3>' +
          Array.from({ length: limit / 4 }, (_, i) => info(4 * i + k)).join('') +
          '</section>'
      )
      .join('') +
    '</div>'
  out +=
    '<p>For example, learn Sails, then Nets. Move a Cutter onto an unused shoal to gather food after a long trip. A fish rack on that shoal earns food automatically instead.</p>'
  show('overview', 'All discoveries', out + btn('node:' + goal, 'Return to the chart', 'wide main'))
}

export { overview }
