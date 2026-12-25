const { test } = require('node:test')
const A = require('node:assert/strict')
const G = require('../server/app/round.cjs')
const root = 'https://wayfarers-play.pages.dev'
const key = (i) => String(i).repeat(64),
  laptop = key(1),
  phone = key(2),
  other = key(3)
const wire = (x, origin = root) =>
  new Request(root + '/handoff', {
    method: 'POST',
    body: JSON.stringify(x),
    headers: { origin, 'content-type': 'application/json' },
  })

async function fixture() {
  const { handoffs } = await import('../deploy/handoff.mjs')
  let now = 0
  const relay = handoffs(() => now),
    send = (x) => relay(wire(x))
  const { code } = await (await send({ key: laptop, op: 'begin' })).json()
  const ask = async (key, op, extra = {}) => send({ key, code, op, ...extra })
  const ok = async (...args) => {
    const r = await ask(...args)
    A.equal(r.status, 200)
    A.equal(r.headers.get('cache-control'), 'no-store')
    return r.json()
  }
  const denied = async (...args) => {
    const r = await ask(...args)
    A(r.status >= 400)
    A.deepEqual(await r.json(), { error: 'unavailable' })
  }
  return { relay, send, code, ask, ok, denied, at: (n) => (now = n) }
}
test('production handoff requires its exact Pages binding, route, POST and same origin', async () => {
  const { onRequest } = await import('../deploy/pages/functions/handoff.js')
  const { relay } = await fixture()
  const f = (request, env = { GAME: { fetch: relay } }) => onRequest({ request, env })
  const x = { op: 'begin', key: other }
  A.equal((await f(wire(x))).status, 200)
  A.equal((await f(wire(x), {})).status, 503)
  for (const request of [
    wire(x, 'null'),
    wire(x, 'https://elsewhere.invalid'),
    new Request(root + '/handoff'),
    new Request(root + '/table', wire(x)),
    new Request(root + '/handoff?x', wire(x)),
    new Request('https://preview.wayfarers-play.pages.dev/handoff', wire(x)),
  ])
    A.equal((await f(request)).status, 403)
})
test('public code pairs once, only first receiver sees challenge, approval is required before content', async () => {
  const { code, ok, ask, denied } = await fixture()
  A.equal((await ok(laptop, 'begin')).code, code)
  const claims = await Promise.all([ask(phone, 'pair'), ask(other, 'pair')])
  const winner = claims[0].ok ? phone : other,
    loser = winner === phone ? other : phone
  A.equal(claims.filter((x) => x.ok).length, 1)
  const { check } = await ok(winner, 'pair')
  A.match(check, /^\d{6}$/)
  A.equal((await ok(winner, 'pair')).check, check)
  A.equal((await ok(laptop, 'status')).check, undefined)
  for (const op of ['read', 'pair', 'status', 'cancel', 'approve', 'upload', 'ack'])
    await denied(loser, op, { check })
  await denied(winner, 'approve', { check })
  await denied(laptop, 'upload', { data: 'test' })
  await denied(winner, 'read')
  await denied(laptop, 'approve', { check: check === '000000' ? '111111' : '000000' })
  await denied(laptop, 'approve', { check })
  await denied(winner, 'read')
  A.equal((await ok(laptop, 'status')).phase, 'closed')
})
test('lost replies retry the same immutable game with the same roles; ack and cancel cannot recreate it', async () => {
  const { ok, denied, code } = await fixture()
  const { check } = await ok(phone, 'pair')
  for (let i = 0; i < 2; i++) A.equal((await ok(laptop, 'approve', { check })).phase, 'approved')
  const second = await fixture()
  await second.denied(phone, 'read', { code })
  await denied(phone, 'upload', { data: 'test' })
  for (let i = 0; i < 2; i++) A.equal((await ok(laptop, 'upload', { data: 'test' })).phase, 'sent')
  await denied(laptop, 'upload', { data: 'junk' })
  await denied(laptop, 'read')
  await denied(other, 'read')
  await denied(laptop, 'ack')
  for (let i = 0; i < 2; i++) A.equal((await ok(phone, 'read')).data, 'test')
  for (let i = 0; i < 2; i++) A.equal((await ok(phone, 'ack')).phase, 'saved')
  await denied(phone, 'read')
  await denied(laptop, 'approve', { check })
  A.equal((await ok(laptop, 'cancel')).phase, 'saved')
})
test('fixed expiry, eviction, cancel and rate limits fail closed, including oversized packets', async () => {
  for (const stop of ['expired', 'cancel', 'restart']) {
    const { ok, denied, code, at, relay } = await fixture()
    at(150000)
    const { check, left } = await ok(phone, 'pair')
    A.equal(left, 30000)
    await ok(laptop, 'approve', { check })
    await denied(laptop, 'upload', { data: 'x'.repeat(1024 * 1024 + 1) })
    await denied(laptop, 'upload', { data: 'x'.repeat(1024 * 1024 + 2000) })
    await ok(laptop, 'upload', { data: 'test' })
    if (stop === 'expired') at(180000)
    if (stop === 'cancel') await ok(laptop, 'cancel')
    if (stop === 'restart') {
      const { handoffs } = await import('../deploy/handoff.mjs')
      A.equal((await handoffs()(wire({ op: 'read', key: phone, code }))).status, 403)
      continue
    }
    await denied(phone, 'read')
    await denied(laptop, 'upload', { data: 'test' })
    for (let i = 0; i < 30; i++) await relay(wire({ op: 'pair', code, key: other }))
    A.equal((await relay(wire({ op: 'pair', code, key: other }))).status, 429)
  }
})

function memory(entries = []) {
  const m = new Map(entries)
  return {
    m,
    get length() {
      return m.size
    },
    key: (i) => Array.from(m.keys())[i],
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
  }
}
function save(seed, style = 'dominion', mode = 'solo') {
  const s = G.start(seed, 4, 1, 2, 1, 1, { mode, style, rival: 1, humans: mode === 'pass' ? 2 : 1 })
  const cam = { x: 12, y: 42, z: 1 }
  return { s, cam, history: [{ s: JSON.stringify(s), cam }], parked: [], notes: [] }
}
test('one Ultimate campaign with history, never other slots; retries cannot roll back play', async () => {
  const { choices, installGame, pack, unpack } = await import('../client/persistence/device-game.mjs')
  const { campaignKey, copyPrefix } = await import('../client/persistence/keys.mjs')
  const { readCampaign } = await import('../client/persistence/campaign.mjs')
  for (const [style, mode] of [
    ['dominion', 'solo'],
    ['crown', 'pass'],
    ['wake', 'solo'],
    ['season', 'watch'],
  ]) {
    const raw = JSON.stringify(save(114, style, mode)),
      other = JSON.stringify(save(212))
    const from = memory([
        [campaignKey, raw],
        [campaignKey + '.pass', other],
      ]),
      to = memory([[campaignKey, other]])
    const chosen = choices(from)[0].snapshot()
    const data = await unpack(await pack(chosen))
    A.deepEqual(data, { v: 1, type: 'local', raw })
    const href = await installGame(to, data)
    const k = copyPrefix + new URL(href, root).searchParams.get('save')
    A.equal(to.getItem(campaignKey), other)
    A.equal(to.getItem(k), raw)
    A.equal(readCampaign(to.getItem(k)).session.game.seed, 114)
    to.setItem(k, 'advanced')
    A.equal(await installGame(to, data), href)
    A.equal(to.getItem(k), 'advanced')
  }
})
test('bad coordinates, missing seats, hostile text and malformed history do not write a campaign', async () => {
  const { installGame } = await import('../client/persistence/device-game.mjs')
  const to = memory()
  for (const edit of [
    (z) => (z.s.units[0].at = 9999),
    (z) => (z.s.towns[0].name = '<b>'),
    (z) => z.s.sides.pop(),
    (z) => (z.history[0].s = '{}'),
    (z) => (z.s.mode = 'room'),
    (z) => (z.cam.z = null),
  ]) {
    const z = save(44)
    edit(z)
    await A.rejects(installGame(to, { type: 'local', v: 1, raw: JSON.stringify(z) }))
  }
  A.equal(to.length, 0)
})
test('fixed room service and one seat only; protect other occupants, later drafts and failed writes', async () => {
  const { choices, installGame, pack, unpack } = await import('../client/persistence/device-game.mjs')
  const { recentRoomsKey, roomSlot } = await import('../client/persistence/keys.mjs')
  for (const archive of [false, true]) {
    const code = 'a'.repeat(32),
      row = { code, clan: 1, round: 7, archive },
      k = roomSlot(code, row),
      ticket = 'b'.repeat(32)
    const draft = JSON.stringify({ version: 2, seat: 1, groups: [[{ k: 'go', i: 25, j: 26, v: 0 }]] })
    const from = memory([
      [recentRoomsKey, JSON.stringify([row])],
      [k, ticket],
      [k + '.draft', draft],
    ])
    const data = await unpack(await pack(choices(from)[0].snapshot()))
    const to = memory(),
      link = await installGame(to, data)
    A(!link.includes(ticket))
    A.equal(link, 'game' + (archive ? '?original' : '') + '#join=' + code)
    A.equal(to.getItem(k), ticket)
    A.equal(to.getItem(k + '.draft'), draft)
    to.setItem(k + '.draft', 'newer')
    await installGame(to, data)
    A.equal(to.getItem(k + '.draft'), 'newer')
    await A.rejects(installGame(to, { ...data, ticket: 'c'.repeat(32) }))
    await A.rejects(installGame(to, { ...data, draft: '{"groups":[]}' }))
    A.equal(to.getItem(k), ticket)
    const full = memory(),
      set = full.setItem
    full.setItem = (key, v) => {
      if (key === recentRoomsKey) throw Error()
      set(key, v)
    }
    await A.rejects(installGame(full, data))
    A.equal(full.length, 0)
  }
})
