import { Coast } from './coast.mjs'
import { G } from './brush.mjs'
import { paintState } from './state.mjs'
import { regions } from './regions.mjs'
import { linkSites } from './roads.mjs'

function prepare(s, viewer = 0, full = false, study = null) {
  paintState.viewer = viewer
  paintState.watch = full
  const world = G.W(s)
  if (paintState.world !== world) {
    if (paintState.coast) Coast.dispose(paintState.coast)
    paintState.world = world
    paintState.coast = Coast.make(paintState.world)
    paintState.streetCache.clear()
    paintState.stamp = ''
  }
  paintState.seen = G.sight(s, paintState.viewer)
  paintState.production = new Map()
  for (const o of G.ledger(s, paintState.viewer).out) {
    if (!paintState.production.has(o.i)) paintState.production.set(o.i, o)
    else paintState.production.get(o.i).second = o
  }
  let st = paintState.world.key + paintState.viewer + '/' + s.sides[paintState.viewer].seen.join('.')
  if (paintState.stamp !== st) {
    paintState.stamp = st
    paintState.fogBox = null
  }
  const finished = paintState.watch || s.winner !== null
  paintState.towns = new Map(
    s.towns
      .map((t) => [
        t.at,
        finished || paintState.seen.has(t.at) ? t : s.sides[paintState.viewer].reports[t.at],
      ])
      .filter(([i, t]) => t)
  )
  if (study && paintState.towns.get(study.at)?.p === paintState.viewer) paintState.towns.set(study.at, study)
  paintState.levels = s.sides.map(() => 0)
  for (const t of paintState.towns.values())
    if (t.p >= 0 && !t.chart) paintState.levels[t.p] = Math.max(paintState.levels[t.p], t.lvl || 0)
  paintState.troops = new Map(
    s.units.filter((u) => finished || paintState.seen.has(u.at)).map((u) => [u.at, u])
  )
  if (study) paintState.troops.delete(study.at)
  paintState.harbors = new Map()
  paintState.work = new Map()
  for (const t of paintState.towns.values()) {
    for (const i of t.plots) paintState.work.set(i, t)
    if (t.port >= 0) paintState.harbors.set(t.port, t)
  }
  regions(s, finished)
  paintState.cells = paintState.world.C.filter((c) => finished || s.sides[paintState.viewer].seen[c.i])
  linkSites(s, finished)
}

export { prepare }
