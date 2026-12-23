const { unit, has, mine, clan } = require('./pieces.cjs')
const { wake } = require('./lights.cjs')
const { W } = require('./geography.cjs')
const { tech } = require('./catalog.cjs')
const { skill } = require('./skills.cjs')
const onDuty = (s, t, i) => !unit(s, i) || unit(s, i).p === t.p

const district = (s, t, k) => t.plots.filter((i) => s.works[i]?.project === k && onDuty(s, t, i))

const beds = (s, t) =>
  1 +
  t.lvl +
  Number(t.perk === 1) +
  (s.style === 'dominion'
    ? Number(t.port >= 0) +
      Number(!!t.charter) +
      Number(!!t.perk) +
      2 * (district(s, t, 2).length + district(s, t, 3).length + Number(t.lvl >= 2 && has(s, t.p, 38)))
    : 0)

const cap = (s, p = s.turn) =>
  Math.min(
    wake(s) ? 6 : s.style === 'dominion' ? Infinity : 11,
    3 + mine(s, p).reduce((n, t) => n + beds(s, t), 0)
  )

const reserve = (s, p) =>
  Math.min(6, 2 + mine(s, p).reduce((n, t) => n + Number(t.lvl >= 2) + Number(t.perk === 1), 0))

const pairKey = (a, b) => Math.min(a, b) + '-' + Math.max(a, b)

function peaceful(s, p, q) {
  if (p === q || p < 0 || q < 0 || p == null || q == null) return false
  if (s.round <= s.quiet) return true
  const deal = s.pacts?.[pairKey(p, q)]
  return !!deal && s.round >= deal.from && s.round <= deal.until
}

const blockaded = (s, t) =>
  t.port >= 0 &&
  s.units.some((u) => u.p !== t.p && !peaceful(s, t.p, u.p) && u.r === 9 && W(s).dist(t.port, u.at) <= 1)

const burden = (s, p, j) =>
  s.style === 'dominion'
    ? Math.max(
        0,
        (mine(s, p).length - 1) * (tech[j][1] >= 9 ? 2 : 1) -
          mine(s, p).reduce((n, t) => n + district(s, t, 1).length, 0)
      )
    : 0

const price = (s, p, j) => tech[j][1] + burden(s, p, j)

const siege = (s, t) =>
  s.units.some((u) => u.p !== t.p && !peaceful(s, t.p, u.p) && W(s).dist(u.at, t.at) === 1)

const legacies = [
  ['Tide pilots', 'Port', 'With Nets, new land soldiers can board a Cutter from any open shore.'],
  ['Iron watch', 'Mine or quarry', 'New land soldiers start with 1 extra battle XP.'],
  ['Bread ovens', 'Farm or fruit stand', 'Train a land soldier for 1 less food.'],
  ['Forest post', 'Timber yard', 'New land soldiers move 1 extra step on their first active turn.'],
]

function cityGift(s, t) {
  if (s.style !== 'dominion' || !t || t.p < 0 || t.lvl < 2) return
  const cl = clan(s, t.p),
    w = W(s)
  if (!cl) return t.port >= 0 && onDuty(s, t, t.port) && !blockaded(s, t) ? legacies[cl] : null
  const tiles = [[], [2, 7], [0, 3], [1]][cl]
  if (
    t.plots.some(
      (i) =>
        tiles.includes(w.map[i]) &&
        onDuty(s, t, i) &&
        s.works[i]?.town === t.at &&
        s.works[i].level &&
        s.works[i].project == null
    )
  )
    return legacies[cl]
}

// The first two colonies pay only the base fare. Extra settlements need provisions.
function fare(s, p, u) {
  const extra = Math.max(0, mine(s, p).length - 2)
  const cut = Number(s.bonus[p] === 3) + 2 * Number(skill(s, u) === 40),
    discount = Number(has(s, p, 38))
  return has(s, p, 6)
    ? [Math.max(0, 2 + extra - cut), 1 + extra - discount, 0, 0]
    : [3 + 2 * extra - cut, 3 + extra - discount, 0, 0]
}
module.exports = {
  blockaded,
  peaceful,
  siege,
  onDuty,
  price,
  reserve,
  cap,
  cityGift,
  district,
  fare,
  pairKey,
  legacies,
  beds,
  burden,
}
