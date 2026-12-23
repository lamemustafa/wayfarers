const { W, water } = require('./geography.cjs')
const { town, isShip, mine, range, unit, clan, has, no, maxwall } = require('./pieces.cjs')
const { act } = require('./actions.cjs')
const { rough, skill } = require('./skills.cjs')
// Work routes are projected from the same known settlement for play and paint.
// Never inspect the terrain behind an unseen step or route a civilian road through a peak.
function links(s, t, known = (i) => !!s.sides[t.p].seen[i], permitted = known) {
  const w = W(s),
    lines = [],
    used = new Set()
  if (!t || t.p < 0 || !known(t.at)) return lines
  for (const dst of [...t.plots, t.port]) {
    if (dst < 0 || !known(dst) || !permitted(dst)) continue
    const dock = dst === t.port
    if (!dock && water(w.map[dst])) continue
    const steps = w.dist(t.at, dst),
      q = [[t.at, []]],
      checked = new Set([t.at])
    for (const [i, walk] of q) {
      if (i === dst) {
        let a = t.at
        for (const b of walk) {
          const id = a * w.n + b
          if (!used.has(id)) lines.push([a, b, t, dock && b === dst])
          used.add(id)
          a = b
        }
        break
      }
      for (const j of w.near[i]) {
        if (checked.has(j) || w.dist(j, dst) + walk.length >= steps || !known(j)) continue
        if (j !== dst && (water(w.map[j]) || town(s, j) || w.map[j] === 2)) continue
        checked.add(j)
        q.push([j, [...walk, j]])
      }
    }
  }
  return lines
}

function roads(s, u) {
  const from = u.at,
    w = W(s),
    starts = new Map()
  if (s.style !== 'dominion' || isShip(s, u) || water(w.map[from])) return starts
  for (const t of mine(s, u.p)) {
    if (!t.lvl || (!t.plots.length && t.port < 0) || w.dist(t.at, from) > range(t)) continue
    for (const [a, b, , dock] of links(s, t)) {
      if (!dock && (from === a || from === b)) starts.set(from === a ? b : a, t.at)
    }
  }
  return starts
}

// The first road edge costs no movement. Two steps keep the order.
// A second search adds legal alternatives without displacing a class's better move.
function useRoad(s, u, base, visible, threat, out) {
  const w = W(s),
    start = u.at,
    first = roads(s, u)
  if (!first.size) return
  const p = u.p,
    visited = new Set([start]),
    q = [[start, []]],
    old = new Map(out.map((a) => [a.j, a]))
  for (const [x, path] of q) {
    for (const i of w.near[x]) {
      if ((!path.length && !first.has(i)) || visited.has(i) || !visible.has(i)) continue
      const tile = w.map[i],
        t = town(s, i)
      if (
        water(tile) ||
        unit(s, i) ||
        (t && t.p >= 0 && t.p !== p) ||
        (tile === 2 && clan(s, p) !== 1 && !has(s, p, 5))
      )
        continue
      visited.add(i)
      const steps = path.concat(i),
        n = steps.length,
        keep = n === 2,
        prior = old.get(i)
      if (n > 1 && (!prior || (prior.stop && keep) || (prior.guided && n <= prior.path.length))) {
        const a = act('go', start, i, 0, no, {
          path: steps,
          road: true,
          via: first.get(steps[0]),
          homeStride: false,
          board: false,
          land: false,
          wet: false,
          pilot: false,
          stride: keep,
          stop: !keep,
        })
        if (prior) out[out.indexOf(prior)] = a
        else out.push(a)
      }
      if (n >= base + 1 || (t && t.p !== p)) continue
      if (
        ((tile === 2 || tile === 7) &&
          !rough(s, u, i) &&
          !(clan(s, p) === 1 && [1, 5].includes(u.r)) &&
          !(u.r === 7 && has(s, p, 35))) ||
        (tile === 1 && !rough(s, u, i) && !((u.r === 0 && has(s, p, 3)) || u.r === 7)) ||
        (skill(s, u) !== 17 && !(u.r === 7 && has(s, p, 19)) && threat.some((e) => w.dist(e.at, i) === 1))
      )
        continue
      q.push([i, steps])
    }
  }
}

function watchPower(s, t) {
  if (s.style !== 'dominion' || !t || t.p < 0 || !t.lvl || t.wall !== maxwall(t)) return 0
  return t.lvl === 3 ? 2 : 1
}
module.exports = { useRoad, watchPower, links, roads }
