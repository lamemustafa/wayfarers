import { G, S } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { looking } from '../online/access.mjs'

// Only inspect a crew’s own visible terrain. A long walk consumes the
// action, even on a full grove. Never promise an income from an empty tile.
export function harvestWait(s, u) {
  if (!u?.fast || u.done || u.boat || u.piloted || u.patrol != null) return ''
  const at = u.at,
    stock = S.good[G.W(s).map[at]]
  if (!(stock >= 0) || s.works[at] || G.town(s, at) || G.port(s, at) || G.lamp(s, at)) return ''
  if (s.cool[at] > s.round + 1) return 'Harvest returns in round ' + s.cool[at]
  const fresh = { ...u, fast: false }
  const next = { ...s, round: s.round + 1, units: s.units.map((x) => (x === u ? fresh : x)) }
  if (!G.tasks(next, fresh).some((a) => a.k === 'gather')) return ''
  return 'Gather ' + ['Food', 'Logs', 'Ore'][stock] + ' next turn'
}

// The same promise for a free town reached by a long walk.
export function settleWait(s, u) {
  if (!u?.fast || u.done || u.boat || G.town(s, u.at)?.p !== -1) return ''
  const fresh = { ...u, fast: false, moved: false }
  const next = { ...s, chart: undefined, units: s.units.map((x) => (x === u ? fresh : x)) }
  return G.field(next, fresh).some((a) => a.k === 'settle') ? 'Settle next turn' : ''
}

function actionState(u, short = false) {
  if (looking()) return 'Orders open on your turn.'
  if (u.patrol != null)
    return u.done ? 'Leaving at turn end' : u.moved ? 'One local strike' : 'On duty this turn'
  if (!u.done && !u.moved && !G.field(session.game, u).length) return 'No route'
  if (u.sky) return 'Kite up · action used'
  if (u.done)
    return u.born === session.game.round
      ? 'Training · ready round ' + (session.game.round + 1)
      : 'Ready next turn'
  if (u.fast)
    return G.tasks(session.game, u).some((a) => a.k === 'gather')
      ? u.piloted
        ? 'Can gather'
        : 'Can fish'
      : harvestWait(session.game, u) || settleWait(session.game, u) || 'Long move · action used'
  if (u.moved)
    return G.field(session.game, u).some((a) => a.k !== 'promote')
      ? 'Moved · action left'
      : 'Moved · no task here'
  const n = G.speed(session.game, u)
  const jump =
    v.sel === u.at &&
    v.mode === 'unit' &&
    v.opts.filter((a) => a.special >= 0 && !a.stop).sort((a, b) => b.path.length - a.path.length)[0]
  if (jump) {
    const how = {
      11: 'by a settlement',
      13: 'at sea',
      15: 'onto high or home ground',
      16: 'then fire',
      17: 'via grove',
      31: 'to land',
      42: 'onto crops',
    }
    return jump.path.length + (jump.special === 16 ? ' steps ' : ' + act ') + how[jump.special]
  }
  if (G.postRide(session.game, u)) return 'Post · move ' + n + ' (+1)'
  if (
    session.game.style === 'dominion' &&
    v.mode === 'unit' &&
    u.at === v.sel &&
    v.opts.some((a) => a.road)
  ) {
    const keep = v.opts.some((a) => a.road && !a.stop)
    return keep ? 'Road · 2 steps + act' : 'Road · up to ' + (n + 1)
  }
  if (G.tailwind(session.game, u) && G.field(session.game, u).some((a) => a.guided))
    return 'Kite · up to ' + (n + 2)
  if (!u.boat && u.r === 7) return (G.sig(session.game, u) ? 3 : 2) + ' steps + act'
  if (!u.boat && u.r === 6 && G.skill(session.game, u) === 16) return 'Step, then fire'
  if (!u.boat && u.r === 6 && !G.has(session.game, u.p, 37)) return 'Move or shoot'
  if (!u.boat && u.r === 1 && G.has(session.game, u.p, 21)) return '2 + act by ally'
  if (!u.boat && u.r === 0 && (G.sig(session.game, u) || G.has(session.game, u.p, 19)))
    return (u.r === 0 && G.sig(session.game, u) && G.has(session.game, u.p, 19) ? 3 : 2) + ' steps + act'
  if (u.boat && u.r !== 9 && (G.has(session.game, u.p, 16) || G.has(session.game, u.p, 32)))
    return 'Land 2 + act'
  if (
    n > 1 &&
    v.sel === u.at &&
    v.mode === 'unit' &&
    v.opts.some((a) => a.k === 'go' && a.path.length === 1 && !a.stop) &&
    v.opts.some((a) => a.k === 'go' && a.stop)
  )
    return '1 step + act · ' + n + ' steps: move only'
  return n === 1
    ? 'Move 1 · Attack range ' + G.reach(session.game, u)
    : 'Move ' + n + ' · Attack range ' + G.reach(session.game, u)
}

export { actionState }
