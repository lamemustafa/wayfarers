import { Scouting } from '../setup/scouting.mjs'
import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn } from '../ui/components.mjs'
import { active, army, moored, over } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { compass } from '../objectives/lights.mjs'
import { canAct, watching } from '../runtime/mode.mjs'
import { portYield } from './yield.mjs'

// Guidance uses a sighted coastal site. Only G.field can offer an order.
const portCost = (crew = active()) =>
  crew?.p === session.player && G.skill(session.game, crew) === 34
    ? 1
    : G.clan(session.game, session.player) === 0
      ? 2
      : 4
const portPrice = (crew = active()) => (portCost(crew) === 1 ? '1 Log' : portCost(crew) + ' Logs')

function portRules(crew = active()) {
  return (
    (G.has(session.game, session.player, 0) ? 'You know Sails. ' : 'Learn Sails. ') +
    'Move a ready crew onto an unused shoal within 2 tiles of its own town. A single step keeps the action. After a long move, wait a turn. Choose Build port on the crew’s card for ' +
    portPrice(crew) +
    '. The builder becomes a Cutter and has acted. The town gains 1 growth up to its limit. The port delivers ' +
    portYield() +
    ' unless occupied by a rival or blockaded. Each town can have one port.'
  )
}
function shoreStatus(i, vis = G.sight(session.game, session.player)) {
  if (!vis.has(i)) return 'Scout this shore again'
  if (session.world.map[i] !== 5) return 'Find a shoal'
  if (G.port(session.game, i)) return 'Port already built'
  if (G.lamp(session.game, i) || session.game.works[i]) return 'This site is in use'
  const t = G.loc(session.game, session.player, i)
  if (!t || session.world.dist(i, t.at) > 2) return 'No eligible town within 2 tiles'
  if (t.port >= 0) return t.name + ' already has a port'
  const u = G.unit(session.game, i)
  if (u && u.p !== session.player) return 'Rival on the shoal'
  return ''
}
function portHelp(i) {
  const reason = shoreStatus(i),
    t = !reason && G.loc(session.game, session.player, i),
    u = t && G.unit(session.game, i),
    need = portCost(u || null) - session.game.sides[session.player].stock[1]
  let builder = u || null
  let heading = 'Build a port',
    step = '',
    action = ''
  if (reason) {
    step = reason + '. Look for a free shoal near a town without a port.'
    action = btn('fleet', 'Fleet & ports', 'wide main')
  } else if (!G.has(session.game, session.player, 0)) {
    step = 'Learn Sails before building here.'
    action = btn('node:0', 'See Sails', 'wide main')
  } else if (u) {
    const a = G.field(session.game, u).find((o) => o.k === 'port')
    step =
      G.title(session.game, u) +
      ' is here. ' +
      (!a
        ? 'Wait for a fresh action.'
        : need > 0
          ? 'You need ' + need + ' more ' + (need === 1 ? 'Log' : 'Logs') + '.'
          : 'Choose Build port on the crew card.')
    action = btn(
      need > 0 ? 'purse' : 'select:' + i,
      need > 0 ? 'Find logs' : 'Select ' + G.title(session.game, u),
      'wide main'
    )
  } else {
    const crews = army()
      .filter((m) => !m.boat)
      .sort(
        (a, b) =>
          Number(!!a.done) - Number(!!b.done) || session.world.dist(i, a.at) - session.world.dist(i, b.at)
      )
    const one = crews.find((m) =>
      G.field(session.game, m).some((a) => a.k === 'go' && a.j === i && a.path.length === 1)
    )
    const near = one || crews[0]
    builder = near || null
    heading = t.name + ' · port site'
    step = one
      ? 'Step here with your ' + G.title(session.game, one) + '. While wading, choose Build port.'
      : near
        ? (near.done ? 'Next turn, bring' : 'Bring') +
          ' your ' +
          G.title(session.game, near) +
          ' to this shoal. Save the last step for a fresh turn.'
        : 'Train a land crew and bring it here.'
    const gap = portCost(builder) - session.game.sides[session.player].stock[1]
    if (gap > 0) step += ' You need ' + gap + ' more ' + (gap === 1 ? 'Log' : 'Logs') + '.'
    action = one
      ? btn('portStep:' + one.at + ':' + i, 'Preview the step', 'wide main')
      : near
        ? btn('select:' + near.at, 'Find ' + G.title(session.game, near), 'wide main')
        : btn('cities', 'Towns', 'wide main')
  }
  show(
    'shore',
    heading,
    '<p>' + step + '</p>' + action + '<h3>From shoal to port</h3><p>' + portRules(builder) + '</p>'
  )
}

function ordersAtSea() {
  if (G.wake(session.game)) return compass()
  if (session.game.style !== 'dominion' || watching() || over()) return null
  const sight = G.sight(session.game, session.player),
    ports = G.mine(session.game, session.player),
    h = session.game.sides[session.player],
    dist = session.world.dist,
    bay = session.world.bays[session.player]
  const dangers = []
  const calls = ports
    .map((t) => [t, G.alarm(session.game, t, sight)])
    .filter(([, r]) => r)
    .sort((a, b) => b[1].missed.length - a[1].missed.length)
  if (calls.length && canAct() && !h.watchUsed) {
    const [t, r] = calls[0]
    return {
      kind: 'sword',
      name: 'Posts',
      desc: t.name + (r.missed.length ? ' missed a delivery' : ' has trouble nearby'),
      i: t.at,
      alarm: true,
    }
  }
  for (const u of session.game.units)
    if (u.p !== session.player && !G.peaceful(session.game, session.player, u.p) && sight.has(u.at)) {
      for (const t of ports) {
        const n = dist(t.at, u.at)
        if (n <= 3)
          dangers.push({
            i: u.at,
            kind: 'sword',
            name: 'Danger',
            desc: G.title(session.game, u) + ' · ' + n + ' from ' + t.name,
            weight: n + (t.home === session.player ? 0 : 4),
          })
      }
    }
  if (dangers.length) return dangers.sort((a, b) => a.weight - b.weight)[0]
  const cap = Object.values(h.reports)
    .filter((t) => t.home === t.p && t.p >= 0 && t.p !== session.player && !session.game.sides[t.p].dead)
    .sort((a, b) => dist(v.sel, a.at) - dist(v.sel, b.at))[0]
  if (cap)
    return {
      i: cap.at,
      kind: 'flag',
      name: 'Capital',
      desc: cap.name + (sight.has(cap.at) ? ' · ' + cap.wall + ' wall' : ' · send a scout'),
    }
  if (G.lastWatch(session.game) && canAct()) {
    const scout = Scouting.expedition(session.game, moored())[0]
    if (scout)
      return {
        i: scout.a.i,
        kind: 'compass',
        name: 'Explore',
        desc: 'Preview moves that reveal new tiles',
        scout: true,
      }
  }
  if ((!session.game.inland || G.has(session.game, session.player, 0)) && !ports.some((t) => t.port >= 0)) {
    const i = [...new Set([bay, ...sight])].find(
      (j) => sight.has(j) && session.world.map[j] === 5 && !shoreStatus(j, sight)
    )
    if (i != null)
      return {
        i,
        kind: 'anchor',
        name: 'Port site',
        desc: !G.has(session.game, session.player, 0)
          ? 'Learn Sails to enter shoals'
          : G.unit(session.game, i)?.p === session.player
            ? 'Build port · ' + portPrice(G.unit(session.game, i))
            : 'Step onto the shoal to build · ' + portPrice(),
      }
  }
  return null
}

export { ordersAtSea, portHelp, portPrice, portRules, shoreStatus }
