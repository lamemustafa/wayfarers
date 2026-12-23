const { W } = require('./geography.cjs')
const { town, unit } = require('./pieces.cjs')
const { patrolOrders, watch } = require('./watch.cjs')
const { act, flights, afford } = require('./actions.cjs')
const { available } = require('./lights.cjs')
const { tasks, laborKeys } = require('./work.cjs')
const { signal, sight } = require('./vision.cjs')
const { melee, reach } = require('./skills.cjs')
const { fare } = require('./settlements.cjs')
const { travel } = require('./movement.cjs')
const { fight } = require('./combat.cjs')
const { choices } = require('./research.cjs')
const { city } = require('./training.cjs')
function field(s, u) {
  if (s.chart?.options && u && u.p === s.turn && s.units.includes(u) && s.winner === null)
    return s.chart.options.field[u.at] || []
  if (!u || u.p !== s.turn || s.winner !== null || !s.units.includes(u)) return []
  const w = W(s),
    p = u.p,
    t = town(s, u.at),
    a = []
  if (u.patrol != null) return patrolOrders(s, u)
  if (u.xp >= 2 && u.rank < 2) for (const v of [1, 2]) a.push(act('promote', u.at, u.at, v))
  if (u.done || !available(s, u)) return a
  a.push(...tasks(s, u), ...flights(s, u))
  const kite = signal(s, u)
  if (kite) a.push(kite)
  if (t?.p === -1 && (melee(u.r) || u.r === 4) && !u.fast) a.push(act('settle', u.at, u.at, 0, fare(s, p, u)))
  if (!u.moved) a.push(...travel(s, u))
  if (!u.fast) {
    const vis = sight(s, p)
    for (const i of w.disk(u.at, reach(s, u)))
      if (vis.has(i)) {
        const h = fight(s, u, i)
        if (h) a.push(h)
      }
  }
  return a
}

const same = (a, b) => a.k === b.k && a.i === b.i && a.j === b.j && a.v === b.v

function legal(s, a) {
  if (!a || s.winner !== null) return
  if (a.k === 'watch') {
    const order = watch(s, town(s, a.i))
    return order && same(order, a) && afford(s, order) ? order : undefined
  }
  if (a.k === 'signal') {
    const action = signal(s, unit(s, a.i), a.v)
    return action && same(action, a) && afford(s, action) ? action : undefined
  }
  const list =
    a.k === 'study'
      ? choices(s)
      : ['hit', 'go', 'promote', 'settle', 'fly', 'signal', ...laborKeys].includes(a.k)
        ? field(s, unit(s, a.i))
        : city(s, town(s, a.i))
  return list.find((b) => same(a, b) && afford(s, b))
}
module.exports = { legal, field, same }
