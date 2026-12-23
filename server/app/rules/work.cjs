const { unit, has, town, loc, maxwall, no, port, mine, clan } = require('./pieces.cjs')
const { W, good } = require('./geography.cjs')
const { lamp } = require('./lights.cjs')
const { act } = require('./actions.cjs')
const { evolution } = require('./research.cjs')
const { skill, sig } = require('./skills.cjs')
const { pilotOptions } = require('./movement.cjs')
const { supply, industries, yieldAt } = require('./income.cjs')
const { projects } = require('./catalog.cjs')
const { reserve } = require('./settlements.cjs')
// The worker is mandatory for initial harvest, investment and upgrades.
const laborKeys = [
  'project',
  'gather',
  'build',
  'upgrade',
  'port',
  'repair',
  'perk',
  'salvage',
  'charter',
  'evolve',
  'light',
]

const rooted = (s, u) =>
  u &&
  s.units.includes(u) &&
  unit(s, u.at) === u &&
  u.p === s.turn &&
  !u.done &&
  (!u.fast || u.piloted || (u.boat && has(s, u.p, 4) && W(s).map[u.at] === 5))

function tasks(s, u) {
  if (u?.patrol != null) return []
  if (!rooted(s, u) || s.winner !== null) return []
  const w = W(s),
    p = u.p,
    i = u.at,
    k = w.map[i],
    center = town(s, i),
    site = s.works[i],
    t = site ? town(s, site.town) : loc(s, p, i),
    a = []
  const b = lamp(s, i)
  if (b && b.p !== p && !u.fast) {
    const bonus = !b.first.includes(p) ? 2 : 0
    return [
      act('light', i, i, 1, [0, 2, 0, 0], { name: b.name, bonus, was: b.p }),
      act('light', i, i, 2, [0, 0, 1, 0], { name: b.name, bonus: 0, was: b.p }),
    ]
  }
  if (b) return []
  for (let l = 0; l < 5; l++) {
    const upgrade = evolution(s, u, l)
    if (upgrade) a.push(upgrade)
  }
  if (center) {
    if (center.p !== p) return []
    if (center.lvl >= 2 && !center.perk) for (let v = 1; v <= 2; v++) a.push(act('perk', i, i, v))
    if (center.wall < maxwall(center))
      a.push(
        act('repair', i, i, 0, skill(s, u) === 24 ? no : [0, 2, 1, 0], {
          restore: Math.min(maxwall(center) - center.wall, skill(s, u) === 4 ? 8 : 5),
        })
      )
    return a
  }
  if (k === 8 && !s.taken[i]) return [...a, act('salvage', i, i, 0, no, { growth: 0 })]
  if (port(s, i)) {
    const quay = port(s, i)
    if (s.charters && quay.p === p && quay.lvl > 0 && !quay.charter && !u.fast) {
      const landings = pilotOptions(s, u)
      a.push(act('charter', i, i, 1, no, { town: quay.at, sites: supply(s, quay).length }))
      if (landings.length) a.push(act('charter', i, i, 2, no, { town: quay.at, landings }))
    }
    return a
  }
  if (k === 9 && t && t.p === p && !site && !u.fast)
    projects.forEach(([name, tech, cost, growth], v) => {
      if (
        has(s, p, tech) &&
        (v !== 3 || !mine(s, p).some((b) => b.plots.some((j) => s.works[j]?.project === 3)))
      )
        a.push(
          act(
            'project',
            i,
            i,
            v,
            skill(s, u) === 47 ? cost.map((n, j) => (j === 1 ? Math.max(0, n - 2) : n)) : cost,
            { town: t.at, growth: growth + Number(skill(s, u) === 47), tile: k }
          )
        )
    })
  if (good[k] < 0) return a
  const level = site?.level || 0,
    industry = industries[k],
    amount = yieldAt(s, u, i),
    claim = t?.at ?? -1
  const growth =
      t && t.lvl < 3 && !s.stamps[i] ? (!t.types.includes(k) ? 2 + Number(skill(s, u) === 14) : 1) : 0,
    base = { town: claim, tile: k, stock: good[k], growth, level }
  if (amount > 0)
    a.push(
      act('gather', i, i, level, no, {
        ...base,
        amount,
        ...(growth === 3 && clan(s, p) === 2 && [0, 3].includes(k) ? { insight: 1 } : {}),
        piloted: !!u.piloted,
      })
    )
  if (!t || t.p !== p || u.fast) return a
  if (!site && k === 5 && w.dist(t.at, i) <= 2 && has(s, p, 0) && t.port < 0)
    a.push(
      act('port', i, i, 0, [0, skill(s, u) === 34 ? 1 : clan(s, p) === 0 ? 2 : 4, 0, 0], {
        ...base,
        growth: 1,
      })
    )
  if (level < 2 && has(s, p, industry[2 + level])) {
    const firstCrop = has(s, p, 18) && [0, 3].includes(k) && !t.plots.some((i) => [0, 3].includes(w.map[i]))
    const baseCost =
      firstCrop || (k === 5 && skill(s, u) === 34) || (sig(s, u) && u.r === 4 && !u.boat)
        ? 0
        : 2 - Number(s.bonus[p] === 2)
    const cost = level ? [2, 3, 1, 0] : good[k] === 1 ? [baseCost, 0, 0, 0] : [0, baseCost, 0, 0]
    a.push(
      act(level ? 'upgrade' : 'build', i, i, level + 1, cost, {
        ...base,
        enlist: firstCrop && t.home === -1 && s.sides[p].draft < reserve(s, p),
        growth: t.lvl < 3 ? 1 : 0,
      })
    )
  }
  return a
}
module.exports = { tasks, laborKeys, rooted }
