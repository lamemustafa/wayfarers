const test = require('node:test')
const assert = require('node:assert/strict')
const E = require('../server/app/engine.cjs')
const { board } = require('../server/visibility.cjs')
const { recruitment } = require('../client/settlements/availability.mjs')
const G = E.G

// A focused two-human siege fixture. Tile 101 neighbours the gate and
// tile 123 is one step outside the siege. Both are visible to the Rider.
function position(at = 101) {
  const s = E.open(
    G.start(1, 1, 0, 2, 0, 0, { mode: 'room', style: 'dominion', roam: true, rival: 1, humans: 2 })
  )
  s.pacts = {}
  s.quiet = 0
  const h = s.sides[0],
    t = G.mine(s)[0],
    rider = G.army(s, 1)[0]
  h.fresh = 2
  h.mustered = 4
  rider.at = at
  G.survey(s, 0)
  G.survey(s, 1)
  return { s, t, h, rider }
}
function order(s, rider, j) {
  s.turn = 1
  const a = G.field(s, rider).find((a) => a.j === j)
  s.turn = 0
  assert.ok(a)
  return a
}

test('a besieged capital offers one full-price replacement, paid and unable to act until next turn', () => {
  const { s, t, h } = position()
  t.lvl = 2
  const stock = h.stock.slice(),
    draft = h.draft
  const [a, ...others] = G.city(s, t)
  assert.deepEqual(others, [])
  assert.equal(a.reliefGuard, true)
  assert.equal(a.replacement, true)
  assert.equal(a.v, 1)
  assert.equal(a.j, t.at)
  assert.deepEqual(a.cost, [4, 2, 1, 0])
  assert.ok(G.execute(s, { ...a, cost: [0, 0, 0, 0], reliefGuard: false }))
  assert.deepEqual(
    h.stock,
    stock.map((n, i) => n - a.cost[i])
  )
  assert.equal(h.draft, draft - 1)
  assert.equal(G.vacancies(h), 1)
  assert.equal(h.reliefUsed, true)
  assert.equal(t.used, true)
  assert.equal(t.second, undefined)
  const guard = G.unit(s, t.at)
  assert.ok(guard.done && guard.moved && guard.r === 1)
  assert.deepEqual(G.field(s, guard), [])
  G.casualty(s, guard)
  t.used = false
  assert.deepEqual(G.city(JSON.parse(JSON.stringify(s)), t), [])
})

test('enemy pressure never grants free stock, a spare bed, an occupied tile or another settlement', () => {
  for (const change of [
    ({ s }) => delete s.reliefRule,
    ({ h }) => delete h.fresh,
    ({ h }) => (h.reliefUsed = true),
    ({ t }) => (t.home = -1),
    ({ t }) => (t.home = 1),
    ({ t }) => {
      t.lvl = 2
      t.used = true
      t.second = true
    },
    ({ s, t }) => (G.army(s)[0].at = t.at),
    ({ s }) => (s.winner = 1),
    ({ s }) => {
      for (const at of [100, 123]) s.units.push({ ...G.army(s)[0], at, id: s.next++ })
    },
  ]) {
    const x = position()
    change(x)
    assert.deepEqual(G.city(x.s, x.t), [], String(change))
  }
  const { s, t, h } = position()
  h.draft = 0
  const [a] = G.city(s, t)
  assert.deepEqual(a.cost, [6, 2, 1, 0])
  h.stock[2] = 0
  assert.equal(G.execute(s, { ...a, cost: [0, 0, 0, 0] }), false)
  assert.equal(h.reliefUsed, undefined)
  assert.equal(recruitment(G.city(s, t), (o) => G.afford(s, o), { siege: true }).priceOnly, true)
  h.stock[2] = 1
  assert.equal(G.execute(s, { ...a, v: 0 }), false)
  assert.equal(G.execute(s, { ...a, j: 125 }), false)
  assert.equal(G.execute(s, a), true)
  assert.deepEqual(h.stock, [2, 4, 0, 3])
})

test('a single loss with surviving crews does not qualify, losing the last one does, vacancies expire', () => {
  const { s, t, h } = position()
  delete h.fresh
  G.casualty(s, G.army(s)[0])
  G.beginSeat(s, 0)
  assert.deepEqual(G.city(s, t), [])
  G.casualty(s, G.army(s)[0])
  G.beginSeat(s, 0)
  assert.ok(G.city(s, t)[0].reliefGuard)
  G.beginSeat(s, 0)
  assert.ok(G.city(s, t)[0].reliefGuard)
  G.beginSeat(s, 0)
  assert.deepEqual(G.city(s, t), [])
})

test('a legal Guard can stop a planned breach, but cannot retarget a strike or protect a bare gate twice', () => {
  for (const first of [0, 1]) {
    const { s, t, rider } = position()
    s.first = first
    t.wall = 1
    const hit = order(s, rider, t.at)
    assert.ok(hit.wall && hit.kill)
    const [guard] = G.city(s, t)
    const fall = E.resolve(s, [[], [hit]])
    assert.equal(fall.s.winner, 1)
    const r = E.resolve(s, [[guard], [hit]])
    assert.equal(r.s.winner, null)
    assert.equal(r.report[0].done, 1)
    assert.equal(r.report[1].done, 0)
    assert.equal(G.town(r.s, t.at).wall, 1)
    const u = G.unit(r.s, t.at)
    assert.equal(u.hp, G.roles[1][1])
    assert.equal(u.done, false)
    const next = order(r.s, G.unit(r.s, rider.at), t.at)
    assert.ok(!next.wall && next.hit > 0)
    assert.equal(board({ ...r.s, turn: 0 }, 0).sides[0].reliefUsed, true)
    assert.equal(board({ ...r.s, turn: 1 }, 1).sides[0].reliefUsed, undefined)
  }
})

test('arrival or retreat cannot silently convert ordinary and emergency Guard orders even at identical prices', () => {
  for (const [from, to] of [
    [123, 101],
    [101, 123],
  ]) {
    const { s, t, rider } = position(from)
    s.first = 1
    const move = order(s, rider, to)
    const guard = G.city(s, t).find((a) => a.v === 1)
    assert.equal(!!guard.reliefGuard, from === 101)
    const r = E.resolve(s, [[guard], [move]]),
      control = E.resolve(s, [[], [move]])
    assert.equal(r.report[0].done, 0)
    assert.equal(r.report[1].done, 1)
    assert.deepEqual(r.s.sides[0].stock, control.s.sides[0].stock)
    assert.equal(r.s.sides[0].reliefUsed, undefined)
    assert.equal(G.unit(r.s, t.at), undefined)
  }
})

test('existing room plans keep their own rules and only the owner sees the gate order', () => {
  const { s, t } = position()
  const own = board(s, 0),
    other = board({ ...s, turn: 1 }, 1)
  const [a] = G.city(own, G.town(own, t.at))
  assert.ok(own.reliefRule === 1 && a.reliefGuard)
  assert.equal(other.chart.options.city[t.at], undefined)
  assert.deepEqual(E.compile(s, 0, [a])[0].cost, a.cost)
  assert.throws(() => E.compile(s, 0, [a, a]), /Invalid plan/)
  delete s.reliefRule
  assert.equal(board(s, 0).reliefRule, undefined)
  assert.throws(() => E.compile(s, 0, [a]), /Invalid plan/)
  const draft = position(123)
  delete draft.s.reliefRule
  const hire = G.city(draft.s, draft.t).find((a) => a.v === 1)
  assert.equal(E.resolve(draft.s, [[hire], []]).report[0].done, 1)
  for (const style of ['crown', 'wake', 'season'])
    assert.equal(G.start(1, 1, 0, 2, 0, 0, { style }).reliefRule, undefined)
})
