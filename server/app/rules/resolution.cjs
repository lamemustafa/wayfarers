const { survey, mark, sight } = require('./vision.cjs')
const { wake, freeze, lamp, remember } = require('./lights.cjs')
const { legal } = require('./orders.cjs')
const { laborKeys, rooted } = require('./work.cjs')
const { unit, town, kind, port, maxwall, mine, has, clan } = require('./pieces.cjs')
const { W, good } = require('./geography.cjs')
const { grow } = require('./victory.cjs')
const { casualty, vacancies, regular } = require('./training.cjs')
const { title } = require('./skills.cjs')
const { roles } = require('./catalog.cjs')
const { reserve } = require('./settlements.cjs')
// A battlefield encounter grants contact with the people, never a map pin.
// Older saves could contain a position granted by a defeated scout. Keep only sighted reports.
function migrate(s) {
  for (const u of s.units) if (!Number.isFinite(u.xp)) u.xp = 0
  for (const [p, h] of s.sides.entries()) {
    if (!h.dispatch && !Object.values(h.reports || {}).some((t) => t.chart)) continue
    delete h.dispatch
    for (const t of Object.values(h.reports || {}))
      if (t.chart) {
        delete h.reports[t.at]
        delete h.seen[t.at]
      }
    survey(s, p)
  }
  return s
}

function win(s, p, c) {
  s.winner = p
  s.reason = c
  if (wake(s) && s.frames.at(-1)?.r !== s.round) freeze(s)
}

function execute(s, request) {
  const a = legal(s, request)
  if (!a) return false
  if (laborKeys.includes(a.k) && (a.i !== a.j || !rooted(s, unit(s, a.j)))) return false
  if (s.chart) delete s.chart.options
  const p = s.turn,
    h = s.sides[p],
    u = unit(s, a.i),
    t = town(s, a.i),
    w = W(s)
  h.stock = h.stock.map((n, i) => n - a.cost[i])
  if (wake(s)) {
    if (!['study', 'train', 'promote'].includes(a.k) && !h.calls.includes(u.id)) h.calls.push(u.id)
    if (a.k === 'light') {
      const b = lamp(s, a.j)
      if (a.bonus) grow(town(s, w.homes[p]), a.bonus)
      if (!b.first.includes(p)) b.first.push(p)
      if (b.p >= 0) h.met[b.p] = s.sides[b.p].met[p] = true
      b.p = p
      b.kind = a.v
      remember(s, p, 'light', a.j, a.v)
      u.done = true
    }
    if (a.k === 'fly') {
      if (a.raid) {
        h.breakUsed = true
        remember(s, p, 'break', a.j, a.i)
      } else lamp(s, a.j).flown = s.round
      u.at = a.j
      u.done = true
      u.moved = true
      u.voyager = true
      remember(s, p, 'fly', a.j, a.i)
    }
    if (['settle', 'port', 'evolve', 'salvage', 'perk'].includes(a.k)) remember(s, p, a.k, a.j, a.v)
    if (a.k === 'hit' && a.kill) remember(s, p, a.wall ? 'capture' : 'kill', a.j, kind(s, u))
  }
  if (a.k === 'light' || a.k === 'fly') {
    // Site choice and flight applied above.
  } else if (a.k === 'signal') {
    u.done = true
    u.sky = { aim: a.aim, range: a.range }
    h.raised = true
    h.kiteReady = s.round + 3
  } else if (a.k === 'go') {
    if (a.pilot) {
      port(s, a.i).usedPilot = s.round
      u.piloted = true
    }
    if (a.rescue) u.hp += a.rescue
    u.prev = u.at
    u.at = a.j
    u.moved = true
    u.fast = a.path.length > 1 && !a.stride
    if (a.guided) u.done = true
    if (w.map[a.j] === 6) mark(s, p, a.j, 2)
    u.boat = a.board || !!(u.boat && a.wet)
    if (u.boat) u.voyager = true
  } else if (a.k === 'hit') {
    const e = unit(s, a.j),
      b = town(s, a.j)
    for (const i of a.splash) unit(s, i).hp = Math.max(1, unit(s, i).hp - a.splashPower)
    if (a.haul) {
      h.stock[1] += 2
      h.stock[2]++
    }
    if (a.prize) {
      h.stock[1] += 3
      h.stock[3] += 2
    }
    u.hp = a.left
    u.done = true
    if (e) u.xp += a.kill ? 2 : 1
    if (e) {
      h.met[e.p] = true
      e.hp -= a.hit
      if (e.hp <= 0) {
        casualty(s, e)
        mark(s, p, a.j, 1)
      } else if (a.back) e.xp++
    } else {
      b.wall -= a.hit
      if (a.kill) {
        const q = b.p
        if (s.style === 'dominion' && b.home === q) s.fall = { at: b.at, role: u.r, title: title(s, u), p }
        b.p = p
        b.used = true
        delete b.second
        b.wall = Math.ceil(maxwall(b) * 0.55)
        if ((s.style === 'dominion' || wake(s)) && b.home === q) {
          for (const seat of mine(s, q)) {
            seat.p = p
            seat.used = true
            delete seat.second
          }
        }
        if (!mine(s, q).length) {
          if (wake(s))
            for (const b of s.lights)
              if (b.p === q) {
                b.p = -1
                b.kind = 0
              }
          s.sides[q].dead = true
          s.units = s.units.filter((x) => x.p !== q)
        }
        survey(s, q)
      }
    }
    if (a.advance) {
      u.at = a.j
      if (wake(s) && lamp(s, a.j)) remember(s, p, 'arrival', a.j)
    }
    if (u.hp <= 0) casualty(s, u)
  } else if (a.k === 'promote') {
    u.xp -= 2
    u.rank++
    if (a.v === 1) u.might++
    else {
      u.ward++
      u.hp += 3
    }
  } else if (a.k === 'settle') {
    t.p = p
    if (has(s, p, 18)) grow(t, 3)
    t.wall = maxwall(t)
    t.used = true
    u.done = true
  } else if (a.k === 'study') {
    if (a.v >= 31) (h.extra ??= []).push(a.v)
    else h.learned |= 1 << a.v
    h.study = true
  } else if (a.k === 'watch') {
    t.used = true
    t.watchRound = s.round
    h.watchUsed = true
    s.units.push({
      at: a.j,
      p,
      id: s.next++,
      r: 1,
      hp: roles[1][1],
      rank: 0,
      xp: 0,
      ward: 0,
      might: 0,
      boat: false,
      moved: false,
      done: false,
      patrol: t.at,
    })
  } else if (a.k === 'train') {
    if (s.style === 'dominion') {
      if (s.musterRule === 1) h.mustered = Math.max(h.mustered ?? 2, regular(s, p) + 1)
      if (a.reliefGuard) h.reliefUsed = true
      if (a.slip) delete h.slip
      if (!a.relief) h.draft = Math.max(0, h.draft - 1)
      if (a.replacement) {
        const k = h.older ? 'older' : 'fresh'
        if (!--h[k]) delete h[k]
      }
      if (!a.reliefGuard && !t.used && t.lvl >= 2 && vacancies(h)) t.second = true
      else delete t.second
    }
    const culture = a.boon ? clan(s, p) : -1
    t.used = true
    s.units.push({
      at: a.j,
      p,
      id: s.next++,
      r: a.v === 3 ? 1 : a.v,
      hp: roles[a.v][1],
      rank: 0,
      xp: Number(s.bonus[p] === 4) + Number(a.v === 1 && has(s, p, 17)) + Number(culture === 1),
      ...(culture === 3 ? { post: true } : {}),
      ward: 0,
      might: 0,
      boat: !!a.launch,
      voyager: !!a.launch || culture === 0,
      moved: true,
      done: true,
      born: s.round,
    })
  } else {
    u.done = true
    const c = town(s, a.town),
      i = u.at
    if (a.k === 'evolve') {
      if (u.boat) {
        u.storm = true
        u.deckPath = Math.floor(a.v / 10)
      } else {
        u.evo = true
        u.path = Math.floor(a.v / 10)
      }
      if (a.v === 1) u.hp += 3
    }
    if (a.k === 'project') {
      s.works[i] = { project: a.v, level: 1, town: c.at }
      c.plots.push(i)
    }
    if (a.k === 'charter') c.charter = a.v
    if (a.k === 'perk') {
      const loss = maxwall(t) - t.wall
      t.perk = a.v
      t.wall = maxwall(t) - loss
    }
    if (a.k === 'repair') t.wall = Math.min(maxwall(t), t.wall + a.restore)
    if (a.k === 'salvage') {
      s.taken[i] = 1
      mark(s, p, i, 0)
      h.stock[3] += 3
      h.stock[2] += 2
    }
    if (a.k === 'gather') {
      if (a.insight) h.stock[3] += a.insight
      h.stock[a.stock] += a.amount
      if (a.drift) h.stock[1] += a.drift
      s.cool[i] = s.round + (a.level ? 1 : 4)
      if (c) {
        s.stamps[i] = 1
        if (!c.types.includes(a.tile)) c.types.push(a.tile)
      }
    }
    if (a.k === 'build' || a.k === 'upgrade') {
      if (a.enlist) h.draft = Math.min(reserve(s, p), h.draft + 1)
      s.works[i] = { level: a.v, town: c.at }
      s.cool[i] = s.round + 1
      if (!c.plots.includes(i)) c.plots.push(i)
      if (
        new Set(c.plots.map((j) => good[w.map[j]]).filter((k) => k >= 0)).size >= 2 &&
        !c.deeds.includes(3) &&
        c.lvl < 3
      ) {
        c.deeds.push(3)
        grow(c, 2)
        h.news.push([c.name, 3, c.grow])
      }
    }
    if (a.k === 'port') {
      c.port = i
      u.boat = true
      u.voyager = true
    }
    if (c && a.growth) grow(c, a.growth)
  }
  if (wake(s) && a.k === 'go' && lamp(s, a.j) && lamp(s, a.j).p !== p) remember(s, p, 'arrival', a.j)
  for (let q = 0; q < s.count; q++) if (q === p || sight(s, q).has(a.j)) survey(s, q)
  if (s.sides.filter((x) => !x.dead).length === 1) win(s, p, 'conquest')
  else if (s.sides[0].dead && s.mode === 'solo') win(s, p, 'exile')
  return true
}
module.exports = { execute, win, migrate }
