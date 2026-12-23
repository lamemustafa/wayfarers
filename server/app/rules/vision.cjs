const { W } = require('./geography.cjs')
const { isShip, mine, army, kind, has } = require('./pieces.cjs')
const { act } = require('./actions.cjs')
const { wake } = require('./lights.cjs')
const { speed, reach, skill, sentinel } = require('./skills.cjs')
const { grow } = require('./victory.cjs')
// A live lookout is tied to a real crew. Losing it also loses the view.
const lastWatch = (s) =>
  s.style === 'dominion' &&
  s.count >= 3 &&
  (s.sides.some((h) => h.dead) || s.round >= Math.ceil(W(s).limit * 0.75)) &&
  s.winner == null

// Six fixed wind bearings plus a watch overhead. The geography calculation
// touches coordinates only. A pending flight contains no future observations.
function signal(s, u, v = 0) {
  if (
    !lastWatch(s) ||
    !u ||
    u.patrol != null ||
    u.p !== s.turn ||
    u.done ||
    u.fast ||
    s.round < s.sides[u.p].kiteReady ||
    s.sides[u.p].raised ||
    !s.units.includes(u) ||
    !Number.isInteger(v) ||
    v < 0 ||
    v > 6
  )
    return
  const w = W(s),
    p = u.p,
    i = u.at,
    high = [2, 6].includes(w.map[i]) || isShip(s, u),
    range = high ? 7 : 6
  let aim = i
  if (v) {
    const reach = high ? 10 : 8
    for (let step = 0; step < reach; step++) {
      const { x, y } = w.C[aim],
        odd = y % 2
      const dx = [0, 1, odd, odd - 1, -1, odd - 1, odd][v],
        dy = [0, 0, 1, 1, 0, -1, -1][v]
      if (x + dx < 0 || x + dx >= w.w || y + dy < 0 || y + dy >= w.h) break
      aim += dy * w.w + dx
    }
    if (w.dist(i, aim) < 3) return
  }
  const count = w.disk(aim, range).reduce((n, j) => n + Number(!s.sides[p].seen[j]), 0)
  return act('signal', i, i, v, [0, 2, 0, 0], { range, count, aim })
}

function winds(s, u) {
  if (!lastWatch(s) || s.sides[s.turn].raised || s.round < s.sides[s.turn].kiteReady) return []
  const routes = []
  for (let v = 0; v <= 6; v++) {
    const a = signal(s, u, v)
    if (a) routes.push(a)
  }
  return routes
}

function sight(s, p) {
  if (s.broadcastMask) return new Set(s.broadcastMask)
  const w = W(s),
    seen = new Set()
  if (wake(s)) for (const t of s.lights) if (t.p === p) for (const i of w.disk(t.at, 2)) seen.add(i)
  for (const t of mine(s, p)) {
    for (const i of w.disk(t.at, Math.min(2, t.lvl + 1))) seen.add(i)
    if (t.port >= 0 && s.frontier) for (const i of w.disk(t.port, 1)) seen.add(i)
  }
  for (const u of army(s, p)) {
    const radius =
      Math.max(
        speed(s, u),
        reach(s, u),
        kind(s, u) === 7 ? 4 : 1,
        isShip(s, u)
          ? has(s, p, 12)
            ? 6
            : 3
          : u.r === 2
            ? has(s, p, 11) && (!u.moved || has(s, p, 23))
              ? 3
              : 2
            : u.r === 0
              ? 2
              : 1
      ) +
      Number(isShip(s, u) && has(s, p, 16)) +
      (w.map[u.at] === 2 ? 1 : 0) +
      Number(s.bonus[p] === 1) +
      2 * Number(skill(s, u) === 10 || sentinel(s, u))
    for (const i of w.disk(u.at, radius)) seen.add(i)
    if (u.sky) for (const i of w.disk(u.sky.aim, u.sky.range)) seen.add(i)
  }
  // Local animation must not open a hole in the clouds before a save.
  if (s.chart?.player === p) for (const i of seen) if (!s.chart.visible[i]) seen.delete(i)
  return seen
}

function survey(s, p) {
  const seen = sight(s, p),
    h = s.sides[p]
  for (const i of seen) h.seen[i] = 1
  h.reports = h.reports || {}
  for (const u of s.units) if (seen.has(u.at)) h.met[u.p] = true
  for (const t of s.towns) if (t.p >= 0 && seen.has(t.at)) h.met[t.p] = true
  for (const t of s.towns)
    if (seen.has(t.at) || t.p === p || h.reports[t.at]?.p === p)
      h.reports[t.at] = { ...t, plots: t.plots.slice(), types: t.types.slice(), deeds: t.deeds.slice() }
}

function mark(s, p, i, d) {
  const w = W(s),
    t = mine(s, p).sort((a, b) => w.dist(a.at, i) - w.dist(b.at, i))[0]
  if (!t || t.deeds.includes(d) || t.lvl === 3) return
  t.deeds.push(d)
  grow(t, 2)
  s.sides[p].news.push([t.name, d, t.grow])
  if (s.sides[p].news.length > 8) s.sides[p].news.shift()
}
module.exports = { survey, sight, signal, mark, lastWatch, winds }
