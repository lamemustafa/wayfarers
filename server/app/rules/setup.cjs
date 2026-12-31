const { S, peoples } = require('./geography.cjs')
const { roles } = require('./catalog.cjs')
const { clan, maxwall } = require('./pieces.cjs')
const { wake, lightSites, freeze } = require('./lights.cjs')
const { survey } = require('./vision.cjs')
function start(seed = 809, size = 1, land = 0, count = 2, cl = 0, first = 0, options = {}) {
  const config = setup(seed, size, land, count, cl, first, options)
  // Layout is an explicit choice for new solo games. Never upgrade a saved map by its seed.
  const varied = config.mode === 'solo' && config.roam && options.varied === true
  const inland = varied
    ? S.rng(seed + 45671 + land * 487 + size * 17)() < [0.42, 0.7, 0.32, 0.68, 0.47][land]
    : !!(config.roam && config.style === 'dominion' && [1, 3].includes(land))
  const w = S.shape(
    seed,
    size,
    land,
    count,
    config.chosen[0],
    config.chosen,
    config.roam,
    config.style === 'dominion',
    inland,
    varied
  )
  const s = {
    seed,
    size,
    land,
    count,
    ...config,
    crewSearch: true,
    // Never infer supply or siege rules when restoring an existing game or room.
    ...(config.style === 'dominion' ? { musterRule: 1, reliefRule: 1 } : {}),
    ...(config.style === 'dominion' && count >= 3 ? { portRoutes: 1 } : {}),
    ...(varied ? { startLayout: 1 } : {}),
    ...(inland ? { inland } : {}),
    frontier: config.style === 'dominion',
    settings: { seed, size, land, count, cl, first, options },
    charters: true,
    round: 1,
    turn: config.first,
    next: 0,
    towns: [],
    sides: [],
    units: [],
    works: {},
    cool: {},
    stamps: {},
    taken: {},
    pending: [],
    fires: {},
    volleys: [],
    winner: null,
    reason: '',
    last: [],
  }
  for (let p = 0; p < count; p++) {
    const c = s.chosen[p]
    s.sides.push({
      clan: c,
      gift: s.bonus[p],
      draft: 2,
      met: Array(count).fill(false),
      news: [],
      paid: [0, 0, 0, 0],
      stock: [8, 6, 1, 3],
      learned: 1 << c,
      study: false,
      seen: [],
      dead: false,
    })
    for (const r of [0, 4])
      s.units.push({
        at: r ? w.keepers[p] : w.spawns[p],
        p,
        id: s.next++,
        r,
        hp: roles[r][1],
        xp: 0,
        rank: 0,
        ward: 0,
        might: 0,
        boat: false,
        moved: false,
        done: false,
      })
  }
  s.towns = w.sites.map(({ at, home, name }) => {
    const t = {
      at,
      p: home,
      home,
      name: home < 0 ? name : peoples[clan(s, home)][5],
      lvl: 0,
      grow: 0,
      types: [],
      port: -1,
      perk: 0,
      used: false,
      wall: 0,
      plots: [],
      deeds: [],
    }
    if (home >= 0) t.wall = maxwall(t)
    return t
  })
  if (wake(s)) {
    s.lights = lightSites(w)
    s.frames = []
    s.events = []
    s.limit = [16, 19, 22, 26, 30][size]
    for (const side of s.sides) side.calls = []
    freeze(s)
    s.frames[0].r = 0
  }
  for (let p = 0; p < count; p++) survey(s, p)
  return s
}

function setup(seed = 809, size = 1, land = 0, count = 2, cl = 0, first = 0, options = {}) {
  const r = S.rng(seed + 3883),
    draw = (n) => Math.floor(r() * n),
    pick = (a) => a.splice(draw(a.length), 1)[0]
  const available = [0, 1, 2, 3],
    chosen = []
  for (let p = 0; p < count; p++) {
    const q = p ? options.rival : cl
    const c =
      p < 2 && available.includes(q) && !(p === 0 && options.shufflePeople)
        ? q
        : options.roam || (p === 0 && options.shufflePeople)
          ? pick(available)
          : available.includes((cl + p) % 4)
            ? (cl + p) % 4
            : available[0]
    chosen.push(c)
    if (available.includes(c)) available.splice(available.indexOf(c), 1)
  }
  // A shared lobby settles all four choices before the world is built.
  // Retain the old random draw sequence for gifts and initiative.
  const seats = options.mode === 'room' && options.tribes
  if (
    Array.isArray(seats) &&
    seats.length === count &&
    new Set(seats).size === count &&
    seats.every((c) => Number.isInteger(c) && c >= 0 && c < 4)
  )
    chosen.splice(0, count, ...seats)
  const extra = options.gift || 0,
    bonus = chosen.map((_, i) => (extra === 0 ? 0 : i === 0 && extra <= 4 ? extra : 1 + draw(4)))
  const humans =
    options.mode === 'watch'
      ? 0
      : options.mode === 'pass' || options.mode === 'room'
        ? Math.max(1, Math.min(count, options.humans || count))
        : 1
  return {
    humans,
    chosen,
    bonus,
    first: first < 0 ? draw(count) : first,
    style: options.style || 'crown',
    mode: options.mode || 'solo',
    roam: !!options.roam,
    limit: options.limit || S.sizes[size][4],
  }
}
module.exports = { setup, start }
