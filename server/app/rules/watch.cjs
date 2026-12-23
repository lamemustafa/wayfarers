const { W, water } = require('./geography.cjs')
const { sight } = require('./vision.cjs')
const { peaceful, siege } = require('./settlements.cjs')
const { unit, town, range } = require('./pieces.cjs')
const { act } = require('./actions.cjs')
const { travel } = require('./movement.cjs')
const { fight } = require('./combat.cjs')
// A missed delivery records a receipt, never a scout report. No unit,
// location of a hidden rival or current blockade is read to forecast a call.
function alarm(s, t, vis) {
  if (s.style !== 'dominion' || !t || t.p !== s.turn) return
  const w = W(s),
    h = s.sides[t.p],
    posts = t.plots.filter((i) => s.works[i]?.town === t.at)
  if (t.port >= 0) posts.push(t.port)
  if (!posts.length) return

  vis = vis || sight(s, t.p)
  const foes = s.units
    .filter(
      (v) => v.p !== t.p && !peaceful(s, t.p, v.p) && vis.has(v.at) && posts.some((i) => w.dist(i, v.at) <= 1)
    )
    .map((v) => v.at)
  // An unpaid cart is a reason to investigate fog, never a reason to
  // buy a patrol on visibly clear ground after regulars have won.
  const missed = (h.missed || []).filter(
    (i) => posts.includes(i) && (!vis.has(i) || foes.some((j) => w.dist(i, j) <= 1))
  )
  if (missed.length || foes.length) return { posts, missed, foes }
}

function watch(s, t, report = alarm(s, t)) {
  if (s.chart?.options && t && t.p === s.turn && s.winner === null) return s.chart.options.watch[t.at]
  if (
    !report ||
    s.style !== 'dominion' ||
    t.p !== s.turn ||
    s.winner !== null ||
    t.used ||
    s.sides[t.p].watchUsed ||
    siege(s, t) ||
    t.watchRound === s.round - 1
  )
    return
  const w = W(s),
    goals = report.foes.length ? report.foes : report.missed
  const dist = (i) => Math.min(...goals.map((k) => w.dist(k, i)))
  const places = [t.at, ...w.near[t.at]].filter(
    (i) => !unit(s, i) && !water(w.map[i]) && ![2, 6].includes(w.map[i]) && (i === t.at || !town(s, i))
  )
  const j = places.sort((a, b) => dist(a) - dist(b))[0]
  if (j != null) return act('watch', t.at, j, 1, [2, 1, 0, 0])
}

function patrolOrders(s, u) {
  if (u.done) return []
  const w = W(s),
    t = town(s, u.patrol),
    r = alarm(s, t),
    ops = []
  if (!r) return ops
  if (!u.moved)
    for (const a of travel(s, u)) {
      if (
        a.guided ||
        a.path.length > 2 ||
        a.path.some(
          (i) => water(w.map[i]) || w.map[i] === 6 || (town(s, i) && i !== t.at) || w.dist(i, t.at) > range(t)
        )
      )
        continue
      if (!r.posts.some((i) => w.dist(a.j, i) <= 1)) continue
      ops.push({ ...a, stride: true, stop: false })
    }
  for (const i of r.foes) {
    if (w.dist(i, u.at) !== 1 || (town(s, i) && town(s, i).p !== u.p)) continue
    const hit = fight(s, u, i)
    if (hit) ops.push({ ...hit, advance: false })
  }
  return ops
}
module.exports = { patrolOrders, watch, alarm }
