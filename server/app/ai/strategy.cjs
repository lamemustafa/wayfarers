const { G, styles, S, rank } = require('./common.cjs')
const { campaign } = require('./orders.cjs')
// Operational planning is rebuilt per turn. Targets come from crew sight and persistent reports.
// Distances use uncharted cells as guesses. The final step is always a real legal order.
// Reassess before each Growth turn. The plan uses our chart and current sight only.
// No opponent stock, unrevealed home, hidden unit or persistent player history.
function posture(s, p = s.turn) {
  const h = s.sides[p],
    w = G.W(s),
    home = w.homes[p],
    d = w.dist,
    vis = G.sight(s, p)
  const towns = G.mine(s, p),
    us = G.army(s, p),
    fighters = us.filter((u) => u.r !== 4 && u.r !== 8),
    fit = fighters.filter((u) => u.hp >= 3),
    melee = fit.filter((u) => G.melee(u.r))
  const enemy = s.units.filter((e) => e.p !== p && vis.has(e.at)),
    near = enemy.filter((e) => d(home, e.at) <= (e.boat ? 5 : 4))
  const ports = towns.filter((t) => t.port >= 0 && !G.blockaded(s, t)),
    known = Object.values(h.reports).filter((t) => t.p >= 0 && t.p !== p && !s.sides[t.p].dead)
  const capital = known.filter((t) => t.home === t.p).sort((a, b) => d(a.at, home) - d(b.at, home))[0]
  const target = capital || known.sort((a, b) => d(a.at, home) - d(b.at, home))[0]
  const forward = target ? melee.filter((u) => d(u.at, target.at) <= 5) : []
  const defenders = fit.filter((u) => !u.boat && d(u.at, home) <= 4)
  const danger =
    near.some((e) => d(home, e.at) <= 2) ||
    near.length > defenders.length ||
    (near.length && G.town(s, home).wall <= 4)
  const started = G.cityBuilt(s, p) || (towns.length >= 2 && G.chartered(s, p) && fighters.length >= 2)
  const contact = enemy.length > 0 || h.met.some((met, i) => met && i !== p && !s.sides[i].dead)
  const water = !!ports.length && ([2, 4].includes(s.land) || (!!target && melee.some((u) => u.boat)))
  const road = target && melee.length ? campaign(s, { p, boat: false }, target.at) : null
  const route =
    !!target &&
    melee.some((u) =>
      u.boat
        ? d(u.at, target.at) <= 6 || !!ports.length
        : road && road[u.at] >= 0 && road[u.at] <= 1.8 * d(u.at, target.at) + 3
    )
  const ready = fit.length >= 3 && melee.length >= 2
  const close = forward.length && capital && capital.wall <= 4
  const mode = danger
    ? 'guard'
    : !started && !contact
      ? 'grow'
      : close || (ready && route)
        ? 'press'
        : contact && (!melee.length || fit.length < 2)
          ? 'recover'
          : started || contact
            ? 'scout'
            : 'grow'
  return {
    mode,
    water,
    route,
    ready,
    home,
    threats: near.length,
    atSea: near.some((u) => u.boat),
    forward: forward.length,
    capital: capital?.at,
    contact,
  }
}

function approach(s, p) {
  const origin = G.clan(s, p)
  if (s.style !== 'dominion') return styles[origin]
  const played = G.oath(s, p)
  if (played != null) return styles[played - 16]
  // A fertile mountain basin can supply the march before we invest in
  // the Guard line. Count only arable ground already on our own chart.
  if (origin === 1 && s.land === 1) {
    const w = G.W(s),
      here = w.homes[p]
    const fields = w.disk(here, 2).filter((i) => s.sides[p].seen[i] && [0, 3].includes(w.map[i]))
    if (fields.length >= 6) return 'grow'
  }
  // Keep a consistent opening elsewhere. Local waters can entice a land clan.
  const pick = S.rng((s.seed ?? 809) * 31 + p * 703 + origin * 61)()
  if ([1, 3].includes(s.land) && pick < 0.53)
    return s.land === 1
      ? ['scout', 'siege', 'grow', 'scout'][origin]
      : ['grow', 'siege', 'grow', 'scout'][origin]
  if (pick < 0.63) return styles[origin]
  if (pick < 0.83) return ['grow', 'scout', 'sail', 'siege', 'sail'][s.land]
  return styles[(origin + 1 + (((s.seed ?? 809) + p) % 3)) % 4]
}

// Choose an observer by unexplored area and cost of giving up its ordinary turn.
// The candidate score does not sample units, settlements or terrain in fog.
function lookout(s, p = s.turn) {
  if (!G.lastWatch(s) || s.sides[p].raised || s.sides[p].stock[1] < 2) return
  const h = s.sides[p],
    w = G.W(s)
  const target = Object.values(h.reports).find(
    (t) => t.home === t.p && t.p >= 0 && t.p !== p && !s.sides[t.p].dead
  )
  const line = G.army(s, p).filter(
    (u) => u.r !== 4 && !u.moved && !u.done && (!target || w.dist(u.at, target.at) > 5)
  )
  if (target && (h.stock[1] < 4 || line.length < 3)) return
  const sight = G.sight(s, p),
    foes = s.units.filter((u) => u.p !== p && sight.has(u.at))
  const offers = G.army(s, p).flatMap((u) => G.winds(s, u))
  return rank(
    offers,
    (a) => {
      const u = G.unit(s, a.i)
      if (foes.some((v) => w.dist(v.at, a.i) <= Math.max(2, G.reach(s, u)))) return -1
      const c = w.C[a.aim],
        edge = Math.min(c.x, c.y, w.w - c.x - 1, w.h - c.y - 1, 4)
      const origin = Math.min(
        w.dist(w.homes[p], a.aim),
        ...Object.values(h.reports)
          .filter((t) => t.home >= 0 && s.sides[t.home].dead)
          .map((t) => w.dist(t.at, a.aim))
      )
      const near = Math.min(
        15,
        ...foes.map((v) => w.dist(v.at, a.aim)),
        ...Object.values(h.reports)
          .filter((t) => t.p >= 0 && t.p !== p && !s.sides[t.p].dead)
          .map((t) => w.dist(t.at, a.aim))
      )
      const group = line.filter(
        (v) =>
          v !== u &&
          w.dist(v.at, a.aim) <= a.range &&
          (!target || w.dist(v.at, target.at) >= w.dist(a.aim, target.at) - 1)
      ).length
      if (target)
        return group >= 4 ? group * 12 + (u.r === 4 ? 6 : 0) - Math.min(20, w.dist(a.aim, target.at)) : -1
      if (a.count < 8) return -1
      return (
        group * 2 +
        a.count * 0.52 +
        edge * 3 +
        Math.min(origin, w.h * 0.52) * 2.8 +
        (u.r === 4 ? 6 : 0) -
        Number(G.melee(u.r)) * 6 +
        (15 - near) * 1.25
      )
    },
    Math.max(8, 3 * s.size)
  )
}
module.exports = { approach, lookout, posture }
