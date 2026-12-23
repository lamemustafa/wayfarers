const { unit, points, kind } = require('./pieces.cjs')
const { W, S, water } = require('./geography.cjs')
// A public constellation. Do not replace any town, spawn, monument, or starting resource.
const wake = (s) => s.style === 'wake'

const lamp = (s, i) => s.lights?.find((t) => t.at === i)

const lit = (s, b, p) => b.p === p && !s.sides[p].dead && (!unit(s, b.at) || unit(s, b.at).p === p)

const working = (s, p) => s.lights?.filter((b) => lit(s, b, p)) || []

const cityBuilt = (s, p) => s.towns.some((t) => t.p === p && t.lvl >= 2)

const crowned = (s, p) => s.towns.some((t) => t.p === p && t.lvl >= 2 && t.perk)

const callLimit = (s, p) => Infinity

const calls = (s, p) => (wake(s) ? s.sides[p].calls.length : 0)

const available = (s, u) => true

const stellar = (s, p) => (wake(s) ? working(s, p).length * 4 : 0)

const breeze = (s, p) => working(s, p).filter((t) => t.kind === 2)

const hasHearth = (s, p, i) => wake(s) && working(s, p).some((t) => t.kind === 1 && W(s).dist(t.at, i) <= 1)

const raceValue = (s, p) => points(s, p) + stellar(s, p)

function lightSites(w) {
  const rand = S.rng(w.seed + 523789),
    names = [
      'Wren',
      'Opal',
      'Sundial',
      'Mica',
      'Rook',
      'Fable',
      'Drift',
      'Morrow',
      'Pearl',
      'Flint',
      'Solace',
      'Kite',
    ]
  const safe = new Set([...w.homes, ...w.spawns, ...w.keepers, ...w.bays, ...w.sites.map((t) => t.at)])
  const wet = new Set([0])
  for (const i of wet) for (const j of w.near[i]) if (water(w.map[j])) wet.add(j)
  const pool = w.C.filter(
    ({ i }) => !safe.has(i) && [0, 1, 3, 7, 8].includes(w.map[i]) && w.homes.every((j) => w.dist(i, j) > 1)
  ).map(({ i }) => ({ i, sea: w.near[i].some((j) => wet.has(j)), luck: rand() }))
  const list = [],
    mid = Math.floor(w.n / 2)
  function place(anchor, range) {
    let best = -Infinity,
      winner
    for (const c of pool) {
      const i = c.i,
        d = w.dist(i, anchor),
        spacing = list.length ? Math.min(...list.map((j) => w.dist(j, i))) : 7
      if (!spacing) continue
      const score =
        Number(c.sea) * 8 -
        Math.abs(d - range) * 2.65 +
        Math.min(5, spacing) * 1.2 +
        c.luck * 4 -
        Math.max(0, 3 - spacing) * 28 -
        w.dist(mid, i) * 0.34 +
        (w.map[i] === 0 ? 0.8 : 0)
      if (score > best) {
        best = score
        winner = i
      }
    }
    if (winner !== undefined) list.push(winner)
  }
  const hands = [...w.homes.keys()].sort((a, b) => w.homes[a] - w.homes[b])
  for (const idx of hands) place(w.bays[idx], 3 + Math.floor(w.size / 2))
  for (let j = 0; j < 3; j++) place(mid, j === 0 ? 1 : 2 + w.size)
  return list
    .sort((a, b) => a - b)
    .map((at, j) => ({
      at,
      p: -1,
      kind: 0,
      name: names[(w.seed + j * 5) % names.length],
      first: [],
      flown: 0,
    }))
}

function remember(s, p, kind, i, extra = 0) {
  if (!wake(s)) return
  s.events.push([s.round, p, kind, i, extra])
}

function freeze(s) {
  if (!wake(s)) return
  s.frames.push({
    r: s.round,
    events: s.events.length,
    lights: s.lights.map((b) => (b.p >= 0 && lit(s, b, b.p) ? b.p : -1)),
    towns: s.towns.filter((t) => t.p >= 0).map((t) => [t.at, t.p, t.lvl]),
    units: s.units.map((u) => [u.at, u.p, kind(s, u)]),
    scores: s.sides.map((h, p) => [raceValue(s, p), working(s, p).length, Number(crowned(s, p))]),
  })
}
module.exports = {
  wake,
  available,
  working,
  breeze,
  lightSites,
  freeze,
  lit,
  lamp,
  crowned,
  remember,
  hasHearth,
  raceValue,
  cityBuilt,
  callLimit,
  calls,
  stellar,
}
