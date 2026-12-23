const { ascents, roles } = require('./catalog.cjs')
const { kind, clan, has, port, town, army, isShip } = require('./pieces.cjs')
const { water, W } = require('./geography.cjs')
const title = (s, u) =>
    u.patrol != null ? 'Town watch' : evolved(s, u) ? ascents[variant(s, u)][0] : roles[kind(s, u)][0],
  mod = (a, n) => ((a % n) + n) % n

const high = (k) => k === 2 || k === 7

const shore = (w, i) => water(w.map[i]) || w.near[i].some((j) => water(w.map[j]))

function native(s, u, i = u.at) {
  const w = W(s),
    k = w.map[i]
  switch (clan(s, u.p)) {
    case 0:
      return shore(w, i)
    case 1:
      return high(k)
    case 2:
      return k === 0 || k === 3
    case 3:
      return k === 1
  }
}

// Use -1 for untrained. variant() alone is also used to index untrained art.
const skill = (s, u) => (u && evolved(s, u) ? variant(s, u) : -1)

function signalMarch(s, u) {
  return (
    !u.boat &&
    s.units.some((v) => v.p === u.p && v !== u && skill(s, v) === 18 && W(s).dist(u.at, v.at) === 1)
  )
}

function sentinel(s, u) {
  const k = W(s).map[u.at]
  return skill(s, u) === 45 && (k === 6 || high(k) || native(s, u))
}

function marchSkill(s, u, i, steps, visible) {
  const key = skill(s, u),
    w = W(s),
    k = w.map[i],
    n = steps.length
  if (u.boat && !water(k) && u.r === 1 && u.evo && u.path === 3 && (n === 2 || (n === 3 && has(s, u.p, 32))))
    return 31
  if (n === 3 && key === 13 && clan(s, u.p) === 0 && water(k) && port(s, u.at)?.p === u.p) return key
  if (n === 3 && key === 17 && clan(s, u.p) === 3 && steps.slice(0, -1).some((j) => w.map[j] === 1))
    return key
  if (n !== 2) return -1
  if (key === 11 && w.near[i].some((x) => visible.has(x) && town(s, x))) return key
  if (
    (key === 13 && water(k)) ||
    (key === 15 && (high(k) || native(s, u, i))) ||
    (key === 16 && has(s, u.p, 37)) ||
    (key === 42 && (k === 0 || k === 3))
  )
    return key
  return -1
}

const spec = (s, u) => (evolved(s, u) ? (u.boat ? u.deckPath : u.path) || 0 : -1)

const variant = (s, u) => kind(s, u) + 10 * Math.max(0, spec(s, u))

const sig = (s, u) => spec(s, u) === 0

const melee = (k) => [0, 1, 5, 7].includes(k)

const formation = (s, u) =>
  army(s, u.p).some((e) => e !== u && e.patrol == null && W(s).dist(e.at, u.at) === 1)

const evolved = (s, u) => !!(isShip(s, u) ? u.storm : u.evo)

const speed = (s, u) =>
  u.patrol != null
    ? 2
    : Number(postRide(s, u)) +
      [
        2 + Number(has(s, u.p, 3)),
        1 + Number(has(s, u.p, 5)),
        1 + Number(has(s, u.p, 7)),
        3 + 2 * Number(has(s, u.p, 8)),
        1 + Number(has(s, u.p, 6)),
        2,
        1,
        3,
        2,
        4,
      ][kind(s, u)] +
      Number(!u.boat && u.r === 4 && sig(s, u)) +
      Number(spec(s, u) === 1) +
      Number(signalMarch(s, u))

const reach = (s, u) =>
  u.shownRange ??
  reachBase(s, u) +
    Number(
      (skill(s, u) === 12 && !u.moved && (high(W(s).map[u.at]) || native(s, u))) ||
        (skill(s, u) === 36 && shore(W(s), u.at))
    )

const reachBase = (s, u) =>
  u.r === 9
    ? 3 + Number(!u.moved && has(s, u.p, 36))
    : u.boat && sig(s, u)
      ? 3
      : kind(s, u) === 2 && has(s, u.p, 11) && (!u.moved || has(s, u.p, 23))
        ? 3
        : roles[kind(s, u)][4]

const postRide = (s, u) => !!(u.post && s.round === u.born + 1 && !isShip(s, u))

function rough(s, u, i) {
  return (skill(s, u) === 10 && native(s, u, i)) || (skill(s, u) === 15 && high(W(s).map[i]))
}
module.exports = {
  speed,
  reach,
  skill,
  sentinel,
  evolved,
  sig,
  rough,
  marchSkill,
  title,
  native,
  high,
  shore,
  spec,
  melee,
  formation,
  signalMarch,
  postRide,
  variant,
}
