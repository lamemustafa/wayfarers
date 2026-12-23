const { army, mine, has, port, loc, unit, clan, town } = require('./pieces.cjs')
const { W, water, good } = require('./geography.cjs')
const { sight, survey } = require('./vision.cjs')
const { reach } = require('./skills.cjs')
const { field, legal } = require('./orders.cjs')
const { execute } = require('./resolution.cjs')
const { yieldAt } = require('./income.cjs')
const { peaceful } = require('./settlements.cjs')
const fireAt = (s) => 10 + 2 * s.size

const invade = (s, p, j) => army(s, p).some((u) => W(s).dist(u.at, j) <= 3)

// Check this turn's sight only. An exposed port can still launch. A
// formal blockade is a different rule. Never infer a gun from a loss.
function outlets(s, p = s.turn) {
  if (s.style !== 'dominion' || s.land !== 2 || s.winner != null || p !== s.turn) return []
  const w = W(s),
    owned = mine(s, p),
    docks = owned.filter((t) => t.port >= 0)
  if (!docks.length || owned.length === docks.length || !has(s, p, 0)) return []
  const vis = sight(s, p),
    foes = s.units.filter((u) => u.p !== p && vis.has(u.at))
  const exposed = (i) => foes.some((u) => w.dist(i, u.at) <= Math.max(2, reach(s, { ...u, moved: false })))
  if (!docks.every((t) => exposed(t.port))) return []
  const options = []
  for (const t of owned)
    if (t.port < 0)
      for (const i of w.disk(t.at, 2)) {
        if (!vis.has(i) || w.map[i] !== 5 || s.works[i] || port(s, i) || loc(s, p, i) !== t || exposed(i))
          continue
        const u = unit(s, i)
        if (u && (u.p !== p || u.patrol != null)) continue
        if (!w.near[i].some((j) => s.sides[p].seen[j] && water(w.map[j]))) continue
        options.push(i)
      }
  return options
}

// Reverse search on the player's chart. A shore objective can have one final
// land leg. Once the search touches water it stays there. This is an estimate,
// never a permission to move through remembered terrain or to disembark.
function soundings(s, to) {
  const p = s.turn,
    w = W(s),
    known = s.sides[p].seen
  const cost = new Int32Array(w.n).fill(-1),
    queue = [to]
  if (!known[to]) return cost
  cost[to] = 0
  for (const i of queue) {
    const sea = water(w.map[i])
    for (const j of w.near[i]) {
      if (cost[j] >= 0 || !known[j] || (sea && !water(w.map[j]))) continue
      if (w.map[j] === 2 && clan(s, p) !== 1 && !has(s, p, 5)) continue
      cost[j] = cost[i] + 1
      queue.push(j)
    }
  }
  return cost
}

// A march is a preview of ordinary movement. Use only the original visible
// area. Advance the copied positions without surveying ahead of the player.
function column(s, to, parked = [], margin = 2) {
  const p = s.turn,
    h = s.sides[p],
    w = W(s)
  if (s.winner != null || !h.seen[to] || s.style !== 'dominion') return []
  const view = sight(s, p),
    enemies = s.units.filter((u) => u.p !== p && view.has(u.at))
  const copy = { ...s, units: s.units.filter((u) => u.p === p || view.has(u.at)).map((u) => ({ ...u })) }
  const danger = (i) => enemies.some((e) => w.dist(e.at, i) <= Math.max(margin, reach(s, e)))
  const orders = [],
    units = army(copy, p).filter(
      (u) =>
        u.patrol == null &&
        !parked.includes(u.id) &&
        !u.done &&
        !u.moved &&
        u.r !== 4 &&
        !danger(u.at) &&
        w.map[u.at] !== 6 &&
        w.dist(u.at, to) > 1
    )
  const course = s.land === 2 && units.some((u) => u.boat) ? soundings(s, to) : null
  const left = (u) => (u.boat && course && course[u.at] >= 0 ? course[u.at] : w.dist(u.at, to))
  units.sort((a, b) => left(a) - left(b) || a.id - b.id)
  for (const u of units) {
    const list = field(copy, u)
    if (list.some((a) => ['hit', 'settle', 'perk', 'salvage', 'promote'].includes(a.k))) continue
    const sea = u.boat && course && course[u.at] >= 0
    const steps = (i) => (sea ? course[i] : w.dist(i, to))
    const moves = list.filter(
      (a) =>
        a.k === 'go' &&
        !a.board &&
        !a.land &&
        a.path.every(
          (i) => view.has(i) && !danger(i) && !town(s, i) && !port(s, i) && w.map[i] !== 6 && w.map[i] !== 8
        ) &&
        steps(a.j) >= 0 &&
        steps(a.j) < steps(u.at)
    )
    moves.sort(
      (a, b) =>
        steps(a.j) - steps(b.j) ||
        Number(a.stop) - Number(b.stop) ||
        w.dist(a.j, to) - w.dist(b.j, to) ||
        a.j - b.j
    )
    const a = moves[0]
    if (!a) continue
    if (sea) a.seaLeg = [steps(a.i), steps(a.j)]
    orders.push(a)
    u.at = a.j
    u.moved = true
  }
  return orders
}

function newContact(s, p, initial) {
  const now = sight(s, p),
    spotted = (u) => u.p !== p && u.p >= 0 && now.has(u.at) && !initial.has(u.at)
  return s.units.find(spotted)?.at ?? s.towns.find(spotted)?.at
}

function carryColumn(s, to, parked = []) {
  const p = s.turn,
    copy = JSON.parse(JSON.stringify(s)),
    view = sight(s, p),
    orders = []
  let contact,
    stopped = false
  for (const a of column(s, to, parked)) {
    const actual = legal(copy, a)
    if (
      !actual ||
      actual.land ||
      actual.board ||
      actual.path.some((i, k) => !view.has(i) || a.path[k] !== i) ||
      actual.path.length !== a.path.length ||
      !execute(copy, actual)
    )
      break
    orders.push({ k: a.k, i: a.i, j: a.j, v: a.v })
    contact = newContact(copy, p, view)
    if (contact != null) {
      stopped = true
      break
    }
  }
  if (orders.length) return { state: copy, orders, stopped, contact }
}

// A harvest order uses only workers in place or one safe step from a wild resource.
// Recheck each order after earlier harvests. Never construct, spend or move into fog.
function chores(s, parked = []) {
  if (s.style !== 'dominion' || s.winner !== null) return []
  const p = s.turn,
    visible = sight(s, p),
    copy = JSON.parse(JSON.stringify(s)),
    w = W(s)
  copy.units = copy.units.filter((u) => u.p === p || visible.has(u.at))
  const orders = [],
    risk = (i) =>
      copy.units.some((v) => v.p !== p && visible.has(v.at) && w.dist(v.at, i) <= Math.max(3, reach(copy, v)))
  const ripe = (i) =>
    visible.has(i) &&
    loc(copy, p, i) &&
    [0, 1, 2, 3, 7].includes(w.map[i]) &&
    !town(copy, i) &&
    !copy.works[i] &&
    !risk(i)
  for (const u of army(copy, p)) {
    if (parked.includes(u.id) || u.r !== 4 || u.boat || u.done || u.fast || risk(u.at)) continue
    const choices = field(copy, u)
    if (
      choices.some((a) =>
        ['hit', 'settle', 'promote', 'repair', 'salvage', 'perk', 'project', 'upgrade'].includes(a.k)
      )
    )
      continue
    const options = choices.filter(
      (a) =>
        (a.k === 'gather' && ripe(a.i)) ||
        (a.k === 'go' && a.path.length === 1 && ripe(a.j) && yieldAt(copy, u, a.j))
    )
    const value = (a) =>
      Math.min(12, copy.sides[p].stock[good[w.map[a.j]]]) -
      (a.k === 'gather' ? 5 : 0) -
      (copy.stamps[a.j] ? 0 : 2)
    const take = options.sort((a, b) => value(a) - value(b))[0]
    if (!take) continue
    if (take.k === 'go') {
      if (!execute(copy, take)) continue
      orders.push(take)
    }
    const actual = field(copy, u).find((a) => a.k === 'gather')
    if (actual && execute(copy, actual)) orders.push(actual)
    else throw Error('Lost harvest')
  }
  return orders
}

// Only previous sightings, an explicit flag or a visible threat may suggest a destination.
// A new contact interrupts on execution. The preview never simulates a fog reveal.
function fieldPlan(s, to = null, parked = []) {
  if (s.style !== 'dominion' || s.winner !== null) return null
  const p = s.turn,
    w = W(s),
    h = s.sides[p],
    own = army(s, p),
    view = sight(s, p),
    home = w.homes[p],
    d = w.dist
  const enemies = s.units.filter((e) => e.p !== p && view.has(e.at)),
    towns = mine(s, p)
  const trouble = towns
    .filter((t) => enemies.some((e) => d(e.at, t.at) <= 3))
    .sort((a, b) => d(a.at, home) - d(b.at, home))
  const targets = Object.values(h.reports)
    .filter((t) => t.p >= 0 && t.p !== p && t.p === t.home && !s.sides[t.p].dead)
    .sort((a, b) => d(a.at, home) - d(b.at, home))
  const explicit = to != null && !!h.seen[to]
  const kite = own.find((u) => u.sky)?.sky
  if (!explicit) to = trouble[0]?.at ?? targets[0]?.at ?? kite?.aim ?? null
  const reason = explicit
    ? 'flag'
    : trouble.length
      ? 'guard'
      : targets.length
        ? 'capital'
        : kite
          ? 'kite'
          : 'none'
  const hold = new Set([...parked, ...own.filter((u) => u.patrol != null).map((u) => u.id)])
  const guards = own
    .filter((u) => !u.boat && u.r !== 4 && d(home, u.at) <= 2)
    .sort((a, b) => d(home, a.at) - d(home, b.at) || a.id - b.id)
  if (!explicit && guards.length) hold.add(guards[0].id)
  for (const u of own) {
    if (
      u.hp <= 2 ||
      u.r === 8 ||
      u.at === home ||
      w.map[u.at] === 6 ||
      trouble.some((t) => d(t.at, u.at) <= 2) ||
      enemies.some((e) => d(e.at, u.at) <= Math.max(3, reach(s, e)))
    )
      hold.add(u.id)
  }
  const harvest = chores(s, [...hold])
  // Keep the march separate from the places where a Steward will work.
  const destinations = new Set(harvest.map((a) => a.j))
  let march = to == null ? [] : column(s, to, [...hold], s.land === 2 ? 3 : 2)
  const blocked = new Set()
  march = march.filter((a) => {
    if (
      a.path.some(
        (i) =>
          destinations.has(i) || blocked.has(i) || enemies.some((e) => d(i, e.at) <= Math.max(3, reach(s, e)))
      )
    ) {
      blocked.add(a.i)
      return false
    }
    return true
  })
  const supply = [0, 0, 0, 0]
  for (const a of harvest) if (a.k === 'gather') supply[a.stock] += a.amount
  return { to, reason, march, harvest, supply }
}

function carryOrders(s, to, parked, move, work, sail = move) {
  const batch = fieldPlan(s, to, parked)
  if (!batch) return
  const p = s.turn,
    copy = JSON.parse(JSON.stringify(s)),
    initial = sight(s, p),
    orders = [],
    gain = [0, 0, 0, 0]
  let contact,
    stopped = false,
    marched = 0,
    gathered = 0
  const list = [
    ...(work ? batch.harvest : []),
    ...batch.march.filter((a) => (unit(s, a.i).boat ? sail : move)),
  ]
  for (const a of list) {
    const actual = legal(copy, a)
    if (
      !actual ||
      (actual.k === 'go' &&
        (actual.land ||
          actual.board ||
          actual.path.length !== a.path.length ||
          actual.path.some((i, k) => !initial.has(i) || i !== a.path[k]))) ||
      !['go', 'gather'].includes(actual.k)
    )
      break
    if (!execute(copy, actual)) break
    if (a.k === 'gather') {
      gain[actual.stock] += actual.amount
      gathered++
    } else if (!batch.harvest.includes(a)) marched++
    orders.push({ k: a.k, i: a.i, j: a.j, v: a.v })
    contact = newContact(copy, p, initial)
    if (contact != null) {
      stopped = true
      break
    }
  }
  if (orders.length) return { state: copy, orders, gain, stopped, contact, marched, gathered }
}

function barrage(s) {
  const w = W(s),
    next = {},
    shots = []
  for (const i of w.stones) {
    const owner = unit(s, i)?.p
    if (owner === undefined) continue
    next[i] = owner
    if (s.round < fireAt(s) || s.fires[i] !== owner) continue
    // A stone can only support a real siege. The last wall point needs a landing.
    const goal = s.towns
      .filter(
        (t) =>
          t.home === t.p &&
          t.p >= 0 &&
          t.p !== owner &&
          !peaceful(s, owner, t.p) &&
          invade(s, owner, t.at) &&
          sight(s, owner).has(t.at)
      )
      .sort((a, b) => w.dist(i, a.at) - w.dist(i, b.at))[0]
    if (goal) shots.push([i, owner, goal.at, goal.p])
  }
  s.fires = next
  s.volleys = []
  for (const [i, p, j, q] of shots) {
    const t = town(s, j),
      n = Math.min(3, t.wall - 1)
    if (n) {
      s.volleys.push([i, p, j, n])
      t.wall -= n
    }
  }
  for (let q = 0; q < s.count; q++) survey(s, q)
}
module.exports = {
  barrage,
  fieldPlan,
  carryOrders,
  carryColumn,
  outlets,
  soundings,
  chores,
  column,
  fireAt,
  invade,
}
