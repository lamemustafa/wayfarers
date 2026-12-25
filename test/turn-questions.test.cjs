const test = require('node:test')
const assert = require('node:assert/strict')
const G = require('../server/app/round.cjs')
const Captain = require('../server/app/captain.cjs')

const options = { mode: 'solo', style: 'dominion', roam: true, rival: 1 }

function game(seed = 1, mode = 'solo') {
  return G.start(seed, 1, 0, 2, 0, 0, { ...options, mode })
}

function forestMove(s, unit, length) {
  const w = G.W(s)
  return G.field(s, unit).find((a) => a.k === 'go' && a.path.length === length && w.map[a.j] === 1)
}

function twoTownGame(mode = 'solo') {
  const s = game(44, mode)
  const [first, second] = s.towns
  second.p = 0
  second.home = 0
  second.wall = 10
  s.units = s.units.filter((u) => u.p === 0)
  s.sides[0].stock = [99, 99, 99, 99]
  s.sides[0].draft = 6
  return { s, first, second }
}

test('ordinary scouts reveal and remember ground without a survey order', () => {
  const s = game()
  const scout = G.army(s, 0).find((u) => u.r === 0)
  const before = new Set(s.sides[0].seen.map((_, i) => i).filter((i) => s.sides[0].seen[i]))
  const move = G.field(s, scout).find((a) => a.k === 'go' && a.path.length === 1)

  assert.equal(G.winds(s, scout).length, 0, 'a new game has no kite route')
  assert.ok(move)
  assert.ok(G.execute(s, move))

  const after = s.sides[0].seen.map((_, i) => i).filter((i) => s.sides[0].seen[i])
  assert.ok(
    after.some((i) => !before.has(i)),
    'moving a normal scout adds persistent explored ground'
  )
})

test('a long move spends work, while a signature three-step Runner can gather at a grove', () => {
  const ordinary = game()
  const runner = G.army(ordinary, 0).find((u) => u.r === 0)
  runner.r = 7
  const spent = forestMove(ordinary, runner, 3)

  assert.ok(spent)
  assert.equal(spent.stop, true)
  assert.ok(G.execute(ordinary, spent))
  assert.equal(runner.fast, true)
  assert.equal(
    G.field(ordinary, runner).some((a) => a.k === 'gather'),
    false
  )

  const trained = game()
  const strideRunner = G.army(trained, 0).find((u) => u.r === 0)
  Object.assign(strideRunner, { r: 7, evo: true, path: 0 })
  const stride = forestMove(trained, strideRunner, 3)

  assert.ok(stride)
  assert.equal(stride.stop, false)
  assert.equal(stride.stride, true)
  assert.ok(G.execute(trained, stride))
  assert.equal(strideRunner.fast, false)
  assert.ok(G.field(trained, strideRunner).some((a) => a.k === 'gather'))
})

test('two different settlements can train in one human turn when capacity and recruits remain', () => {
  const { s, first, second } = twoTownGame()
  const before = G.regular(s, 0)
  const firstHire = G.city(s, first)[0]

  assert.ok(firstHire)
  assert.ok(G.execute(s, firstHire))
  assert.equal(G.city(s, first).length, 0, 'an ordinary settlement cannot train twice')

  const secondHire = G.city(s, second)[0]
  assert.ok(secondHire, 'another settlement remains usable this turn')
  assert.ok(G.execute(s, secondHire))
  assert.equal(G.regular(s, 0), before + 2)
  assert.equal(s.sides[0].draft, 4)
})

test('pass mode keeps the same multi-settlement rule and the captain uses the same legal training', () => {
  const human = twoTownGame('pass')
  assert.ok(G.execute(human.s, G.city(human.s, human.first)[0]))
  assert.ok(G.city(human.s, human.second)[0])
  assert.ok(G.execute(human.s, G.city(human.s, human.second)[0]))

  const ai = twoTownGame()
  const trainedAt = []
  for (const order of Captain.plan(ai.s, 'grow')) {
    if (order.k === 'train') trainedAt.push(order.i)
    assert.ok(G.execute(ai.s, order), `captain yielded a legal ${order.k} order`)
  }
  assert.deepEqual(new Set(trainedAt), new Set([ai.first.at, ai.second.at]))
  assert.equal(ai.first.used, true)
  assert.equal(ai.second.used, true)
})

test('beds alone do not create a Dominion hire when no recruit is available', () => {
  const { s, first } = twoTownGame()
  s.sides[0].draft = 0
  assert.ok(G.regular(s, 0) < G.cap(s, 0), 'the fixture has spare beds')
  assert.equal(G.city(s, first).length, 0)
})
