const { town, mine, points, maxwall, army } = require('./pieces.cjs')
const { good, W } = require('./geography.cjs')
const { worth } = require('./catalog.cjs')
const { wake, crowned, working } = require('./lights.cjs')
const tierAt = (n) => (n >= 12 ? 3 : n >= 7 ? 2 : n >= 3 ? 1 : 0)

const milestone = (t) => (t.lvl === 0 ? 3 : t.lvl === 1 ? 7 : t.lvl === 2 ? 12 : null)

function gains(s, a) {
  const t = town(s, a.town)
  if (!t || !a.growth) return null
  const variety =
    ['build', 'upgrade'].includes(a.k) &&
    !t.deeds.includes(3) &&
    new Set([...t.plots, a.j].map((j) => good[W(s).map[j]]).filter((k) => k >= 0)).size >= 2
  const next = Math.min(12, t.grow + a.growth + (variety ? 2 : 0)),
    level = tierAt(next)
  return { name: t.name, next, level, was: t.lvl, renown: worth[level] - worth[t.lvl], amount: next - t.grow }
}

function tally(s, p) {
  const places = mine(s, p),
    settlements = places.reduce((n, t) => n + worth[t.lvl], 0),
    ports = places.filter((t) => t.port >= 0).length
  const capitals = places.filter((t) => t.home >= 0 && t.home !== p).length,
    rocks = stones(s, p),
    total = points(s, p),
    eligible = claim(s, p),
    banked = s.pending.includes(p)
  const held = banked && eligible && ['crown', 'alignment'].includes(s.reason) ? 2 : banked ? 1 : 0
  return { settlements, ports, capitals, rocks, total, eligible, held }
}

function grow(t, n) {
  t.grow = Math.min(12, t.grow + n)
  const old = t.lvl,
    damage = Math.max(0, maxwall(t) - t.wall)
  t.lvl = tierAt(t.grow)
  if (t.lvl !== old) t.wall = maxwall(t) - (t.wall ? damage : 0)
}

const stones = (s, p) => army(s, p).filter((u) => W(s).map[u.at] === 6).length

const claim = (s, p) =>
  wake(s)
    ? !s.sides[p].dead && crowned(s, p) && working(s, p).length >= 3
    : s.style === 'crown' &&
      points(s, p) >= W(s).goal &&
      (stones(s, p) > 0 || mine(s, p).some((t) => t.home !== p && t.home >= 0))
module.exports = { claim, grow, tierAt, milestone, gains, tally, stones }
