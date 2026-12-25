const test = require('node:test')
const assert = require('node:assert/strict')
const E = require('../server/app/engine.cjs')
const { board } = require('../server/visibility.cjs')
const G = E.G
const game = (cl = 2, mode = 'solo', style = 'dominion') =>
  G.start(1, 1, 0, 2, cl, 0, { mode, style, roam: true, rival: (cl + 1) % 4 })
const quote = (s, v = 0) => G.city(s, G.mine(s)[0]).find((a) => a.v === v)
const action = (s, k) =>
  G.army(s)
    .flatMap((u) => G.field(s, u))
    .find((a) => a.k === k)
function roundTwo(cl, mode) {
  const s = game(cl, mode)
  assert.equal(G.trainingSupply(s).extra, 0)
  assert.deepEqual(quote(s, 1).cost, [4, 2, 1, 0])
  assert.ok(G.execute(s, quote(s, 1)))
  G.end(s)
  G.end(s)
  return s
}

test('a fourth crew can be rushed, or supported by building first, under every controller', () => {
  for (const mode of ['solo', 'pass', 'watch', 'room'])
    for (const cl of [0, 1, 2, 3]) {
      const s = roundTwo(cl, mode)
      assert.deepEqual(G.trainingSupply(s), { peak: 3, next: 4, supported: 3, extra: 2 })
      const rider = quote(s)
      assert.deepEqual(rider.cost, [6, 2, 0, 0])
      assert.equal(G.afford(s, rider), false)
      assert.ok(!G.execute(s, { ...rider, cost: [0, 0, 0, 0] }))
      assert.equal(s.sides[0].mustered, 3)
      const work = action(s, cl === 0 ? 'port' : 'build')
      assert.ok(G.execute(s, work))
      assert.equal(G.trainingSupply(s).supported, 4)
      assert.deepEqual(quote(s).cost, [4, 2, 0, 0])
      assert.equal(quote(s).expansion, undefined)
      if (cl === 2) {
        assert.ok(G.execute(s, quote(s)))
        assert.deepEqual(s.sides[0].stock.slice(0, 3), [0, 0, 0])
        assert.equal(s.sides[0].mustered, 4)
      }
    }
})

test('taking food pays the expansion cost once, even after the replacement window closes', () => {
  const s = roundTwo(),
    h = s.sides[0]
  assert.ok(G.execute(s, action(s, 'gather')))
  const cost = quote(s).cost,
    stock = h.stock.slice()
  assert.ok(G.execute(s, quote(s)))
  assert.deepEqual(
    h.stock,
    stock.map((n, i) => n - cost[i])
  )
  assert.equal(G.regular(s), 4)
  assert.equal(h.mustered, 4)
  G.casualty(s, G.army(s).at(-1))
  for (let j = 0; j < 8; j++) G.end(s)
  assert.equal(G.vacancies(h), 0)
  assert.equal(G.regular(s), 3)
  assert.deepEqual(quote(s).cost, [4, 2, 0, 0])
  assert.equal(quote(s).expansion, undefined)
  assert.ok(G.execute(s, quote(s)))
  assert.equal(h.mustered, 4)
})

test('old saves and rooms keep old prices, including a draft already affordable before the release', () => {
  for (const mode of ['solo', 'room']) {
    const s = roundTwo(2, mode)
    delete s.musterRule
    delete s.sides[0].mustered
    const restored = JSON.parse(JSON.stringify(s))
    assert.equal(G.trainingSupply(restored), undefined)
    const hire = quote(restored)
    assert.deepEqual(hire.cost, [4, 2, 0, 0])
    if (mode === 'room') {
      assert.equal(board(restored, 0).musterRule, undefined)
      assert.deepEqual(E.compile(restored, 0, [hire])[0].cost, hire.cost)
    }
    assert.ok(G.execute(restored, hire))
    assert.equal(restored.sides[0].mustered, undefined)
  }
  for (const style of ['crown', 'wake']) assert.equal(game(1, 'solo', style).musterRule, undefined)
})

test('a protected room reprices after each planned order, without exposing a rival’s army record', () => {
  const open = E.open(game(2, 'room'))
  const s = E.resolve(open, [[quote(open, 1)], []]).s
  const visible = board(s, 0)
  assert.deepEqual(G.trainingSupply(visible), G.trainingSupply(s))
  assert.deepEqual(quote(visible).cost, [6, 2, 0, 0])
  assert.equal(visible.sides[0].mustered, 3)
  assert.equal(board({ ...s, turn: 1 }, 1).sides[0].mustered, undefined)
  const fake = { ...quote(visible), cost: [4, 2, 0, 0], expansion: 0 }
  assert.throws(() => E.compile(s, 0, [fake]), /Invalid plan/)
  const farm = action(visible, 'build')
  const orders = [farm, fake]
  assert.deepEqual(
    E.compile(s, 0, orders).map((o) => o.cost),
    [
      [0, 2, 0, 0],
      [4, 2, 0, 0],
    ]
  )
  assert.equal(s.sides[0].mustered, 3)
  const next = E.resolve(s, [orders, []]).s
  assert.equal(next.sides[0].mustered, 4)
  assert.equal(G.regular(next, 0), 4)
  assert.equal(next.sides[0].stock[0], 1)
  assert.equal(next.sides[0].stock[1], 0)
})

test('a captured post transfers its site and port, an upgrade adds no second site, and patrols do not count', () => {
  // Deliberately staged final wall strike. A second settlement keeps the match open.
  const s = roundTwo(),
    w = G.W(s),
    target = s.towns.find((t) => t.p < 0 && !G.unit(s, t.at))
  const rider = G.army(s).find((u) => u.r === 0)
  s.round = 5
  target.p = 1
  target.wall = 1
  const [plot, port] = w.near[target.at].filter((i) => !G.unit(s, i) && !G.town(s, i))
  target.plots = [plot]
  s.works[plot] = { town: target.at, level: 2 }
  target.port = port
  rider.at = w.near[target.at].find((i) => i !== port && !G.unit(s, i) && ![2, 4, 5, 6, 7].includes(w.map[i]))
  G.survey(s, 0)
  const strike = G.field(s, rider).find((a) => a.k === 'hit' && a.j === target.at && a.wall && a.kill)
  assert.ok(strike)
  assert.equal(G.trainingSupply(s).extra, 2)
  assert.equal(G.trainingSupply(s, 1).supported, 6)
  assert.ok(G.execute(s, strike))
  assert.equal(G.trainingSupply(s, 1).supported, 3)
  assert.equal(G.trainingSupply(s).supported, 6)
  assert.equal(G.trainingSupply(s).extra, 0)
  s.units.push({ ...rider, id: s.next++, patrol: target.at, at: target.at })
  assert.equal(G.trainingSupply(s).next, 4)
  assert.equal(G.trainingSupply(s).peak, 3)
  assert.deepEqual(quote(s).cost, [4, 2, 0, 0])
})

test('late-game ship quotes do not mutate shared prices and emergency fees do not stack', () => {
  const s = roundTwo(0),
    t = G.mine(s)[0],
    h = s.sides[0]
  const dock = action(s, 'port')
  assert.ok(G.execute(s, dock))
  const ship = G.unit(s, dock.i)
  const sea = G.W(s).near[dock.i].filter((i) => G.W(s).map[i] === 4 && !G.unit(s, i))
  assert.ok(sea.length >= 2)
  ship.at = sea[0]
  s.units.push({ ...ship, at: sea[1], id: s.next++ })
  h.mustered = 4
  t.lvl = 2
  assert.deepEqual(quote(s, 3).cost, [6, 3, 0, 0])
  assert.deepEqual(quote(s, 3).cost, [6, 3, 0, 0])
  assert.deepEqual(G.roles[3][5], [4, 3, 0, 0])
  h.fresh = 1
  h.draft = 0
  const rescue = quote(s, 3)
  assert.ok(rescue.relief)
  assert.equal(rescue.expansion, undefined)
  assert.deepEqual(rescue.cost, [6, 3, 0, 0])
})
