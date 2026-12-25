const test = require('node:test')
const assert = require('node:assert/strict')
const Engine = require('../server/app/engine.cjs')
const Captain = require('../server/app/captain.cjs')

const G = Engine.G

function opening({ seed, land, first, humans }) {
  return Engine.open(
    G.start(seed, 1, land, 2, 0, first, {
      mode: 'room',
      style: 'dominion',
      roam: true,
      rival: 1,
      humans,
    })
  )
}

function captainOrders(s, p) {
  const copy = structuredClone(s)
  copy.turn = p
  const orders = []
  for (const request of Captain.plan(copy)) {
    const action = G.legal(copy, request)
    assert.ok(action, `captain proposed a legal ${request.k} order`)
    orders.push(Engine.simple(action))
    assert.ok(G.execute(copy, action))
  }
  return orders
}

function comparable(s) {
  const copy = structuredClone(s)
  delete copy.humans
  delete copy.settings.options.humans
  return copy
}

test('mode changes the controller count, not starting stock, draft, units, or army cap', () => {
  const starts = [
    ['solo', {}],
    ['pass', { humans: 2 }],
    ['watch', {}],
    ['room', { humans: 2 }],
  ].map(([mode, extra]) =>
    G.start(44, 1, 0, 2, 0, 0, { mode, style: 'dominion', roam: true, rival: 1, ...extra })
  )

  for (const s of starts) {
    assert.deepEqual(
      s.sides.map((h) => ({ stock: h.stock, draft: h.draft })),
      [
        { stock: [8, 6, 1, 3], draft: 2 },
        { stock: [8, 6, 1, 3], draft: 2 },
      ]
    )
    assert.deepEqual(
      s.sides.map((_, p) =>
        G.army(s, p)
          .filter((u) => u.patrol == null)
          .map((u) => u.r)
      ),
      [
        [0, 4],
        [0, 4],
      ]
    )
    assert.deepEqual(
      s.sides.map((_, p) => G.cap(s, p)),
      [4, 4]
    )
  }
})

test('automatic captain and the same captain orders submitted as humans resolve identically', () => {
  const cases = [
    { seed: 1, land: 0, first: 0 },
    { seed: 44, land: 0, first: 0 },
    { seed: 73, land: 1, first: 1 },
    { seed: 815, land: 2, first: 0 },
    { seed: 110894, land: 3, first: 1 },
    { seed: 222221, land: 4, first: 0 },
  ]

  for (const fixture of cases) {
    let human = opening({ ...fixture, humans: 2 })
    let bot = opening({ ...fixture, humans: 1 })
    for (let round = 0; round < 6; round++) {
      human = Engine.resolve(human, [captainOrders(human, 0), captainOrders(human, 1)]).s
      bot = Engine.resolve(bot, [captainOrders(bot, 0)]).s
      assert.deepEqual(comparable(bot), comparable(human), `${JSON.stringify(fixture)} round ${round + 1}`)
    }
  }
})

test('loss replacements and recruit cadence are shared rules rather than a captain boost', () => {
  const baseline = opening({ seed: 44, land: 0, first: 0, humans: 2 })
  const automated = structuredClone(baseline)
  automated.humans = 1
  automated.settings.options.humans = 1

  for (const s of [baseline, automated]) {
    s.turn = 0
    const fallen = G.army(s, 0).filter((u) => u.patrol == null)
    G.casualty(s, fallen[0])
    G.casualty(s, fallen[1])
    s.round = 3
    G.beginSeat(s, 0)
    assert.equal(s.sides[0].fresh, 2)
    const replacement = G.city(s, G.mine(s, 0)[0]).find((a) => a.replacement)
    assert.ok(replacement)
    assert.ok(G.execute(s, replacement))
  }

  assert.deepEqual(comparable(automated), comparable(baseline))
})

test('a capital capture has the same legal result whether the defender is human or automatic', () => {
  function capture(humans) {
    const s = opening({ seed: 1, land: 0, first: 0, humans })
    const target = G.mine(s, 1)[0]
    const rider = G.army(s, 0).find((u) => u.r === 0)
    const w = G.W(s)
    s.round = 5
    s.quiet = 0
    s.turn = 0
    target.wall = 1
    rider.at = w.near[target.at].find((i) => !G.unit(s, i) && ![2, 4, 5, 6, 7].includes(w.map[i]))
    G.survey(s, 0)
    const strike = G.field(s, rider).find((a) => a.k === 'hit' && a.j === target.at && a.wall && a.kill)
    assert.ok(strike)
    assert.ok(G.execute(s, strike))
    assert.equal(s.sides[1].dead, true)
    return s
  }

  assert.deepEqual(comparable(capture(1)), comparable(capture(2)))
})
