'use strict'
const assert = require('node:assert/strict')
const test = require('node:test')
const { G } = require('../server/app/engine.cjs')
const captain = require('../server/app/captain.cjs')

function start(count = 3, style = 'dominion') {
  return G.start(397257, 0, 0, count, 0, 0, {
    mode: 'watch', style, roam: true, rival: 1, humans: 1,
  })
}

test('only fresh Domination campaigns with at least three seats use harbour routes', () => {
  assert.equal(start().portRoutes, 1)
  assert.equal(start(4).portRoutes, 1)
  assert.equal(start(2).portRoutes, undefined)
  assert.equal(start(3, 'crown').portRoutes, undefined)
  const prior = start()
  delete prior.portRoutes
  G.migrate(prior)
  assert.equal(prior.portRoutes, undefined)
})

// Full Estuary replay. A deep channel separates a melee column from
// both capitals. Boarding at 28 is a real order, paid for by this side.
function cross(s, limit) {
  const log = []
  while (s.winner === null && s.round <= limit) {
    for (const a of captain.plan(s)) {
      const actor = G.unit(s, a.i)
      assert.ok(G.legal(s, a))
      if (s.turn === 2 && (a.board || a.land || (a.wall && a.kill))) {
        log.push([s.round, actor.id, a.board ? 'board' : a.land ? 'land' : 'capture', a.j])
      }
      assert.ok(G.execute(s, a))
      if (s.winner !== null) break
    }
    if (s.winner === null) G.end(s)
  }
  return log
}
test('a column can embark at its own port and take both capitals on an Estuary', () => {
  const s = start()
  const log = cross(s, 45)
  assert.ok(log.some(([r, id, action, at]) => r === 34 && id === 31 && action === 'board' && at === 28))
  assert.deepEqual(log.filter(([, id]) => id === 31).slice(-2), [[37, 31, 'land', 143], [38, 31, 'capture', 160]])
  assert.deepEqual(log.at(-1), [42, 34, 'capture', 172])
  assert.equal(s.winner, 2)
  const old = start()
  delete old.portRoutes
  const prior = cross(old, 45)
  assert.equal(prior.some(([r,,action]) => r >= 30 && action === 'board'), false)
  assert.equal(old.winner, null)
})
