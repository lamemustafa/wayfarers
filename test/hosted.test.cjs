'use strict'
const test = require('node:test'),
  A = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { mkdtempSync, rmSync } = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { pathToFileURL } = require('node:url')
const lobby = require('../server/lobby.cjs')
const E = require('../server/app/engine.cjs')

class MemoryR2 {
  constructor() {
    this.items = new Map()
    this.serial = 0
    this.puts = 0
  }
  object(item) {
    return item && { etag: item.etag, json: async () => JSON.parse(item.body) }
  }
  async get(key) {
    return this.object(this.items.get(key))
  }
  async list({ prefix, limit }) {
    const all = [...this.items]
      .filter(([key]) => key.startsWith(prefix))
      .sort(([a], [b]) => a.localeCompare(b))
    return {
      objects: all
        .slice(0, limit)
        .map(([key, item]) => ({ key, etag: item.etag, customMetadata: item.customMetadata })),
      truncated: all.length > limit,
    }
  }
  async put(key, body, { onlyIf, customMetadata }) {
    const old = this.items.get(key),
      absent = onlyIf instanceof Headers && onlyIf.get('If-None-Match') === '*'
    if ((absent && old) || (!absent && (!old || old.etag !== onlyIf.etagMatches))) return null
    this.puts++
    this.items.set(key, { body, customMetadata, etag: 'e' + ++this.serial })
    return { key }
  }
  legacy(room) {
    this.items.set('game/' + room.code + '.json', { body: JSON.stringify(room), etag: 'e' + ++this.serial })
  }
  latest(code) {
    const prefix = 'slots/v1/' + code + '/'
    const found = [...this.items]
      .filter(([key]) => key.startsWith(prefix))
      .map(([, item]) => JSON.parse(item.body))
    return found.sort((a, b) => b.revision - a.revision)[0]
  }
}

const key = () => crypto.randomUUID().replaceAll('-', '')
const origin = 'https://worker.test'

test('bundled Worker preserves legacy rooms and carries a protected room through its rounds', async (context) => {
  const dir = mkdtempSync(join(tmpdir(), 'wayfarers-hosted-'))
  try {
    const output = join(dir, 'worker.mjs')
    const built = spawnSync(process.execPath, ['build.mjs', output], {
      cwd: join(__dirname, '..'),
      encoding: 'utf8',
    })
    A.equal(built.status, 0, built.stderr)
    const worker = (await import(pathToFileURL(output).href)).default
    const bucket = new MemoryR2(),
      env = { BUCKET: bucket }
    async function post(command, status = 200) {
      const request = new Request(origin + '/table', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify(command),
      })
      const reply = await worker.fetch(request, env)
      A.equal(reply.status, status, command.op)
      if (status !== 200) return
      const value = await reply.json()
      A(!JSON.stringify(value).includes(command.ticket), 'seat key leaked')
      return value
    }

    // This room predates rotating storage. It must continue using its original
    // object, including a normal lobby mutation, with no slot migration.
    const oldTicket = key(),
      old = lobby.host(key(), oldTicket, 0, 1)
    bucket.legacy(old)
    const oldView = await post({ op: 'look', code: old.code, ticket: oldTicket })
    A.equal(oldView.config.seed, old.config.seed)
    // Only our public client may read its own projected seat across sites.
    const canonical = 'https://wayfarers-play.pages.dev'
    const reconnect = (site, method = 'POST') =>
      worker.fetch(
        new Request(origin + '/table', {
          method,
          headers: { origin: site, 'content-type': 'application/json' },
          body:
            method === 'POST' ? JSON.stringify({ op: 'look', code: old.code, ticket: oldTicket }) : undefined,
        }),
        env
      )
    const check = await reconnect(canonical, 'OPTIONS')
    A.equal(check.status, 204)
    A.equal(check.headers.get('access-control-allow-origin'), canonical)
    const restored = await reconnect(canonical)
    A.equal(restored.headers.get('access-control-allow-origin'), canonical)
    A.equal(restored.headers.get('access-control-allow-credentials'), null)
    A.deepEqual(await restored.json(), oldView)
    for (const method of ['OPTIONS', 'POST']) {
      const wrong = await reconnect(canonical + '.example.org', method)
      A.equal(wrong.status, 403)
      A.equal(wrong.headers.get('access-control-allow-origin'), null)
    }
    const oldChanged = await post({
      op: 'bot',
      code: old.code,
      ticket: oldTicket,
      version: oldView.version,
      clan: 1,
    })
    A.deepEqual(oldChanged.bots, [1])
    A(bucket.items.has('game/' + old.code + '.json'))
    A.equal(
      [...bucket.items.keys()].some((k) => k.startsWith('slots/v1/' + old.code + '/')),
      false
    )

    const a = key(),
      b = key()
    const hosted = await post({ op: 'host', ticket: a, clan: 0 })
    A(hosted.secure)
    A(!('seed' in hosted.config))
    A.equal(bucket.items.has('game/' + hosted.code + '.json'), false)
    A(bucket.latest(hosted.code).secure)

    const joined = await post({ op: 'join', code: hosted.code, ticket: b, clan: 1 })
    const configured = await post({
      op: 'world',
      code: hosted.code,
      ticket: a,
      version: joined.version,
      policy: { ...joined.policy, pace: 0 },
      config: { ...joined.config, seed: 1, spread: true },
    })
    const started = await post({ op: 'start', code: hosted.code, ticket: a, version: configured.version })
    A(started.secure)
    A(!JSON.stringify(started).includes('"seed"'), 'protected start leaked generator seed')
    const room = bucket.latest(hosted.code)
    const orders = [0, 1].map((p) => E.compile(room.s, p).map((order) => order.req))
    A(
      orders.every((list) => list.length > 0),
      'fixture must offer both players legal orders'
    )

    const draft = await post({
      op: 'draft',
      code: hosted.code,
      ticket: a,
      version: started.version,
      groups: [orders[0]],
    })
    A.equal(draft.accepted, orders[0].length)
    A(draft.preview, 'accepted draft should reload as a protected preview')
    const reload = await post({ op: 'look', code: hosted.code, ticket: a })
    A.deepEqual(reload.preview, draft.preview)
    const other = await post({ op: 'look', code: hosted.code, ticket: b })
    A.deepEqual(other.draft, [])
    A.equal(other.preview, undefined)

    const lockA = await post({
      op: 'end',
      code: hosted.code,
      ticket: a,
      version: started.version,
      moves: orders[0],
    })
    A(lockA.locked)
    const lockB = await post({
      op: 'end',
      code: hosted.code,
      ticket: b,
      version: started.version,
      moves: orders[1],
    })
    A.equal(lockB.s.round, 2)
    A.equal(lockB.version, started.version + 1)
    const settled = bucket.latest(hosted.code),
      puts = bucket.puts
    const repeated = await post({
      op: 'end',
      code: hosted.code,
      ticket: b,
      version: started.version,
      moves: orders[1],
    })
    A.equal(repeated.version, started.version + 1)
    A.equal(bucket.puts, puts, 'stale second lock must not advance or rewrite the room')
    A.deepEqual(bucket.latest(hosted.code), settled)
    const next = await post({ op: 'look', code: hosted.code, ticket: a, version: started.version })
    A.equal(next.version, started.version + 1)
    A.equal(next.s.round, 2)

    // The same room survives a player who stays away, then one who leaves.
    const waiting = await post({ op: 'end', code: hosted.code, ticket: a, version: next.version, moves: [] })
    A(waiting.locked)
    A(waiting.cover > Date.now())
    const cover = { op: 'cover', code: hosted.code, ticket: a, version: waiting.version }
    await post(cover, 409)
    A.equal(bucket.latest(hosted.code).s.round, 2, 'too early to cover')
    context.mock.method(Date, 'now', () => waiting.cover)
    const covered = await post(cover)
    A.equal(covered.s.round, 3)
    const left = await post({ op: 'resign', code: hosted.code, ticket: b })
    A.deepEqual([left.seat, left.resigned, left.s], [-1, true, undefined])
    const alone = await post({ op: 'end', code: hosted.code, ticket: a, version: covered.version, moves: [] })
    A.equal(alone.s.round, 4)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
