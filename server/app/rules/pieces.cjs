const { roles, worth } = require('./catalog.cjs')
const { W } = require('./geography.cjs')
const tiers = ['Hamlet', 'Town', 'City', 'Beacon'],
  no = [0, 0, 0, 0],
  range = (t) => 2 + t.lvl,
  hp = (u) => roles[u.r][1] + (u.ward || 0) * 3 + (u.r === 1 && u.evo && !u.path ? 3 : 0),
  maxwall = (t) => 5 + 2 * t.lvl + (t.home >= 0 ? 2 : 0) + (t.perk === 1 ? 5 : 0) + (t.lvl === 3 ? 2 : 0)

const unit = (s, i) => s.units.find((u) => u.at === i),
  town = (s, i) => s.towns.find((t) => t.at === i),
  port = (s, i) => s.towns.find((t) => t.p >= 0 && t.port === i && i >= 0)

const mine = (s, p = s.turn) => s.towns.filter((t) => t.p === p),
  army = (s, p = s.turn) => s.units.filter((u) => u.p === p)

const has = (s, p, j) => (j < 31 ? !!(s.sides[p].learned & (1 << j)) : !!s.sides[p].extra?.includes(j)),
  clan = (s, p) => s.sides[p].clan

const isShip = (s, u) => !!u.boat,
  kind = (s, u) => (isShip(s, u) && u.r !== 9 ? 3 : u.r)

const points = (s, p) =>
  mine(s, p).reduce(
    (n, t) => n + worth[t.lvl] + Number(t.port >= 0) + Number(t.home >= 0 && t.home !== p) * 2,
    0
  ) + army(s, p).reduce((n, u) => n + (W(s).map[u.at] === 6 ? 3 : 0), 0)

const loc = (s, p, i) => {
  const w = W(s)
  let d = Infinity,
    b = null
  for (const t of s.towns) {
    const known = t.p === p ? t : s.sides[p].reports?.[t.at]
    if (!known || known.p < 0) continue
    const k = w.dist(t.at, i)
    if (k > range(known)) continue
    if (k < d || (k === d && t.p === p)) {
      d = k
      b = t
    }
  }
  return b?.p === p ? b : undefined
}
module.exports = {
  kind,
  unit,
  points,
  mine,
  no,
  clan,
  maxwall,
  isShip,
  army,
  has,
  port,
  town,
  loc,
  range,
  hp,
  tiers,
}
