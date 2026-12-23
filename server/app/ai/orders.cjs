const { G, S, rank } = require('./common.cjs')
// Distance to a reported capital through the known coast. Unknown tiles are
// tentatively open. Defer to the rules for legal moves and boarding.
function campaign(s, u, target) {
  const w = G.W(s),
    h = s.sides[u.p],
    wet = S.water,
    dist = new Int16Array(w.n).fill(-1)
  const queue = [target]
  dist[target] = 0
  const afloat = u.boat,
    climb = G.clan(s, u.p) === 1 || G.has(s, u.p, 5),
    shoal = G.has(s, u.p, 0)
  for (let n = 0; n < queue.length; n++) {
    const i = queue[n]
    for (const j of w.near[i]) {
      if (dist[j] >= 0) continue
      if (h.seen[j]) {
        const k = w.map[j]
        if ((k === 2 && !climb) || (wet(k) && !afloat && !(k === 5 && shoal))) continue
      }
      dist[j] = dist[i] + 1
      queue.push(j)
    }
  }
  return dist
}

// Rank actual training orders with information available to this crew.
// A known coast is useful, an unseen enemy formation is not a reason to train.
function studyPaths(s, u, style, choices) {
  const opts = choices.filter((a) => a.k === 'evolve' && G.afford(s, a))
  if (!opts.length) return []
  const p = u.p,
    w = G.W(s),
    d = w.dist,
    vis = G.sight(s, p),
    k = w.map[u.at],
    cl = G.clan(s, p)
  const ring = w.disk(u.at, 4).filter((i) => vis.has(i))
  const available = (j) => G.has(s, p, j),
    any = (f) => ring.some((i) => f(w.map[i], i))
  const home = G.native(s, u),
    hill = G.high(k),
    trees = any((t) => t === 1),
    wet = any((t) => S.water(t)),
    rocks = any((t) => G.high(t))
  const fleet = G.army(s, p),
    allies = fleet.filter((v) => v !== u && d(v.at, u.at) <= 3),
    forces = allies.filter((v) => !v.boat && v.r !== 4)
  const foes = s.units.filter((e) => e.p !== p && vis.has(e.at) && d(e.at, u.at) <= 6)
  const is = (r) => foes.some((e) => G.kind(s, e) === r),
    water = foes.some((e) => e.boat),
    melee = foes.some((e) => G.melee(G.kind(s, e))),
    bow = is(2) || is(6)
  const pressure = foes.length > 0,
    own = G.mine(s, p),
    village = any((_, i) => G.town(s, i)?.p === -1)
  const station = G.town(s, u.at)?.p === p,
    breach = own.some((t) => t.wall < G.maxwall(t) && d(t.at, u.at) < 5)
  const rival = Object.values(s.sides[p].reports).filter((t) => t.p >= 0 && t.p !== p),
    wall = rival.some((t) => d(t.at, u.at) < 8)
  const port = rival.some((t) => t.port >= 0),
    cross = wet && (s.land === 2 || own.some((t) => t.port >= 0 && d(u.at, t.port) < 5))
  const loss = G.hp(u) - u.hp,
    escort = allies.some((e) => e.boat),
    need = allies.some((v) => v.hp < G.hp(v))
  const open = any((t, i) => t === 9 && !s.works[i]),
    food = any((t) => t === 0 || t === 3),
    crops = any((t) => t === 0 || t === 3 || t === 1)
  const values = [
    available(19) ? 11 : 7 + 6 * village,
    10 + 6 * wall,
    9 + 5 * (foes.length > 1),
    7 + 5 * water,
    8 + 6 * own.some((t) => t.lvl < 2),
    7 + 6 * melee,
    wall ? 17 : 8,
    10 + 4 * pressure,
    6 + 7 * need,
    8 + 6 * water,
    8 + 4 * !pressure + 3 * home,
    7 + 8 * wall,
    5 + 9 * (hill || home) + 2 * available(11),
    8 + 5 * water + 3 * (cl === 0),
    5 + 6 * food + 4 * (cl === 2),
    5 + 6 * rocks + 3 * home,
    available(37) ? 10 : 14,
    3 + 7 * (is(2) || is(5)) + 6 * (trees && cl === 3),
    3 + 4 * Math.min(3, forces.length),
    4 + 7 * rocks + 3 * available(36),
    4 + 8 * melee + 4 * is(5),
    5 + 8 * bow + 4 * station,
    4 + 9 * (home || !!s.works[u.at]),
    3 + 6 * water + 5 * Number(forces.length > 0),
    3 + 9 * breach + 4 * station,
    4 + 4 * (forces.length > 0) + 7 * (is(0) || is(7) || (cl === 1 && hill)),
    5 + 6 * is(2) + 4 * wall,
    5 + 9 * (melee && loss === 0),
    4 + 5 * bow + 4 * (forces.length > 1),
    4 + 6 * water + 5 * is(2),
    wet || home ? 6 + 4 * pressure + 4 * home : 0,
    cross ? 14 + 3 * wall : 0,
    water ? 18 : cross ? 7 : 0,
    water ? 14 + 3 * available(28) : 4,
    any((t) => t === 5) && own.some((t) => t.port < 0) ? 15 : 0,
    water ? 16 : cross ? 5 : 0,
    wet ? 6 + 6 * water + 4 * G.shore(w, u.at) : 0,
    port && wet ? 14 : wet && pressure ? 7 : 0,
    escort ? 12 + 3 * need : 0,
    port && escort ? 17 : 4,
    village ? 15 : 4,
    breach ? 12 + 3 * station : pressure && station ? 7 : loss >= 4 ? 6 : 0,
    food ? 8 + 3 * (cl === 2) : 4,
    6 + 3 * Math.min(3, loss),
    crops && forces.length ? 9 + 6 * need : 5,
    5 + 6 * (home || hill || k === 6),
    allies.some((v) => v.boat || v.r === 6) ? 14 : 4,
    open ? 13 : 5,
    8 + 6 * (forces.length > 2),
    forces.length ? 13 : 5,
  ]
  return opts
    .map((a) => {
      const spec = Math.floor(a.v / 10),
        same = allies.filter((v) => G.skill(s, v) === a.v).length
      const taste = [
        style === 'siege',
        style === 'scout',
        pressure && style === 'siege',
        style === 'sail',
        style === 'grow',
      ][spec]
      const spare = Math.min(...a.cost.map((v, i) => (v ? s.sides[p].stock[i] - v : 100)))
      const value =
        values[a.v] +
        2 * Number(taste) +
        Number(spec === 4) * Math.min(4, loss) -
        4 * same -
        2 * Number(spare === 0)
      return { a, value }
    })
    .sort((x, y) => y.value - x.value || x.a.v - y.a.v)
}

function orders(s, u, style, preference = 0) {
  const war = s.style === 'dominion',
    p = s.turn,
    w = G.W(s),
    h = s.sides[p],
    vis = G.sight(s, p),
    stock = h.stock
  const force = G.army(s, p),
    homes = G.mine(s, p),
    enemies = s.units.filter((e) => e.p !== p && vis.has(e.at))
  const foes = Object.values(h.reports).filter((t) => t.p >= 0 && t.p !== p),
    vacant = Object.values(h.reports).filter((t) => t.p < 0)
  const near = (a, b) => w.dist(a, b),
    stone = G.stones(s, p),
    points = G.points(s, p),
    needStone = !stone && points >= w.goal * 0.45
  const worker = u.r === 4 && !u.boat,
    rider = u.r === 0,
    archer = u.r === 2,
    eco = style === 'grow',
    sea = style === 'sail' || s.land === 2
  const scarcity = (k) =>
    k === 2
      ? stock[2] === 0
        ? 14
        : stock[2] < 3
          ? 5
          : -11
      : stock[k] < 3
        ? 27
        : stock[k] < 6
          ? 14
          : stock[k] > 17
            ? -24
            : 0
  const dues = G.fare(s, p),
    canSettle = dues.every((n, i) => stock[i] >= n)
  const threat = homes.some((t) => enemies.some((e) => near(t.at, e.at) <= 3))
  // Pressure a visible supply line, or race for the public stone charge.
  const plots = foes.flatMap((t) =>
    t.plots.filter((i) => vis.has(i) && s.works[i] && G.town(s, s.works[i].town)?.p !== p)
  )
  const challengers = s.sides.some(
    (q, id) => id !== p && h.met[id] && !q.dead && (s.pending.includes(id) || G.points(s, id) >= w.goal - 5)
  )
  const current = w.map[u.at],
    fresh = G.loc(s, p, u.at),
    hold = current === 6 && (war || (stone < 2 && points >= w.goal * 0.45))
  const opts = G.field(s, u).filter((a) => G.afford(s, a))
  const march =
    war &&
    stone &&
    !worker &&
    !hold &&
    foes.filter((t) => t.home === t.p && t.wall <= 4).sort((a, b) => near(u.at, a.at) - near(u.at, b.at))[0]
  const paths = march && campaign(s, u, march.at)
  const target = (i) => {
    const k = w.map[i],
      boat = S.water(k) && (u.boat || G.port(s, i)?.p === p),
      r = boat || archer ? 2 : 1
    const D = near(u.at, i)
    let score = 0
    const c = G.loc(s, p, i)
    if (worker && c) {
      if (k === 9 && !s.works[i] && G.has(s, p, 26) && stock[1] >= 3) score = Math.max(score, eco ? 78 : 58)
      let site = s.works[i],
        ind = G.industries[k]
      if (
        ind?.length &&
        (!site || site.level < 2) &&
        !G.town(s, i) &&
        !G.port(s, i) &&
        G.has(s, p, ind[site ? 3 : 2]) &&
        (site ? stock[0] >= 2 && stock[1] >= 3 && stock[2] >= 1 : stock[S.good[k] === 1 ? 0 : 1] >= 2)
      ) {
        score = Math.max(score, (site ? 52 : 60) + scarcity(S.good[k]) + (c.lvl < 2 ? 12 : 0))
      }
      const y = G.yieldAt(s, u, i)
      if (y)
        score = Math.max(
          score,
          23 + scarcity(S.good[k]) + y * 2 + (c.lvl < 2 && !s.stamps[i] ? 17 : 0) + (s.works[i] ? 10 : 0)
        )
      if (i === c.at && c.lvl >= 2 && !c.perk) score = Math.max(score, 79)
      if (k === 5 && c.port < 0 && G.has(s, p, 0) && near(c.at, i) <= 2 && sea && stock[1] >= 2)
        score = Math.max(score, 71)
    }
    if (k === 8 && !s.taken[i]) score = Math.max(score, worker ? 48 : 29)
    const unseen = w.disk(i, 2).reduce((n, j) => n + (!h.seen[j] ? 1 : 0), 0)
    if (!worker || homes.length < 2) {
      if (!archer && canSettle)
        for (const t of vacant) {
          const d = near(i, t.at),
            claimed = force.some((v) => v !== u && v.r !== 2 && near(v.at, t.at) < d)
          score = Math.max(score, (eco ? 66 : 57) - d * 4 - (claimed ? 18 : 0) + (d === 0 ? 19 : 0))
        }
      for (const j of w.stones) {
        const d = near(i, j)
        const hostile =
          enemies.some((e) => e.at === j) || (war && vis.has(j) && s.fires[j] != null && s.fires[j] !== p)
        if (hostile) score = Math.max(score, (war ? 162 : challengers ? 120 : 93) - 4 * Math.abs(d - r))
        if (!war && challengers && style !== 'grow') score = Math.max(score, 98 - d * 3.5)
        if (force.some((v) => v !== u && v.at === j)) continue
        score = Math.max(
          score,
          (war
            ? s.round < G.fireAt(s) - 4 && stone
              ? 90
              : 164
            : needStone
              ? 99
              : points >= w.goal - 4
                ? 72
                : style === 'scout'
                  ? 48
                  : 35) -
            d * 3.25 +
            (d === 0 ? 13 : 0)
        )
      }
      if (!worker)
        for (const at of plots) {
          const d = near(i, at)
          if (d < 6)
            score = Math.max(score, (style === 'siege' ? 91 : 73) + (s.works[at].level === 2 ? 9 : 0) - d * 5)
        }
      for (const t of foes) {
        if (war && t.home === t.p) {
          const push = stone && t.wall <= 4 && s.round < w.limit
          const d = march === t && paths[i] >= 0 ? paths[i] : near(i, t.at)
          score = Math.max(score, (push ? 195 : 143) - 3 * Math.abs(d - Math.min(2, r)))
        }
        score = Math.max(
          score,
          (style === 'siege' ? 71 : 53) + (t.wall < 4 ? 12 : 0) - 4 * Math.abs(near(i, t.at) - r)
        )
      }
      for (const e of enemies) {
        const risk = homes.some((t) => near(t.at, e.at) <= 2)
        score = Math.max(
          score,
          (risk ? 108 : w.map[e.at] === 6 ? 106 : style === 'siege' ? 85 : 70) -
            7 * Math.abs(near(i, e.at) - r)
        )
      }
      const mid = (w.n - 1) / 2
      score = Math.max(
        score,
        (homes.length >= 3 ? 53 : 38) - 1.52 * near(i, mid) + unseen * (boat || rider ? 1.45 : 1.2)
      )
      if (
        !stone &&
        force.length >= 4 &&
        !archer &&
        rider &&
        u.id === Math.min(...force.filter((v) => v.r === 0).map((v) => v.id))
      )
        score = Math.max(score, 93 - 2.9 * near(i, mid))
      if (boat && !u.boat && !worker && sea && !force.some((e) => e.boat)) score += 17
      if (boat && u.boat && D > 1 && unseen > 0) score += 4
      if (boat && u.boat && G.port(s, i)) score -= 6
      if (archer && enemies.some((e) => near(e.at, i) === 1)) score -= 9
    }
    if (!worker && c && G.yieldAt(s, u, i) > 0 && stock[S.good[k]] <= 1) score = Math.max(score, 38)
    return score + (worker ? 0 : unseen * 0.31) + ([1, 7, 2].includes(k) ? 1 : 0)
  }
  const base = target(u.at),
    ratings = war ? studyPaths(s, u, style, opts) : []
  return rank(
    opts,
    (a) => {
      if (a.k === 'promote') return 190 + Number(a.v === (u.hp <= 3 || (u.r === 1 && u.rank === 0) ? 2 : 1))
      if (a.k === 'hit') {
        if (hold && a.advance && (war || points >= w.goal - 2) && !a.wall) return -1
        return (
          80 +
          a.hit * 6 -
          a.back * 4 +
          (a.kill ? 42 : 0) +
          (a.wall ? 8 : 0) +
          (w.map[a.j] === 6 ? 31 : 0) -
          (a.left ? 0 : 45)
        )
      }
      if (a.k === 'settle') return 139
      if (a.k === 'evolve') {
        // Keep a first settlement affordable and avoid upgrades the crew cannot use.
        if (homes.length < 2 && a.cost.some((k, j) => stock[j] - k < dues[j]) && !threat) return 0
        if (u.r === 4 && !u.boat && homes.every((t) => t.lvl === 3)) return 0
        const bias = war ? (ratings.find((x) => x.a === a)?.value || 0) - 9 : 0
        if (bias < -5) return 0
        return (u.r === 4 ? 58 : u.r === 2 ? 80 : threat ? 47 : 60) + bias
      }
      if (a.k === 'project') return 81
      if (a.k === 'salvage') return 83
      if (a.k === 'perk') return 83 + Number(a.v === (threat ? 1 : 2))
      if (a.k === 'repair') return G.town(s, u.at).wall < 4 ? 76 : 18
      if (a.k === 'charter') {
        const store = opts.find((o) => o.k === 'charter' && o.v === 1),
          landing = opts.find((o) => o.k === 'charter' && o.v === 2)

        const pick =
          preference ||
          (landing && (!store.sites || style === 'scout' || (style === 'sail' && store.sites < 2))
            ? 2
            : store.sites
              ? 1
              : 0)
        if (a.v !== pick) return 0
        return threat ? 29 : 71
      }
      if (a.k === 'port') {
        // Don't sacrifice the only food gatherer before the first claim.
        if (worker && homes.length === 1 && !s.stamps[u.at]) return 1
        return (sea ? 62 : stock[1] > 6 ? 32 : 5) + (worker ? 6 : 0) + (style === 'sail' ? 9 : 0)
      }
      if (a.k === 'gather') {
        return (
          (worker ? 32 : 16) +
          scarcity(a.stock) +
          a.growth * 6 +
          a.amount +
          (a.level ? 5 : 0) -
          (u.boat && a.level === 0 ? 12 : 0)
        )
      }
      if (a.k === 'build' || a.k === 'upgrade') {
        if (!worker && !(u.boat && a.tile === 5))
          return !threat && stock[a.stock] < 7 ? 43 : eco && fresh?.lvl < 2 ? 21 : 5
        const want = scarcity(a.stock)
        return (
          (a.k === 'upgrade' ? 52 : 48) +
          (eco ? 9 : 0) +
          (a.stock === 2 ? -9 : 0) +
          (want < 0 ? want : 0) +
          (fresh?.lvl < 2 ? 9 : 0)
        )
      }
      if (a.k === 'go') {
        if (hold) return -1
        if (a.pilot) {
          const gain = G.yieldAt(s, u, a.j)
          return 62 + gain + Math.min(10, scarcity(S.good[w.map[a.j]]))
        }
        const delta = target(a.j) - base
        if (delta < 0.15) return 0
        return Math.min(75, delta + 21 + (!worker && G.town(s, a.j)?.p === -1 ? 20 : 0))
      }
      return 0
    },
    1
  )
}

function build(s, t, style) {
  const army = G.army(s),
    w = G.W(s),
    count = G.mine(s).length,
    vis = G.sight(s, t.p),
    stock = s.sides[t.p].stock
  const danger = s.units.some((u) => u.p !== t.p && vis.has(u.at) && w.dist(t.at, u.at) <= 3)
  const workers = army.filter((u) => u.r === 4 && !u.boat).length
  const desired = Math.min(
    G.cap(s),
    count +
      (style === 'siege' ? 4 : style === 'scout' ? 3 : 2) +
      Number(danger) * 2 +
      Number(style !== 'siege' && G.mine(s).some((t) => t.lvl >= 2))
  )
  if (army.length >= desired) return
  const list = G.city(s, t).filter((a) => G.afford(s, a))
  const need =
    !workers ||
    (workers < Math.min(style === 'grow' ? 3 : 2, count) &&
      !danger &&
      (style === 'grow' || style === 'scout'))
      ? 4
      : !army.some((u) => u.r === 0)
        ? 0
        : !army.some((u) => u.r === 1)
          ? 1
          : G.has(s, t.p, 7) && army.filter((u) => u.r === 2).length * 3 < army.length
            ? 2
            : style === 'scout' || army.filter((u) => u.r === 0).length < 2
              ? 0
              : 1
  if (s.round === 1 && !danger && army.length >= 2 && style === 'grow') return
  if (count < 2 && !danger && army.length >= 3 && stock[0] < 7) return
  if (
    !danger &&
    army.length >= 3 &&
    G.fare(s, t.p)[0] > stock[0] - 4 &&
    Object.values(s.sides[t.p].reports).some(
      (t) => t.p < 0 && army.some((u) => u.r !== 2 && w.dist(u.at, t.at) <= 1)
    )
  )
    return
  return rank(list, (a) => (a.v === need ? 100 : a.v === 4 ? (!workers ? 70 : 0) : a.v === 0 ? 14 : 18))
}
module.exports = { campaign, orders, studyPaths, build }
