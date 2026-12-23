import { Civic } from '../settlements/models.mjs'
import { G, cream, deep, glyph, gold, ink, line, oval, shade } from './brush.mjs'
import { paintState } from './state.mjs'
import { canDress, fieldArt, livery, neighboursAtWork, townKey, verges } from './regions.mjs'
import { art, coldPlates, color } from './sprites.mjs'
import { localLife } from './settlements.mjs'

function drawOrder(v) {
  const q = v.lesson
  if (!q || v.study || v.aim || !paintState.seen.has(q.i) || !paintState.seen.has(q.j)) return
  const a = paintState.world.C[q.i],
    b = paintState.world.C[q.j],
    r = 1 / paintState.scale
  // Only the piece that gains an order gets a rim. A proposed path only
  // appears after the player asks for the preview.
  paintState.context.save()
  paintState.context.lineJoin = 'round'
  shade(a.X, a.Y, null, '#073c38', 5.8 * r)
  shade(a.X, a.Y, null, '#ffdc71', 3 * r)
  if (q.confirm) {
    if (q.i !== q.j) {
      shade(b.X, b.Y, '#ffdf6735', '#16483e', 7 * r)
      shade(b.X, b.Y, null, '#fff1a4', 4 * r)
      const pts = [q.i, ...(q.path || [q.j])].map((i) => [paintState.world.C[i].X, paintState.world.C[i].Y])
      paintState.context.setLineDash([7 * r, 6 * r])
      line(pts, '#15493b', 5 * r)
      line(pts, '#ffe077', 2.8 * r)
      paintState.context.setLineDash([])
    }
    if (q.k === 'train') {
      // A free town deploys at its centre. Leave the moving household and
      // construction control on the quay clear of the recruitment marker.
      const y = b.Y + (q.i === q.j ? 0 : 7)
      oval(b.X, y, 14 * r, 14 * r, deep, gold, 2 * r)
      glyph('plus', b.X, y, 19 * r, cream)
    }
  }
  paintState.context.restore()
}

function body(v, c) {
  const { s } = v,
    { i, X: a, Y: b, fl } = c,
    k = paintState.world.map[i],
    t = paintState.towns.get(i),
    port = paintState.harbors.get(i),
    u = paintState.troops.get(i)
  const occupied = !!u,
    di = occupied ? -17 : 0,
    dj = occupied ? -9 : 0,
    g = occupied ? 0.648 : 1
  const light = G.lamp(s, i),
    region = paintState.country.get(i)?.clan,
    frozen = region === 1 || (region == null && paintState.world.land === 1)
  if (!light) verges(c)
  if (light) {
    const owner = paintState.watch || s.winner !== null || paintState.seen.has(i) ? light.p : -1
    art('lights' + (owner < 0 ? i % 4 : light.kind * 4 + G.clan(s, owner)), a + di, b + dj + 28 * g, g * 1.18)
  } else if (t) {
    const townArt = t.p === -1 && frozen ? coldPlates : art
    if (t.p < 0) townArt('shore' + ((fl + i) % 3), a + di, b + dj + 11 * g, g * 0.98)
    else {
      const age = Civic.phase(t),
        crowded = neighboursAtWork(s, i) >= 3,
        cl = G.clan(s, t.p)
      const size =
        (age < 2 ? 1.118 : age < 4 ? 0.995 : 0.947) *
        (crowded ? 0.934 : 1) *
        (occupied ? (age >= 4 ? 0.694 : 0.74) : 1)
      const homeX = a + (occupied ? -21 : 0),
        homeY = b + (occupied ? -2 : age >= 4 ? 17 : 14)
      townArt(townKey(s, t), homeX, homeY, size)
      if (
        !t.chart &&
        t.home === t.p &&
        paintState.scale > 0.6 &&
        (paintState.seen.has(i) || paintState.watch || s.winner !== null)
      ) {
        paintState.seasons.push({
          i,
          cl,
          a: homeX,
          b: homeY,
          z: size,
          l: t.lvl,
          trained: canDress(s, t.p),
          full: !!(t.p === paintState.viewer && G.cityGift(s, t)),
        })
      }
      localLife(v, c, t, occupied)
      if (
        t.lvl === 3 &&
        paintState.scale >= 0.64 &&
        !t.chart &&
        (paintState.watch || s.winner !== null || paintState.seen.has(i))
      ) {
        // Project each actual lantern socket into world space from its mesh sheet.
        const d = 170.21 * size
        paintState.beaconLights.push({
          cl,
          a: homeX - (20 / 180) * d,
          b: homeY + ([44, 25, 31, 45][cl] / 180 - 0.68125) * d,
          u: size,
          f: fl,
        })
      }
      if (
        cl === 2 &&
        !occupied &&
        !t.chart &&
        (paintState.watch || s.winner !== null || paintState.seen.has(i))
      )
        paintState.flowers.push([a, b, fl, t.grow])
      paintState.flags.push([a + di, b + dj - 18, t.p, fl])
      if (!v.study && !occupied && paintState.scale >= 0.63 && t.home === t.p) {
        paintState.context.save()
        paintState.context.translate(a + (age < 2 ? -29 : 32), b - 29)
        paintState.context.scale(
          Math.min(1.16, Math.max(0.62, 1 / paintState.scale)),
          Math.min(1.16, Math.max(0.62, 1 / paintState.scale))
        )
        oval(0, 0, 10.8, 10.8, color(s, t.p), cream, 1.5)
        glyph(['anchor', 'peak', 'food', 'wood'][cl], 0, 0, 15, cream, undefined, 2.2)
        paintState.context.restore()
      }
    }
  } else if (port) {
    art(
      port.charter
        ? 'harbor' + ((port.charter - 1) * 4 + G.clan(s, port.p))
        : 'town' + (12 + G.clan(s, port.p)),
      a + di,
      b + dj + 8 * g,
      g * (port.charter ? 1.07 : 0.95)
    )
  } else if (
    paintState.work.has(i) &&
    (paintState.watch ||
      s.winner !== null ||
      paintState.work.get(i).p === paintState.viewer ||
      paintState.seen.has(i))
  ) {
    const key = fieldArt(s, i, k, paintState.work.get(i))
    if (key) {
      const dense = neighboursAtWork(s, i)
      let factor = k === 9 ? 0.97 : k === 0 ? 0.974 : k === 2 ? 0.94 : k === 5 ? 0.91 : 1
      factor *= dense >= 4 ? 0.75 : dense >= 2 ? 0.825 : 0.934
      art(key, a + di - (occupied ? 4 : 0), b + dj + (k === 0 ? 9 : 13) * g, (occupied ? 0.72 : g) * factor)
    }
  } else if ((paintState.watch || s.winner !== null || paintState.seen.has(i)) && s.cool[i] > s.round) {
    if (k === 1 || k === 3) art('craft14', a + di, b + dj + 12, 0.87 * g)
    else if (k === 2 || k === 7) art('shore9', a + di, b + dj + 10, 0.78 * g)
    else if (k === 0) art('trades6', a + di, b + dj + 10, 0.71 * g)
  } else if (k === 1 && region != null) {
    const back =
      !occupied &&
      paintState.world.near[i].some(
        (j) => paintState.world.C[j].Y < b && (paintState.troops.has(j) || paintState.towns.has(j))
      )
    art(
      fl % 2 ? 'country' + (4 + region) : 'habitat' + region,
      a + di,
      b + dj + (back ? 20 : 13) * g,
      g * (0.91 + 0.032 * (fl % 5)) * (back ? 0.84 : 1)
    )
  } else if (k === 1 || k === 2 || k === 7) {
    const pic =
      k === 2
        ? 6 + (fl % 2)
        : k === 1
          ? paintState.world.land === 1 && fl % 4
            ? fl % 2
            : paintState.world.land === 2
              ? 2 + (fl % 4)
              : fl % 6
          : 8 + (fl % 2)
    const treeArt = frozen && k === 1 ? coldPlates : art
    if (k === 7 && region != null)
      art('country' + region, a + di, b + dj + 11 * g, g * (0.99 + 0.047 * (fl % 3)))
    else if (k === 7)
      (frozen ? coldPlates : art)(
        'shore' + (10 + (fl % 2)),
        a + di,
        b + dj + 10 * g,
        g * (0.96 + 0.033 * (fl % 4))
      )
    else
      treeArt(
        'woods' + (k === 1 && frozen ? fl % 2 : pic),
        a + di,
        b + dj + (k === 2 ? 20 : 13) * g,
        g * (k === 2 ? 0.794 + 0.031 * (fl % 5) : 0.819 + 0.016 * (fl % 6))
      )
    if (k === 2) art('trades7', a + di + 14 * g, b + dj + 16 * g, 0.38 * g)
  } else if (k === 3) {
    if (region != null) art('habitat' + (8 + region), a + di, b + dj + 9 * g, g * (0.98 + 0.025 * (fl % 5)))
    else
      (frozen ? coldPlates : art)(
        'shore' + (3 + (fl % 3)),
        a + di,
        b + dj + 10 * g,
        g * (0.87 + 0.024 * (fl % 7))
      )
  } else if (k === 6) {
    art('trades8', a + di, b + dj + 18 * g, g * 1.05)
    paintState.stones.push([a + di, b + dj - 23 * g])
  } else if (
    k === 8 &&
    (!s.taken[i] || (!paintState.watch && s.winner === null && !paintState.seen.has(i)))
  ) {
    art('trades15', a + di, b + dj + 12 * g, 0.83 * g)
    glyph('idea', a + di, b + dj - 28, 20, '#542c34', '#f0b5ff')
  } else if (k === 9) {
    art('invention' + (4 + (fl % 4)), a + di, b + dj + 1, 0.55 * g)
    if (
      !occupied &&
      G.loc(s, paintState.viewer, i) &&
      [26, 30, 33, 34].some((j) => G.has(s, paintState.viewer, j))
    )
      glyph('hammer', a + 12, b + 4, 18, ink, cream)
  } else if (k === 0) {
    const grain = frozen ? coldPlates : art
    const id = fl % 5 === 0 ? 7 : fl % 2 ? 6 : 8
    if (region != null && (paintState.country.get(i).d < 2 || fl % 3 !== 0)) {
      art(
        !occupied && (fl % 2 === 1 || paintState.country.get(i).age > 1)
          ? 'country' + (12 + region)
          : 'habitat' + (4 + region),
        a + (occupied ? -23 : (fl % 9) - 4),
        b + (occupied ? -10 : 4 + (fl % 6)),
        occupied ? 0.704 : 1.03 + 0.029 * (fl % 4)
      )
    } else
      grain(
        'shore' + (region == null ? id : 6),
        a + (occupied ? -23 : (fl % 11) - 5),
        b + (occupied ? -8 : 5 + (fl % 8)),
        occupied ? 0.56 : 0.88 + 0.026 * (fl % 6)
      )
  }
}
// Ground and all canopy silhouettes are complete before a riding figure is painted.
function piece(v, c) {
  const { i } = c,
    u = paintState.troops.get(i),
    { s } = v
  if (u && u.id !== v.motion?.id) {
    const at = actor(s, i, u)
    if (G.isShip(s, u)) paintState.ships.push([u, at])
    else {
      const radius = (G.kind(s, u) === 0 ? 29 : 22) * at.k,
        ground = at.y - 1
      oval(at.x, ground, radius * 1.1, radius * 0.42, '#27170724')
      oval(at.x, ground, radius * 0.79, radius * 0.26, '#321b103e')
      art(at.key, at.x, at.y, at.k)
    }
  }
}
function actor(s, i, u) {
  let c = paintState.world.C[i],
    r = G.kind(s, u),
    shared =
      !!G.lamp(s, i) ||
      paintState.towns.has(i) ||
      paintState.harbors.has(i) ||
      paintState.work.has(i) ||
      (u.r === 4 && !u.boat && ![0, 5].includes(paintState.world.map[i]))
  return {
    key:
      livery(s, u.p, r, G.evolved(s, u)) ||
      (r === 9
        ? 'invention' + G.clan(s, u.p)
        : r >= 5
          ? 'battalion' + (4 * G.clan(s, u.p) + r - 5)
          : r === 4
            ? (u.evo ? 'summits' : 'craft') + ((u.evo ? 4 : 0) + G.clan(s, u.p))
            : (G.evolved(s, u) ? 'guild' : 'fleet') + (4 * G.clan(s, u.p) + r)),
    x: c.X + (paintState.towns.has(i) ? 22 : shared ? 18 : 0),
    y:
      c.Y +
      (paintState.towns.has(i) ? 10 : shared ? 9 : 0) +
      (r === 0 ? 21 : r === 3 || r === 9 ? 15 : 16) * (shared ? 0.84 : 1),
    k:
      (r === 0 ? 0.693 : r === 3 ? 0.92 : r === 4 ? 0.84 : r === 9 ? 0.89 : 0.765) *
      (paintState.towns.has(i) ? 0.916 : shared ? 0.852 : 1),
  }
}

export { actor, body, drawOrder, piece }
