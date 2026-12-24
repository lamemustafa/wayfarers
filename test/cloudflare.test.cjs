const { test } = require('node:test')
const A = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const table = require('../server/api.cjs')
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8')

test('production target keeps the same Worker, SQLite class, coordinator and bindings', () => {
  const config = JSON.parse(read('wrangler.jsonc'))
  A.equal(config.name, 'wayfarers-game')
  A.equal(config.workers_dev, true)
  A.equal(config.assets.binding, 'ASSETS')
  A.equal(config.assets.directory, './docs')
  A.equal(config.assets.html_handling, 'none')
  A.deepEqual(
    config.durable_objects.bindings.find((b) => b.name === 'ROOMS'),
    { name: 'ROOMS', class_name: 'WayfarersRooms' }
  )
  A.deepEqual(config.migrations[0], { tag: 'v1', new_sqlite_classes: ['WayfarersRooms'] })
  A.match(read(config.main), /ROOMS\.getByName\(['"]wayfarers-v1['"]\)/)
})

test('the SQLite room API reopens a locked game, keeps seats private and resolves once', async (t) => {
  const sqlite = process.getBuiltinModule('node:sqlite')
  if (!sqlite) return t.skip('SQLite integration requires a Node version with node:sqlite')
  const { sqlStore } = await import('../deploy/sql-store.mjs')
  const db = new sqlite.DatabaseSync(':memory:')
  t.after(() => db.close())
  const sql = {
    exec(q, ...args) {
      if (/^CREATE/.test(q)) return db.exec(q)
      return { toArray: () => db.prepare(q).all(...args) }
    },
  }
  // Recreate the adapter before every call. No in-memory cache may be required.
  const origin = 'https://restore.invalid'
  const send = async (ticket, op, body = {}) => {
    const response = await table(
      new Request(origin + '/table', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ op, ticket, ...body }),
      }),
      sqlStore(sql)
    )
    A.equal(response.status, 200, op)
    const data = await response.json()
    A(!JSON.stringify(data).includes(ticket))
    A(!JSON.stringify(data).includes('"seed"'))
    return data
  }
  const first = 'a'.repeat(32),
    second = 'b'.repeat(32),
    outside = 'c'.repeat(32)
  const { code } = await send(first, 'host', { clan: 0 })
  const joined = await send(second, 'join', { code, clan: 1 })
  const start = await send(first, 'start', { code, version: joined.version })
  A.ok(start.secure)
  const submit = { code, version: start.version, moves: [] }
  await send(first, 'end', submit)
  const revision = sqlStore(sql).load(code).tag
  const loaded = await send(first, 'look', { code })
  A.equal(loaded.seat, 0)
  A.equal(loaded.s.round, 1)
  A.ok(loaded.s.chart.terrain.includes(null))
  A.equal((await send(outside, 'look', { code })).s, undefined)
  A.equal(sqlStore(sql).load(code).tag, revision)
  await send(second, 'end', submit)
  const finished = await send(second, 'look', { code })
  A.equal(finished.seat, 1)
  A.equal(finished.s.round, 2)
  A.equal(finished.version, start.version + 1)
  const tag = sqlStore(sql).load(code).tag
  await send(second, 'end', submit)
  A.equal(sqlStore(sql).load(code).tag, tag)
  A.equal((await send(first, 'look', { code })).s.round, 2)
})
