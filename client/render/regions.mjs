import { Civic } from '../settlements/models.mjs'
import { Kin } from '../people/customs.mjs'
import { G, S, line, oval } from './brush.mjs'
import { paintState } from './state.mjs'
import { art } from './sprites.mjs'

// The country belongs to its original home, even after a siege.
// A last-known report is usable. Do not consult hidden towns or hidden units.

// A rival's attire can only reflect towns observed by this viewer.
function canDress(s, p) {
  // A stranger can see a uniform. Never infer a complete research tree from it.
  return (
    (paintState.watch || s.winner !== null || p === paintState.viewer) &&
    G.has(s, p, Kin.study(s, G.clan(s, p)))
  )
}
function livery(s, p, k, up) {
  return Kin.clothes(G.clan(s, p), k, up, paintState.levels[p] || 0, canDress(s, p))
}
function townKey(s, t) {
  return Civic.model(G.clan(s, t.p), t)
}
function regions(s, finished) {
  paintState.country = new Map()
  paintState.homelands = []
  for (const t of paintState.towns.values()) {
    if (
      !Number.isInteger(t.home) ||
      t.home < 0 ||
      t.chart ||
      (!finished && t.home !== paintState.viewer && !s.sides[paintState.viewer].met[t.home])
    )
      continue
    const clan = G.clan(s, t.home),
      p = paintState.world.C[t.at]
    const age = t.home === t.p ? t.lvl : 0
    paintState.homelands.push({ p, clan, age })
    for (const j of paintState.world.disk(t.at, 3)) {
      if (S.water(paintState.world.map[j]) || (!finished && !s.sides[paintState.viewer].seen[j])) continue
      const d = paintState.world.dist(t.at, j)
      if ((paintState.country.get(j)?.d ?? 4) <= d || (d === 3 && paintState.world.C[j].fl % 3)) continue
      paintState.country.set(j, { clan, d, age })
    }
  }
}
function harvestArt(cl, k, l) {
  if (k === 0) return 'trade' + (cl + (l > 1 ? 4 : 0))
  if (k === 1 || k === 3) return 'market' + ((k === 3 ? 8 : 0) + (l > 1 ? 4 : 0) + cl)
  if (k === 5) return 'craft' + (l > 1 ? 10 : 9)
  return [2, 7].includes(k) ? 'trade' + ((k === 2 ? 8 : 10) + Number(l > 1)) : null
}
function neighboursAtWork(s, i) {
  return paintState.world.near[i].filter(
    (j) =>
      paintState.towns.has(j) ||
      (paintState.work.has(j) &&
        (paintState.watch ||
          s.winner !== null ||
          paintState.work.get(j).p === paintState.viewer ||
          paintState.seen.has(j)))
  ).length
}
function fieldArt(s, i, k, t) {
  // An unobserved holding keeps the old terrain. Only the owner's ledger or
  // an observed work site can establish its level and economic role.
  const site = s.works[i]
  if (!site) return null
  if (k === 9 && site.project != null) return 'invention' + (8 + site.project)
  return harvestArt(G.clan(s, t.p), k, site.level)
}
function farms(v) {
  const { s } = v
  for (const c of paintState.tiles) {
    const i = c.i,
      t = paintState.work.get(i),
      k = paintState.world.map[i]
    if (
      !t ||
      t.p < 0 ||
      S.water(k) ||
      !s.works[i] ||
      (!paintState.watch && s.winner === null && t.p !== paintState.viewer && !paintState.seen.has(i))
    )
      continue
    // Continuous, low-contrast beds join neighboring working sites.
    // Never bridge a gap in production or merge two selections.
    const warm = k === 0 || k === 3,
      high = k === 2 || k === 7
    if (!high && !warm && k !== 1) continue
    const bed = warm ? '#c08c3044' : high ? '#68636044' : '#295b4b39'
    const rx = k === 0 ? 34 : 29
    oval(c.X, c.Y + 7, rx, rx * 0.56, bed)
    for (const j of paintState.world.near[i]) {
      if (
        j >= i ||
        paintState.world.map[j] !== k ||
        paintState.work.get(j)?.at !== t.at ||
        !s.works[j] ||
        (!paintState.watch && s.winner === null && t.p !== paintState.viewer && !paintState.seen.has(j))
      )
        continue
      const d = paintState.world.C[j]
      line(
        [
          [c.X, c.Y + 7],
          [d.X, d.Y + 7],
        ],
        bed,
        30
      )
    }
  }
}
function verges(c) {
  const { i, X: a, Y: b, fl } = c,
    o = paintState.country.get(i)
  if (
    !o ||
    o.d === 3 ||
    paintState.troops.has(i) ||
    paintState.work.has(i) ||
    paintState.harbors.has(i) ||
    paintState.scale < 0.77
  )
    return
  if (!paintState.towns.has(i) && (!o.d || [2, 6, 8].includes(paintState.world.map[i]))) return
  if (!paintState.towns.has(i) && o.age >= 1 && fl % 4 === 1) {
    if (
      !paintState.reach.has(i) &&
      paintState.world.near[i].filter(
        (j) => paintState.towns.has(j) || paintState.work.get(j)?.p === paintState.viewer
      ).length < 3
    )
      art('country' + (8 + o.clan), a + (fl % 2 ? 24 : -25), b + 15, 0.52 + Math.min(2, o.age) * 0.086)
    return
  }
  if (!paintState.towns.has(i) && fl % 3 !== 1) return
  const sign = fl % 2 ? 1 : -1
  if (paintState.towns.has(i)) {
    if (paintState.towns.get(i).home < 0) return
    art('habitat' + (12 + o.clan), a + 30, b + 15, 0.59)
    if (o.clan !== 2) art('habitat' + (12 + o.clan), a - 29, b + 19, 0.46)
  } else art('habitat' + (12 + o.clan), a + sign * 26, b + 17, 0.546)
}

export { canDress, farms, fieldArt, harvestArt, livery, neighboursAtWork, regions, townKey, verges }
