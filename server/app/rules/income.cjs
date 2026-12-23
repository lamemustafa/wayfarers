const { clan, has, mine, unit, town, port } = require('./pieces.cjs')
const { W, good } = require('./geography.cjs')
const { blockaded, peaceful, siege } = require('./settlements.cjs')
const { projects } = require('./catalog.cjs')
const { wake, lit, lamp } = require('./lights.cjs')
const { skill } = require('./skills.cjs')
function rate(s, p, k, l) {
  const bonus =
    (clan(s, p) === 3 && k === 1) ||
    (clan(s, p) === 1 && [2, 7].includes(k)) ||
    (clan(s, p) === 2 && [0, 3].includes(k))
  return (
    (l === 1 ? 1 : 2) + Number(bonus && l === 2) + Number(l === 2 && (k === 0 || k === 3) && has(s, p, 14))
  )
}

// An improvement belongs to the settlement that founded it. It follows conquest.
// A crew never needs to stay there. Occupation by an enemy interrupts the payment.
function ledger(s, p) {
  const w = W(s),
    out = [],
    total = [0, 0, 0, 0]
  for (const t of mine(s, p)) {
    const dock = t.port,
      free =
        !blockaded(s, t) &&
        (dock < 0 || !unit(s, dock) || unit(s, dock).p === p || peaceful(s, p, unit(s, dock).p))
    const distinct = new Set()
    function add(i, stock, amount, source, blocked, plus = 0) {
      const n = blocked ? 0 : amount + plus
      total[stock] += n
      out.push({ i, town: t.at, stock, n, source, blocked, plus })
    }
    for (const i of t.plots) {
      const site = s.works[i]
      if (!site || site.town !== t.at) continue
      const k = w.map[i],
        stock = good[k],
        blocked = !!unit(s, i) && unit(s, i).p !== p && !peaceful(s, p, unit(s, i).p)
      if (site.project != null) {
        if (site.project < 2)
          add(i, site.project === 1 ? 3 : 0, site.project === 1 ? 1 : 2, projects[site.project][0], blocked)
        continue
      }
      const plus = Number(!blocked && free && t.charter === 1 && !distinct.has(stock))
      if (!blocked) distinct.add(stock)
      add(i, stock, rate(s, p, k, site.level), industries[k][site.level - 1], blocked, plus)
      if (s.style === 'dominion' && k === 1 && clan(s, p) === 3 && !distinct.has(40) && !blocked) {
        add(i, 0, 1, 'Forest fruit', false)
        distinct.add(40)
      }
      if (s.style === 'dominion' && [2, 7].includes(k) && clan(s, p) === 1 && !distinct.has(41) && !blocked) {
        add(i, 3, 1, 'Stone records', false)
        distinct.add(41)
      }
    }
    if (dock >= 0) {
      add(dock, 1, 1, 'Port', !free)
      if (clan(s, p) === 0) add(dock, 0, 1, 'Pearl fleet', !free)
    }
  }
  if (wake(s)) {
    for (const b of s.lights)
      if (b.kind === 1 && b.p === p) {
        const blocked = !lit(s, b, p),
          n = blocked ? 0 : 1
        total[0] += n
        out.push({ i: b.at, town: w.homes[p], stock: 0, n, source: b.name + ' hearth', blocked, plus: 0 })
      }
  }
  let insight = 2
  for (const t of mine(s, p)) if (!siege(s, t)) insight += Number(t.lvl > 0) + 2 * Number(t.perk === 2)
  total[3] += Math.min(7, insight)
  return { total, out }
}

const income = (s, p) => ledger(s, p).total

const produce = ['Grain', 'Timber', 'Ore', 'Fruit', '', 'Fish', '', 'Stone']

const industries = [
  ['Farm', 'Windmill', 2, 10],
  ['Timber yard', 'Sawmill', 3, 11],
  ['Mine', 'Foundry', 1, 9],
  ['Fruit stand', 'Press', 2, 10],
  [],
  ['Fish rack', 'Smokehouse', 4, 8],
  [],
  ['Quarry', 'Foundry', 1, 9],
]

const raw = [4, 4, 2, 4, 0, 4, 0, 2],
  bonus = (s, u, k) =>
    (u.r === 4 ? 1 : 0) +
    (clan(s, u.p) === 3 && k === 1
      ? 2
      : clan(s, u.p) === 1 && (k === 7 || k === 2)
        ? 1
        : clan(s, u.p) === 2 && [0, 3].includes(k)
          ? 2
          : 0)

const harborNames = ['Port', 'Storehouse', 'Pilot station']

function supply(s, t) {
  return t.plots.filter((i) => s.works[i]?.town === t.at)
}

function yieldAt(s, u, i) {
  const k = W(s).map[i]
  if (lamp(s, i) || good[k] < 0 || town(s, i) || port(s, i) || s.works[i] || s.cool[i] > s.round) return 0
  return raw[k] + bonus(s, u, k) + 2 * Number(skill(s, u) === 42 && good[k] === 0)
}
module.exports = { supply, industries, yieldAt, ledger, rate, harborNames, produce, income }
