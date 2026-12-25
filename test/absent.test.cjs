'use strict'
// A room without a clock must survive a player who never comes back.
const test = require('node:test')
const A = require('node:assert/strict')
const lobby = require('../server/lobby.cjs')
const { response } = require('../server/visibility.cjs')
const G = require('../server/app/round.cjs')
const HOUR = 3600000
const ids = ['a', 'b', 'c'].map((x) => x.repeat(32))

function table({ people = 2, pace = 0, secure = true } = {}) {
  let room = { ...lobby.host('f'.repeat(32), ids[0], 0, 0), secure }
  let clock = 1000
  const call = (seat, op, more = {}) => {
    const x = { code: room.code, ticket: ids[seat], op, ...more }
    const out = lobby.run(room, x, clock, (next) => (room = JSON.parse(JSON.stringify(next))))
    return out && response(room, x, out)
  }
  const now = (seat, op, more) => call(seat, op, { version: room.version, ...more })
  for (let i = 1; i < people; i++) call(i, 'join', { clan: i })
  now(0, 'bot', { clan: 3 })
  now(0, 'world', { config: { ...room.config, seed: 7 }, policy: { quiet: 0, pace } })
  now(0, 'start')
  A(room.s, 'the room started')
  return {
    call,
    now,
    lock: (seat, moves = []) => now(seat, 'end', { moves }),
    wait: (ms) => (clock += ms),
    get room() {
      return room
    },
    set room(value) {
      room = value
    },
  }
}
const step = (s, p) => {
  const u = G.army(s, p)[0]
  const { k, i, j, v } = G.field(s, u).find((x) => x.k === 'go')
  return { k, i, j, v }
}

test('a locked player can hand a missing seat to the bot after an hour', () => {
  const t = table()
  const locked = t.lock(0)
  A.equal(locked.locked, true)
  A.equal(locked.cover, 1000 + HOUR)
  A.equal(t.now(1, 'look').cover, 0, 'only a locked player waits')
  t.wait(HOUR - 1)
  t.now(0, 'cover')
  A.equal(t.room.s.round, 1, 'too early')
  t.wait(1)
  A.equal(t.now(1, 'cover')?.s?.round ?? t.room.s.round, 1, 'an unlocked player cannot')
  t.now(0, 'cover')
  A.equal(t.room.s.round, 2)
  A.equal(t.lock(0).s.round, 3, 'the bot keeps the seat while the player is away')
  const back = t.call(1, 'look')
  A.equal(back.s.round, 3)
  A.match(back.report.notes[0], /bot played/i)
  A.equal(t.lock(0).s.round, 3, 'a returning player is waited for again')
  A.equal(t.lock(1).s.round, 4)
})

test('covering keeps orders the missing player already saved', () => {
  const t = table()
  const move = step(t.call(1, 'look').s, 1)
  t.now(1, 'draft', { groups: [[move]] })
  const crew = G.unit(t.room.s, move.i).id
  t.lock(0)
  t.wait(HOUR)
  t.now(0, 'cover')
  A.equal(t.room.s.units.find((u) => u.id === crew).at, move.j)
})

test('rooms with a clock never offer cover', () => {
  const t = table({ pace: 45 })
  A.equal(t.lock(0).cover, 0)
  A(t.room.deadlines[1])
})

test('resigning frees everyone else, for good', () => {
  const t = table({ people: 3 })
  t.lock(0)
  t.lock(1)
  A.equal(t.room.s.round, 1)
  const left = t.call(2, 'resign')
  A.deepEqual([left.seat, left.resigned, left.s], [-1, true, undefined])
  A.equal(t.room.s.round, 2)
  A.equal(t.call(2, 'look').s, undefined, 'a resigned seat sees nothing more')
  A.equal(t.now(2, 'end', { moves: [] }), undefined)
  A.equal(t.call(0, 'look').total, 2)
  t.lock(0)
  A.equal(t.lock(1).s.round, 3)
})

test('a resigned seat takes no clock and answers diplomacy as a bot', () => {
  const t = table({ pace: 45, people: 3 })
  t.lock(0)
  t.call(1, 'resign')
  A.equal(t.room.deadlines[1], undefined)
  t.room.s.sides[0].met[1] = t.room.s.sides[1].met[0] = 1
  A.equal(t.call(0, 'look').neighbors.find((n) => n.p === 1).bot, true)
})

test('the game ends when every player has resigned', () => {
  const t = table()
  t.call(0, 'resign')
  A.equal(t.room.s.winner, null)
  t.call(1, 'resign')
  A.equal(t.room.s.winner, -1)
  A.equal(t.room.s.reason, 'noHumans')
})

test('an open tab left alone does not count as coming back', () => {
  const t = table()
  t.lock(0)
  t.wait(HOUR)
  t.now(0, 'cover')
  t.now(1, 'status', { locked: false })
  A.equal(t.lock(0).s.round, 3)
  const move = step(t.call(1, 'status').s, 1)
  t.now(1, 'draft', { groups: [[move]] })
  A.equal(t.lock(0).s.round, 3, 'giving an order does')
})

test('no round plays while every remaining player is away', () => {
  const t = table()
  t.lock(0)
  t.wait(HOUR)
  t.now(0, 'cover')
  t.call(0, 'resign')
  A.equal(t.room.s.round, 2)
  t.call(1, 'look')
  A.equal(t.lock(1).s.round, 3)
})

test('rooms saved before these fields still work', () => {
  const t = table({ secure: false })
  t.lock(0)
  for (const key of ['away', 'resigned', 'since']) delete t.room[key]
  t.wait(HOUR)
  t.now(0, 'cover')
  A.equal(t.room.s.round, 2)
})

test('a second lock with other orders says so', () => {
  const t = table()
  const move = step(t.call(0, 'look').s, 0)
  A.equal(t.lock(0, [move]).conflictingDevice, undefined)
  A.equal(t.lock(0, [move]).conflictingDevice, undefined, 'a retry is not a conflict')
  A.equal(t.lock(0, []).conflictingDevice, true)
  A.equal(t.room.plans[0].length, 1, 'the first lock stands')
})
