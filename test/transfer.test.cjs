'use strict'
const test = require('node:test')
const A = require('node:assert/strict')
const G = require('../server/app/round.cjs')
const controls = import('../client/persistence/transfer.mjs')
const keys = import('../client/persistence/keys.mjs')

function store(seed = {}) {
  const rows = new Map(Object.entries(seed))
  return {
    get length() {
      return rows.size
    },
    key(i) {
      return [...rows.keys()][i]
    },
    getItem(k) {
      return rows.get(k) ?? null
    },
    setItem(k, v) {
      rows.set(k, v)
    },
    rows,
  }
}
function campaign(seed, mode) {
  const s = G.start(seed, 0, 0, 2, 0, 0, {
    mode,
    style: 'dominion',
    humans: mode === 'pass' ? 2 : 1,
    rival: 1,
  })
  return JSON.stringify({ s, cam: { x: 12, y: 24, z: 1.25 }, pins: { 0: 3 }, history: [{ sel: 1 }] })
}

test('Copy and resume separately. Repeating an import preserves every newer campaign and sound choice', async () => {
  const { collect, receiveGames } = await controls
  const { campaignSlot, localSlot, primary, copyPrefix } = await keys
  const { readCampaign } = await import('../client/persistence/campaign.mjs')
  const pref = 'starwake.score.v1',
    off = JSON.stringify({ music: false, fx: false })
  const original = store({
    [localSlot(false)]: campaign(114, 'solo'),
    [localSlot(true)]: campaign(115, 'pass'),
    [pref]: off,
    other: 'unrelated',
  })
  const existing = campaign(701, 'solo'),
    target = store({ [localSlot(false)]: existing })
  const payload = collect(original, 'isles')
  A(!JSON.stringify(payload).includes('unrelated'))
  A.deepEqual(await receiveGames(target, 'isles', payload), { added: 2, existing: 0, failed: 0 })
  A.equal(target.getItem(pref), off)
  for (const pass of [false, true]) {
    const slot = [...target.rows.keys()].find((k) =>
      k.startsWith(copyPrefix + 'isles-' + (pass ? 'pass-' : 'solo-'))
    )
    const loc = new URL(primary + '/game?' + (pass ? 'pass&' : '') + 'save=' + slot.slice(copyPrefix.length))
    A.equal(campaignSlot(pass, loc), slot)
    A.equal(target.getItem(slot), original.getItem(localSlot(pass)))
    A.equal(readCampaign(target.getItem(slot)).session.history.length, 1)
    target.setItem(slot, campaign(916, pass ? 'pass' : 'solo'))
  }
  target.setItem(pref, '{"music":true,"fx":false}')
  const before = new Map(target.rows)
  A.equal((await receiveGames(target, 'isles', payload)).existing, 2)
  A.deepEqual(target.rows, before)
  A.equal(target.getItem(localSlot(false)), existing)
})

test('Same room, two players and two servers keep separate tickets, drafts, and private launch flags', async () => {
  const { collect, receiveGames } = await controls
  const {
    campaignKey,
    primary,
    roomFlags,
    roomQuery,
    roomSlot,
    seatSlot,
    recentRoomsKey: recent,
  } = await keys
  const code = '1'.repeat(32),
    row = { code, clan: 3, round: 8 },
    seat = seatSlot(code, true),
    draft = JSON.stringify({ seat: 0, version: 11, groups: [[{ k: 'go', i: 3, j: 4 }]] })
  const first = 'a'.repeat(32),
    second = 'b'.repeat(32)
  const old = store({
    [recent]: JSON.stringify([row]),
    [seat]: first,
    [seat + '.draft']: draft,
    [campaignKey + '.discovery.' + code + '.0']: '7',
  })
  const before = new Map(old.rows)
  const target = store({
    [recent]: JSON.stringify([{ ...row, clan: 1 }]),
    [seat]: second,
    [seat + '.draft']: 'mine',
  })
  for (const id of ['first', 'coast']) {
    const pkg = collect(old, id)
    A.equal((await receiveGames(target, id, pkg)).added, 1)
    const item = JSON.parse(target.getItem(recent))[0]
    const flags = roomFlags(new URL(primary + '/game' + roomQuery(item) + '#join=' + code))
    A.equal(flags.archive, id === 'first')
    A.equal(flags.linked, id === 'coast')
    const slot = roomSlot(code, flags)
    A.equal(target.getItem(slot), first)
    A.equal(target.getItem(slot + '.draft'), draft)
    target.setItem(slot + '.draft', 'newer')
    A.equal((await receiveGames(target, id, pkg)).existing, 1)
    A.equal(target.getItem(slot + '.draft'), 'newer')
  }
  A.equal(target.getItem(seat), second)
  A.equal(target.getItem(seat + '.draft'), 'mine')
  A.equal(JSON.parse(target.getItem(recent)).length, 3)
  A.equal(target.getItem(campaignKey + '.discovery.' + code + '.0'), '7')
  A.deepEqual(old.rows, before)
  A.deepEqual(collect(old, 'isles').rooms, [])
  A(!roomFlags(new URL(primary + '/game?original#host')).archive)
  A(!roomFlags(new URL('https://other.invalid/game?original#join=' + code)).archive)
})

test('Older seats outside the last twelve are rediscovered without requests or unrelated keys', async () => {
  const { collect, receiveGames } = await controls
  const { seatSlot, recentRoomsKey: recent } = await keys
  const original = store({ [recent]: '[]', other: 'ignore' })
  for (let i = 1; i <= 14; i++) original.setItem(seatSlot(i.toString(16).repeat(32), true), 'a'.repeat(32))
  const payload = collect(original, 'coast')
  A.equal(payload.rooms.length, 14)
  const target = store()
  A.equal((await receiveGames(target, 'coast', payload)).added, 14)
  A.equal(JSON.parse(target.getItem(recent)).length, 14)
  A.equal(target.getItem('other'), null)
})

test('No phantom entries or data loss on corrupt input, partial writes and retries', async () => {
  const { collect, receiveGames } = await controls
  const { localSlot, seatSlot, recentRoomsKey: recent } = await keys
  const code = '7'.repeat(32),
    slot = seatSlot(code, true),
    old = store({
      [localSlot(false)]: '{"__proto__":1}',
      [slot]: 'a'.repeat(32),
      [slot + '.draft']: '{"groups":[[]]}',
    })
  const before = new Map(old.rows),
    target = store(),
    payload = collect(old, 'first')
  const quota = {
    ...target,
    setItem(k, v) {
      if (k.endsWith('.draft')) throw Error('Storage full')
      target.setItem(k, v)
    },
  }
  A.deepEqual(await receiveGames(quota, 'first', payload), { added: 0, existing: 0, failed: 2 })
  A.equal(target.getItem(recent), null)
  A.equal((await receiveGames(target, 'first', payload)).added, 1)
  A.equal(target.getItem(slot + '.original.draft'), old.getItem(slot + '.draft'))
  A.deepEqual(old.rows, before)
})

test('Existing public links issue invitations on the new site with only a room locator', async () => {
  const { hostLink, invitation, previous, primary } = await keys
  const code = '1'.repeat(32)
  for (const site of previous) {
    const url = new URL(site.url + 'game.html#join=' + code)
    A.equal(hostLink(url), primary + '/game#host')
    A.equal(
      invitation(url, code, { linked: true }),
      primary + '/game' + (site.id === 'first' ? '?original' : '') + '#join=' + code
    )
  }
  const self = new URL('http://localhost:8000/game.html')
  A.equal(hostLink(self), 'game.html#host')
  A.equal(invitation(self, code, {}), self.href + '#join=' + code)
})

test('A game configured for pass play from the solo launcher still opens behind the privacy screen', async () => {
  const { collect, receiveGames } = await controls
  const { localSlot, copyPrefix } = await keys
  const before = store({ [localSlot(false)]: campaign(83, 'pass'), [localSlot(true)]: campaign(87, 'solo') })
  const target = store()
  A.equal((await receiveGames(target, 'coast', collect(before, 'coast'))).added, 2)
  for (const mode of ['pass', 'solo']) {
    const key = [...target.rows.keys()].find((k) => k.startsWith(copyPrefix + 'coast-' + mode + '-'))
    A.equal(JSON.parse(target.getItem(key)).s.mode, mode)
  }
})
