'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { G } = require('../server/app/engine.cjs')
const { board } = require('../server/visibility.cjs')
const Captain = require('../server/app/captain.cjs')
const { followUp } = require('../client/combat/follow-up.mjs')
const { replyPace } = require('../client/runtime/reply-pace.mjs')

// Play to an actual four-player siege. The Bow defeats the crew on the gate.
// A second Bow has a choice of three targets, including the newly exposed wall.
function siege() {
  const s = G.start(351538, 0, 0, 4, 3, 1, {
    mode: 'solo',
    style: 'dominion',
    roam: true,
    rival: 2,
    humans: 1,
  })
  while (s.winner === null && s.round <= 40) {
    for (const a of Captain.plan(s)) {
      const actor = G.unit(s, a.i)
      assert.ok(G.execute(s, a))
      if (s.round === 40 && s.turn === 0 && a.k === 'hit' && a.i === 142 && a.j === 156) {
        assert.ok(a.kill && !a.wall)
        return { s, actor, last: { k: a.k, i: a.i, j: a.j } }
      }
      if (s.winner !== null) break
    }
    if (s.winner === null) G.end(s)
  }
  assert.fail('expected a legal garrison defeat')
}

test('Follow-up uses a different crew and the current target, without spending a turn', () => {
  const { s, actor, last } = siege()
  const before = JSON.stringify(s)
  const { crew, hit } = followUp(G, s, 0, actor, last)
  assert.notEqual(crew.id, actor.id)
  assert.equal(hit.j, last.j)
  assert.equal(hit.i, crew.at)
  assert.ok(hit.wall && hit.left > 0)
  assert.equal(G.field(s, crew).filter((a) => a.k === 'hit').length, 3)
  assert.ok(G.legal(s, hit))
  assert.equal(JSON.stringify(s), before)
  assert.equal(followUp(G, s, 0, crew, last), undefined)
  assert.equal(followUp(G, s, 1, actor, last), undefined)
  assert.equal(followUp(G, s, 0, actor, { ...last, k: 'go' }), undefined)
  const wall = G.town(s, hit.j).wall
  assert.ok(G.execute(s, hit))
  assert.equal(G.town(s, hit.j).wall, wall - hit.hit)
  assert.ok(actor.done && crew.done)
})

test('A follow-up cannot suggest a hidden target, fatal retaliation or a spent crew', () => {
  const { s: full, last } = siege()
  const s = board(full, 0)
  const actor = G.unit(s, last.i)
  const { crew, hit } = followUp(G, s, 0, actor, last)
  const { visible, options } = s.chart
  // Even a stale order list cannot override the current visibility ceiling.
  const field = { [crew.at]: [hit] }
  options.field = field
  delete visible[last.j]
  const choice = () => followUp(G, s, 0, actor, last)
  assert.equal(choice(), undefined)
  visible[last.j] = true
  assert.equal(choice().crew, crew)
  field[crew.at] = [{ ...hit, left: 0 }]
  assert.equal(choice(), undefined)
  field[crew.at] = [hit]
  crew.done = true
  assert.equal(choice(), undefined)
})

test('Only familiar movement pays for a late hit, never a hidden or ordinary extra action', () => {
  const s = G.start(8, 0, 0, 3, 0, 0, { style: 'dominion' })
  const move = { k: 'go' },
    hit = { k: 'hit' }
  const normal = () => {
    const pace = replyPace(G, s, 0)
    assert.ok(press(pace) === 205)
    assert.ok(press(pace) === 205)
    assert.ok(!pace.show(10, true))
    assert.ok(pace.waitForRival() && pace.waitForRival())
  }
  function press(pace) {
    return pace.pauseAfter(move, 1, true)
  }
  normal()
  s.sides[2].dead = true
  s.sides[0].met[2] = false
  normal()
  s.sides[0].met[2] = true
  const pace = replyPace(G, s, 0)
  assert.ok(pace.waitForRival() && !pace.waitForRival())
  assert.equal(pace.pauseAfter(move, 0, false), 205)
  assert.equal(pace.pauseAfter(hit, 1, false), 360)
  for (let i = 0; i < 4; i++) assert.equal(press(pace), 40)
  assert.ok(!pace.show(10, true))
  assert.equal(press(pace), 40)
  assert.ok(!pace.show(10, false))
  assert.ok(pace.show(10, true))
  assert.equal(pace.pauseAfter(hit, 10, false), 360)
  assert.ok(!pace.show(11, true))
  s.round = G.fireAt(s)
  s.count = 2
  normal()
  s.count = 3
  s.style = 'crown'
  normal()
})
