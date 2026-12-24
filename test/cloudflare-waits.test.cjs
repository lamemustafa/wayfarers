const { test } = require('node:test')
const A = require('node:assert/strict')
const { setImmediate: tick } = require('node:timers/promises')
const api = require('../server/api.cjs')
const E = require('../server/app/engine.cjs')

async function pair() {
  const { withWaits } = await import('../deploy/waits.mjs')
  const origin = 'https://game.invalid'
  const tickets = ['a', 'b', 'c'].map((s) => s.repeat(32))
  let value, tag = null, code, version
  const store = withWaits({
    load(id) {
      return id === code && { value: structuredClone(value), tag }
    },
    save(room, prev) {
      if (prev !== tag) return false
      value = structuredClone(room)
      tag++
      return true
    },
  })
  async function send(p, op, extra, signal) {
    const request = new Request(origin + '/table', {
      method: 'POST', signal,
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ ticket: tickets[p], op, code, version, ...extra }),
    })
    const res = await api(request, store)
    if (signal?.aborted) return
    A.equal(res.status, 200, op)
    const text = await res.text()
    for (const t of tickets) A(!text.includes(t))
    A(!text.includes('"seed"'))
    return JSON.parse(text)
  }
  code = (await send(0, 'host', { clan: 0 })).code
  version = (await send(1, 'join', { clan: 1 })).version
  return {
    send, get room() { return value }, get writes() { return tag },
    async start() { version = (await send(0, 'start')).version },
  }
}

test('unchanged Cloudflare reads wait for public progress, never a private draft', { timeout: 4000 }, async () => {
  const g = await pair()
  const { send } = g
  A.equal((await send(2, 'look', { cursor: '' })).cursor, undefined)
  const lobby = await send(1, 'look', { cursor: '' })
  const join = send(1, 'look', { cursor: lobby.cursor })
  await tick()
  await g.start()
  A.equal((await join).s.round, 1)
  const legacy = await send(1, 'status')
  A.equal(legacy.cursor, undefined)
  const { cursor } = await send(1, 'status', { cursor: '' })
  A(cursor)
  let woke = false
  const watch = send(1, 'status', { cursor }).then((d) => { woke = true; return d })
  await tick()
  const moves = E.compile(g.room.s, 0).slice(0, 1).map((o) => o.req)
  A.equal(moves.length, 1)
  const before = g.writes
  A.equal((await send(0, 'draft', { groups: [moves] })).accepted, 1)
  await tick()
  A.equal(woke, false)
  await send(0, 'end', { moves })
  const update = await watch
  A.equal(update.sealed, 1)
  A.equal(update.accepted, 0)
  A(!update.preview && !update.s && !update.draft)
  A.notEqual(update.cursor, cursor)
  // The change happened between the prior response and subscribing again.
  A.equal((await send(1, 'status', { cursor })).sealed, 1)
  const lock = await send(0, 'read', { locked: true, cursor: '' })
  const waiting = send(0, 'read', { locked: true, cursor: lock.cursor })
  await tick()
  await send(1, 'end', { moves: [] })
  const next = await waiting
  A.equal(next.s.round, 2)
  A.equal(next.s.chart.player, 0)
  A.equal(g.writes, before + 3)
})

test('disconnected readers release slots and deadlines still resolve once', { timeout: 4000 }, async () => {
  const g = await pair()
  await g.start()
  const { send } = g
  const { cursor } = await send(1, 'status', { cursor: '' })
  const start = g.writes
  for (let i = 0; i < 3; i++) {
    const ac = new AbortController()
    const read = send(1, 'status', { cursor }, ac.signal)
    await tick()
    ac.abort()
    await read
  }
  A.equal(g.writes, start)
  await send(0, 'end', { moves: [] })
  // Bring the last seat's existing clock near expiry in this in-memory fixture.
  g.room.deadlines[1] = Date.now() + 100
  const lock = await send(0, 'read', { locked: true, cursor: '' })
  const last = await send(1, 'status', { cursor: '' })
  const [a, b] = await Promise.all([
    send(0, 'read', { locked: true, cursor: lock.cursor }),
    send(1, 'status', { cursor: last.cursor }),
  ])
  A.equal(a.s.round, 2)
  A.equal(b.s.round, 2)
  A.equal(b.report.timedOut, true)
  A.equal(g.writes, start + 2)
})

test('the new adapter and fallback reopen the same SQLite draft, lock and result', async (t) => {
  const sqlite = process.getBuiltinModule('node:sqlite')
  if (!sqlite) return t.skip('SQLite integration requires a Node version with node:sqlite')
  const { DatabaseSync } = sqlite
  const { sqlStore } = await import('../deploy/sql-store.mjs')
  const { withWaits } = await import('../deploy/waits.mjs')
  const db = new DatabaseSync(':memory:')
  const sql = {
    exec(q, ...args) {
      if (q.startsWith('CREATE')) return db.exec(q)
      return { toArray: () => db.prepare(q).all(...args) }
    },
  }
  try {
    const origin = 'https://restore.invalid'
    const old = sqlStore(sql)
    const next = withWaits(sqlStore(sql))
    const tickets = ['d', 'e'].map((s) => s.repeat(32))
    let code, version
    async function cmd(store, p, op, args) {
      const r = await api(new Request(origin + '/table', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ ticket: tickets[p], code, version, op, ...args }),
      }), store)
      A.equal(r.status, 200)
      // Wall-clock sampling changes between reads. Compare every other field.
      const { now, ...view } = await r.json()
      A(now === undefined || Number.isFinite(now))
      return view
    }
    code = (await cmd(old, 0, 'host', { clan: 0 })).code
    version = (await cmd(old, 1, 'join', { clan: 2 })).version
    version = (await cmd(old, 0, 'start')).version
    const moves = E.compile(old.load(code).value.s, 0).slice(0, 1).map((o) => o.req)
    A.equal(moves.length, 1)
    await cmd(old, 0, 'draft', { groups: [moves] })
    await cmd(old, 1, 'end', { moves: [] })
    const tag = old.load(code).tag
    for (const seat of [0, 1]) {
      const view = await cmd(old, seat, 'look')
      A.equal(view.locked, seat === 1)
      A.deepEqual(view, await cmd(next, seat, 'look'))
    }
    A.equal(next.load(code).tag, tag)
    A.equal((await cmd(next, 0, 'end', { moves })).s.round, 2)
    const reopened = sqlStore(sql)
    for (const seat of [0, 1]) {
      A.deepEqual(await cmd(reopened, seat, 'look'), await cmd(next, seat, 'look'))
    }
    await cmd(reopened, 0, 'end', { moves })
    A.equal(reopened.load(code).tag, tag + 1)
  } finally {
    db.close()
  }
})
