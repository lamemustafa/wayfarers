const { test } = require('node:test')
const assert = require('node:assert/strict')
const G = require('../server/app/round.cjs')

function fixture(r) {
  const s = G.start(44, 0, 0, 2, 0, 0, { style: 'dominion', mode: 'solo', roam: true, rival: 1 })
  const u = s.units[0],
    w = G.W(s)
  s.units = [u]
  s.round = 10
  Object.assign(s.sides[0], {
    stock: [99, 99, 99, 99],
    learned: -1,
    extra: Array.from({ length: 9 }, (_, i) => 31 + i),
  })
  Object.assign(u, { r, boat: r === 3 || r === 9, voyager: r === 3 || r === 9 })
  if (u.boat) u.at = w.disk(G.mine(s, 0)[0].at, 2).find((i) => w.map[i] === 4)
  u.hp = G.hp(u)
  return { s, u }
}

test('Each crew offers only funded paths, and all 50 evolutions leave the card after use', async () => {
  const { crewOrders } = await import('../client/orders/crew-card.mjs')
  for (let r = 0; r < 10; r++) {
    for (let line = 0; line < 5; line++) {
      const { s, u } = fixture(r)
      const get = () => crewOrders(G.field(s, u), (o) => G.afford(s, o))
      assert.equal(G.kind(s, u), r)
      assert.equal(get().evolutionCount, 5)
      const act = G.field(s, u).find((o) => o.k === 'evolve' && o.v === 10 * line + r)
      assert.ok(G.execute(s, act))
      assert.ok(G.evolved(s, u))
      assert.equal(get().evolutionCount, 0)
      assert.deepEqual(get().direct, [])
      u.done = false
      assert.equal(get().evolutionCount, 0)
      u.done = true
      u.xp = 2
      assert.equal(get().promotion, true)
    }
    const { s, u } = fixture(r)
    s.sides[0].stock.fill(0)
    assert.equal(crewOrders(G.field(s, u), (o) => G.afford(s, o)).evolutionCount, 0)
  }
})

test('Movement and scouting never generate filler. Landing and targets come from the actual options', async () => {
  const { crewOrders } = await import('../client/orders/crew-card.mjs')
  const orders = [{ k: 'go' }, { k: 'signal' }]
  const view = () => crewOrders(orders, () => true)
  assert.deepEqual(
    view(),
    crewOrders([], () => true)
  )
  orders.push({ k: 'go', land: true }, { k: 'hit', j: 5 }, { k: 'hit', j: 6 }, { k: 'charter' })
  assert.equal(view().attack, true)
  assert.equal(view().landing, true)
  assert.equal(view().portUpgrade, true)
  assert.deepEqual(view().direct, [])
})

test('Blocked work is a cost hint. A route picker requires at least one affordable choice', async () => {
  const { crewOrders } = await import('../client/orders/crew-card.mjs')
  const farm = { k: 'build', cost: 2 },
    gather = { k: 'gather', cost: 0 }
  const options = [
    gather,
    farm,
    { k: 'project', cost: 4 },
    { k: 'fly', cost: 4, raid: true },
    { k: 'fly', cost: 3 },
  ]
  const at = (n) => crewOrders(options, (o) => o.cost <= n)
  assert.deepEqual(at(1).direct, [gather])
  assert.equal(at(1).shortage, farm)
  assert.equal(at(1).work, null)
  assert.equal(at(2).work, farm)
  assert.equal(at(2).flight, false)
  assert.equal(at(3).flight, true)
  assert.equal(at(3).raid, false)
  assert.equal(at(3).project, false)
  assert.equal(at(4).raid, true)
  assert.equal(at(4).project, true)
  assert.equal(at(4).shortage, null)
})
