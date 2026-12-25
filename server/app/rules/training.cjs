const { army, mine, unit, town, has, port, clan, kind, no } = require('./pieces.cjs')
const { siege, cap, blockaded, cityGift } = require('./settlements.cjs')
const { W, water } = require('./geography.cjs')
const { lamp } = require('./lights.cjs')
const { act } = require('./actions.cjs')
const { roles, unlock } = require('./catalog.cjs')
const { sight } = require('./vision.cjs')
const { supplied } = require('./research.cjs')
const { supply } = require('./income.cjs')

// A town trains only. Surveying its other plots does not create any resource order.
// Losses open replacement orders for the following two friendly turns.
// Ordinary hires also fill vacancies. A vacancy never creates a bed.
const regular = (s, p = s.turn) => army(s, p).filter((u) => u.patrol == null).length

const vacancies = (h) => (h.older || 0) + (h.fresh || 0)

function casualty(s, u) {
  if (s.style === 'dominion' && u.patrol == null) {
    const h = s.sides[u.p]
    h.pendingLoss = (h.pendingLoss || 0) + 1
    if (u.boat) h.lostAfloat = (h.lostAfloat || 0) + 1
  }
  s.units.splice(s.units.indexOf(u), 1)
}

const townSupply = (s, t) => 1 + Number(t.port >= 0) + supply(s, t).length

// Beds still set the hard limit. Only a larger army needs extra gear.
// Count owned structures, not income or enemy occupancy. A temporary raid
// may interrupt deliveries, but cannot change the quoted expansion price.
function trainingSupply(s, p = s.turn, count = regular(s, p)) {
  if (s.musterRule !== 1 || s.style !== 'dominion') return
  const supported = mine(s, p).reduce((n, t) => n + townSupply(s, t), 2)
  const peak = s.sides[p].mustered ?? 2
  const next = count + 1
  const extra = next > supported && next > peak && !vacancies(s.sides[p]) ? 2 : 0
  return { supported, peak, next, extra }
}

function city(s, t) {
  if (s.chart?.options && t && t.p === s.turn && s.winner === null) return s.chart.options.city[t.at] || []
  if (!t || t.p !== s.turn || s.winner !== null) return []
  // One paid replacement on an empty home gate. Only new Domination
  // campaigns opt in. This cannot reopen ordinary hires or a blockaded port.
  const closed = s.style === 'dominion' && siege(s, t)
  if (
    closed &&
    (s.reliefRule !== 1 ||
      t.home !== t.p ||
      t.used ||
      unit(s, t.at) ||
      s.sides[t.p].reliefUsed ||
      !vacancies(s.sides[t.p]))
  )
    return []
  const p = t.p,
    w = W(s),
    a = [],
    h = s.sides[p],
    dom = s.style === 'dominion',
    n = regular(s, p)
  const loss = dom && vacancies(h) > 0,
    extra = !!(loss && t.second && t.lvl >= 2)
  if ((t.used && !extra) || n >= cap(s, p) || (dom && !h.draft && n && !loss)) return []
  const expansion = trainingSupply(s, p, n)?.extra || 0
  // Never change the shared role catalog. Include expansion before any
  // emergency trade, so converting Logs cannot bypass or hide the cost.
  function priceFor(role) {
    const cost = [...roles[role][5]]
    cost[0] += expansion
    return cost
  }
  function prices() {
    for (const action of a) {
      if (expansion) action.expansion = expansion
      if (extra) action.extra = true
      if (loss) {
        action.replacement = true
        if (!h.draft && n) {
          action.relief = true
          action.cost = action.cost.slice()
          action.cost[0] += 2
        }
      }
    }
    return a
  }
  const i = [t.at, ...w.near[t.at]].find(
    (i) => !lamp(s, i) && !unit(s, i) && !water(w.map[i]) && w.map[i] !== 2 && (i === t.at || !town(s, i))
  )
  if (!closed && t.port >= 0 && !blockaded(s, t) && !unit(s, t.port) && has(s, p, 0)) {
    a.push(act('train', t.at, t.port, 3, priceFor(3), { launch: true }))
    if (has(s, p, 24)) a.push(act('train', t.at, t.port, 9, priceFor(9), { launch: true }))
  }
  // One replacement Cutter off the slipway. The new ship in the
  // original berth must have been launched here this turn. No old
  // occupant, remote knowledge, warship or second free city slot.
  if (extra && h.slip && t.port >= 0 && has(s, p, 0) && !blockaded(s, t)) {
    const first = unit(s, t.port)
    if (first?.p === p && first.boat && first.born === s.round) {
      const vis = sight(s, p),
        open = w.near[t.port].find(
          (j) => vis.has(j) && water(w.map[j]) && !port(s, j) && !s.works[j] && !unit(s, j)
        )
      if (open != null) a.push(act('train', t.at, open, 3, [4, 4, 0, 0], { launch: true, slip: true }))
    }
  }
  if (i === undefined || (closed && i !== t.at)) return prices()
  const gift = cityGift(s, t)
  for (const k of closed ? [1] : [4, 0, 1, 2, 5, 6, 7, 8]) {
    if (unlock[k] != null && !has(s, p, unlock[k])) continue
    // A stranded realm can always field one steward.
    const ration = supplied(s, t) && k !== 4
    const cost = priceFor(k)
    if (ration) cost[1]--
    const boon = k !== 4 && gift ? gift[0] : null
    if (boon && clan(s, p) === 2) cost[0]--
    // Trade only to recover a realm with no fighting crew. No invisible fee.
    let barter = false
    if (k === 0 && s.style === 'dominion' && army(s, p).every((u) => u.patrol != null || kind(s, u) === 4)) {
      const bank = s.sides[p].stock
      for (const j of [0, 1])
        if (bank[j] < cost[j] && bank[1 - j] >= cost[1 - j] + 3 * (cost[j] - bank[j])) {
          cost[1 - j] += 3 * (cost[j] - bank[j])
          cost[j] = bank[j]
          barter = true
        }
    }
    a.push(
      act('train', t.at, i, k, k === 4 && !regular(s, p) ? no : cost, {
        ration,
        barter,
        ...(closed ? { reliefGuard: true } : {}),
        ...(boon ? { boon } : {}),
      })
    )
  }
  return prices()
}
module.exports = { city, casualty, vacancies, regular, trainingSupply, townSupply }
