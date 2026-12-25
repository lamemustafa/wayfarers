const test = require('node:test')
const assert = require('node:assert/strict')
const G = require('../server/app/round.cjs')
const Captain = require('../server/app/captain.cjs')
const rooms = require('../server/protocol.cjs')
const options = { style: 'dominion', roam: true, rival: 1 }

test('late Domination has no new survey orders, even when loading an earlier campaign', () => {
  for (const mode of ['solo', 'pass', 'watch', 'room']) {
    const s = G.start(44, 0, 0, 3, 0, 0, { ...options, mode, humans: 2 })
    s.round = G.W(s).limit
    assert.ok(G.lastWatch(s))
    const u = G.army(s)[0]
    const req = { k: 'signal', i: u.at, j: u.at, v: 0 }
    assert.equal(G.legal(s, req), undefined)
    delete s.crewSearch
    if (mode !== 'room') assert.equal(G.legal(s, req), undefined)
    assert.deepEqual(G.winds(s, u), [])
    assert.equal(
      G.field(s, u).some((a) => a.k === 'signal'),
      false
    )
    for (const order of Captain.plan(s)) {
      assert.notEqual(order.k, 'signal')
      assert.ok(G.execute(s, order))
    }
  }
})

test('only an acknowledged legacy room order can finish, once, with the original cost', () => {
  const s = G.start(44, 0, 0, 3, 0, 0, { ...options, mode: 'room', humans: 3 })
  delete s.crewSearch
  let room = rooms.open({ policy: { quiet: 0, pace: 0 }, version: 1 }, s, 1)
  room.s.round = G.W(s).limit
  const i = G.army(room.s, 0)[0].at
  const req = { k: 'signal', i, j: i, v: 0 }
  const logs = room.s.sides[0].stock[1]
  assert.ok(G.legal(room.s, req))
  const send = (p, x) => rooms.request(room, p, { version: room.version, ...x }, (t) => (room = t), 2)
  assert.equal(send(0, { op: 'draft', groups: [[req]] }), undefined)
  assert.equal(send(0, { op: 'end', moves: [req] }), undefined)
  assert.deepEqual(room.drafts, {})
  assert.deepEqual(room.plans, {})
  room.drafts[0] = [[req]]
  assert.equal(send(0, { op: 'end', moves: [] }), undefined)
  send(0, { op: 'end', moves: [req] })
  assert.deepEqual(room.plans[0], [req])
  send(1, { op: 'end', moves: [] })
  send(2, { op: 'end', moves: [] })
  assert.equal(room.report[0].done, 1)
  assert.equal(room.s.sides[0].stock[1], logs - 2)
  assert.equal(room.s.crewSearch, true)
  assert.equal(G.legal(room.s, req), undefined)
})

test('an ordinary marked move never opens a route dialog, even during the room guide', async () => {
  const { createTap } = await import('../client/map/tap-controller.mjs')
  const { stepHint } = await import('../client/map/step-hint.mjs')
  const s = G.start(44, 0, 0, 3, 0, 0, { ...options, mode: 'room', humans: 2 })
  const u = G.army(s, 0)[0]
  const opts = G.field(s, u)
  const a = opts.find((a) => a.k === 'go' && !a.stop)
  const out = []
  const session = { game: s, player: 0 }
  let mark
  const tap = createTap({
    G,
    session,
    planning: true,
    v: { opts, sel: u.at, cam: { z: 1 } },
    panel: {},
    looking: () => false,
    canAct: () => true,
    inView: () => true,
    $: () => ({}),
    Guide: { picked: () => false, on: true },
    commit: (a) => out.push(a),
    preview: () => assert.fail('unexpected modal'),
    markMove: (a) => {
      if (mark === a) return true
      mark = a
      return false
    },
  })
  tap(a.j)
  assert.deepEqual(out, [a])
  session.previewMoves = true
  tap(a.j)
  assert.deepEqual(out, [a])
  tap(a.j)
  assert.deepEqual(out, [a, a])
  assert.match(stepHint(a), /still act/)
  assert.match(stepHint({ path: [1, 2], stop: true }), /Move only/)
  assert.match(stepHint({ path: [1, 2], stride: true }), /still act/)
  assert.match(stepHint({ path: [1, 2], stop: false }), /Fish only/)
  assert.match(stepHint({ path: [1, 2], pilot: true }), /Gather on landing/)
})

test('legal solo loss can be watched through conquest without changing the original result', async () => {
  const { continueAfterLoss } = await import('../client/spectate/continuation.mjs')
  const s = G.start(24, 0, 0, 3, 0, 0, { ...options, mode: 'solo' })
  function play(board) {
    for (let n = 0; n < 160 && board.winner === null; n++) {
      if (board.turn !== 0)
        for (const order of Captain.plan(board)) {
          assert.ok(G.execute(board, order))
          if (board.winner !== null) break
        }
      G.end(board)
    }
  }
  assert.equal(continueAfterLoss(s), null)
  play(s)
  assert.equal(s.reason, 'exile')
  const official = structuredClone(s)
  assert.equal(continueAfterLoss(s, {}), null)
  const copy = continueAfterLoss(s)
  assert.equal(copy.mode, 'watch')
  play(copy)
  assert.equal(copy.reason, 'conquest')
  assert.equal(continueAfterLoss(copy), null)
  assert.deepEqual(s, official)
})
