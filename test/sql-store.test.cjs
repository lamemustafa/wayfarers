const test = require('node:test')
const assert = require('node:assert/strict')

test('optional SQLite host isolates rooms and rejects stale and duplicate writes after slot wrap', async (t) => {
  const sqlite = process.getBuiltinModule('node:sqlite')
  if (!sqlite) return t.skip('SQLite integration requires a Node version with node:sqlite')
  const { sqlStore } = await import('../deploy/sql-store.mjs')
  const db = new sqlite.DatabaseSync(':memory:')
  t.after(() => db.close())
  const sql = {
    exec(query, ...values) {
      if (/^CREATE/.test(query)) return db.exec(query)
      return { toArray: () => db.prepare(query).all(...values) }
    },
  }
  const store = sqlStore(sql)
  const a = { secure: true, code: 'a'.repeat(32), counter: 0 },
    b = { secure: true, code: 'b'.repeat(32) }
  assert.equal(store.load(a.code), null)
  assert.equal(store.save(a, null), true)
  assert.equal(store.save(a, null), false)
  assert.equal(store.save(b, null), true)
  const stale = store.load(a.code)
  for (let counter = 1; counter <= 21; counter++) assert.ok(store.save({ ...a, counter }, counter))
  assert.equal(store.save(stale.value, stale.tag), false)
  assert.equal(store.save(stale.value, null), false)
  assert.throws(() => store.save({ ...a, secure: false }, 22))
  assert.equal(sqlStore(sql).load(a.code).value.counter, 21)
  assert.deepEqual(store.load(b.code), { tag: 1, value: { ...b, revision: 1 } })
  assert.equal(db.prepare('SELECT count(*) AS n FROM rooms').get().n, 9)
})
