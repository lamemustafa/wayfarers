import { Sound } from '../audio/effects.mjs'
import { G, S, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, pic, teamPic } from '../ui/components.mjs'
import { army, moored, ready } from '../runtime/selectors.mjs'
import { add, toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { center } from '../map/camera.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { choose, select, sync } from '../runtime/selection.mjs'
import { legText, sailChart, showContact } from './routes.mjs'
import { snapshot } from './feedback.mjs'
import { canAct } from '../runtime/mode.mjs'

const marchButton = (i) =>
  session.game.style === 'dominion' &&
  canAct() &&
  army().length >= 3 &&
  session.game.sides[session.player].seen[i] &&
  G.column(session.game, i, moored()).length
    ? btn('column:' + i, ic('flag', 17) + 'Preview group move', 'wide')
    : ''
function marchPreview(i) {
  const orders = G.column(session.game, i, moored()),
    town = session.game.sides[session.player].reports[i]
  const list = orders
    .map((a) => {
      const u = G.unit(session.game, a.i)
      return (
        '<div class="row">' +
        pic(teamPic(u)) +
        '<strong>' +
        G.title(session.game, u) +
        '<small class="sub">' +
        a.path.length +
        (a.path.length === 1 ? ' step · ' : ' steps · ') +
        (a.stop ? 'rests' : 'can act') +
        '</small></strong><small class="legText">' +
        legText(a, i) +
        '</small></div>'
      )
    })
    .join('')
  show(
    'column',
    orders.length
      ? 'March towards ' + (town?.name || S.biomes[session.world.map[i]])
      : 'No group can move here',
    (orders.length
      ? '<p>Preview only. Move the listed crews towards the flag this turn. They may stop short.</p>' +
        btn(
          'advance:' + i,
          'Move ' + orders.length + (orders.length === 1 ? ' crew' : ' crews') + ' now',
          'wide main'
        ) +
        sailChart(orders, i)
      : '') +
      '<p>Only troops that haven’t acted or moved and are more than one tile away can march. Stewards, troops in danger and crews without a safe route stay put. A group won’t attack or land.</p>' +
      (orders.length
        ? '<small class="caption">Distance left before and after this move</small>' + list
        : '<p>To move one crew, select it first. Then tap a marked destination.</p>' +
          (ready().length ? btn('next', 'Select a ready crew', 'wide main') : '')) +
      btn('close', 'Back', 'wide')
  )
}
function collect() {
  if (!canAct() || v.busy) return
  const orders = G.chores(session.game, moored()),
    before = snapshot(),
    test = JSON.parse(before.s)
  if (!orders.length || !orders.every((a) => G.execute(test, a))) return
  const n = orders.filter((a) => a.k === 'gather').length
  before.orders = orders.map(({ k, i, j, v }) => ({ k, i, j, v }))
  session.history.push(before)
  session.game = test
  v.s = session.game
  v.aim = v.target = v.motion = v.fx = null
  close()
  choose()
  sync()
  center(v.sel)
  add('Gathered with ' + n + (n === 1 ? ' Steward' : ' Stewards'))
  Sound.play('work')
  save()
  toast(n + (n === 1 ? ' Steward gathered' : ' Stewards gathered') + '', 2100)
}
function advance(i) {
  if (!canAct() || v.busy) return
  const out = G.carryColumn(session.game, i, moored())
  if (!out) return
  const before = snapshot()
  before.orders = out.orders
  session.history.push(before)
  session.game = out.state
  v.s = session.game
  v.aim = null
  v.target = null
  v.motion = v.fx = null
  close()
  if (!session.room) session.routes[session.player] = i
  const line = out.orders.length + ' moved' + (out.stopped ? ' · Rival sighted' : '')
  add(line)
  Sound.play(out.stopped ? 'sword' : 'go')
  select(out.stopped ? out.orders.at(-1).j : i, out.stopped ? 'unit' : 'land', null, true)
  const seen = showContact(out)
  save()
  toast(seen || line + (session.room ? '' : ' · Tap Ready to continue next turn'), seen ? 3200 : 2200)
}

export { advance, collect, marchButton, marchPreview }
