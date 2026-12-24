const test = require('node:test')
const assert = require('node:assert/strict')
const G = require('../server/app/round.cjs')
const { recruitment } = require('../client/settlements/availability.mjs')

function position() {
  const s = G.start(44, 0, 0, 2, 0, 0, { mode: 'solo', style: 'dominion', roam: true, rival: 1 })
  const t = G.mine(s, 0)[0]
  const choose = (flags = {}, orders = G.city(s, t)) => recruitment(orders, (o) => G.afford(s, o), flags)
  return { s, t, choose }
}

test('training changes to a price list when every unlocked crew costs too much', () => {
  const { s, t, choose } = position()
  assert.equal(choose().label, 'Train crew')
  const offers = G.city(s, t)
  assert.equal(offers.length, 3)
  s.sides[0].stock.fill(0)
  assert.deepEqual(choose(), {
    ready: false,
    label: 'See costs',
    priceOnly: true,
    reason: 'Short on supplies',
  })
  s.sides[0].stock = [3, 1, 0, 0]
  assert.equal(choose().ready, true)
  const order = G.city(s, t).find((o) => G.afford(s, o))
  assert.ok(G.execute(s, order))
  assert.equal(choose({ used: true }).reason, 'Trained this round')
  assert.equal(choose({ used: true }).label, '')
})

test('a replacement in a city can reopen training after a hire', () => {
  const { s, t, choose } = position()
  t.lvl = 2
  s.sides[0].stock = [15, 15, 15, 15]
  s.sides[0].fresh = 2
  assert.ok(G.execute(s, G.city(s, t)[0]))
  assert.equal(choose().label, 'Train again')
  assert.ok(G.execute(s, G.city(s, t)[0]))
  assert.equal(choose({ used: true }).ready, false)
})

test('no generic orders when a town is blocked, or when only ships are offered', () => {
  const { s, t, choose } = position()
  t.port = G.W(s).bays[0]
  assert.equal(
    G.city(s, t).some((o) => o.launch),
    false
  )
  G.unit(s, t.port).at = t.at
  const ships = G.city(s, t).filter((o) => o.launch)
  assert.ok(ships.length)
  assert.equal(choose({}, ships).label, 'Launch ship')
  for (const [flag, reason] of [
    ['siege', 'Under siege'],
    ['full', 'No free beds'],
    ['waiting', 'Waiting for recruits'],
    ['other', 'No open space'],
  ]) {
    const state = choose({ [flag]: true }, [])
    assert.equal(state.reason, reason)
    assert.equal(state.ready, false)
    assert.equal(state.label, '')
  }
})
