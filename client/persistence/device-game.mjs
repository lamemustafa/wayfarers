import {
  previous,
  copyPrefix,
  isCopy,
  localSlot,
  recentRoomsKey,
  roomQuery,
  roomSlot,
  validId,
} from './keys.mjs'
import { campaignTag, copyInfo, copyRoom } from './transfer.mjs'
import Sea from '../../server/app/world.cjs'

const ensure = (ok) => {
  if (!ok) throw Error('Invalid game')
}
const index = (n, end) => Number.isSafeInteger(n) && n >= 0 && n < end
const recent = (store) => JSON.parse(store.getItem(recentRoomsKey) || '[]')
const max = 6 * 1024 * 1024
const array = (a, n) => Array.isArray(a) && a.length <= n
function parse(text) {
  ensure(typeof text === 'string' && text.length <= max)
  return JSON.parse(text, (k, v) => {
    ensure(!['__proto__', 'constructor', 'prototype'].includes(k) && !/[<>"\x00-\x1f]/.test(k))
    if (typeof v === 'string' && k !== 's') ensure(!/[<>"]/.test(v))
    if (typeof v === 'number') ensure(Number.isFinite(v))
    return v
  })
}
function board(s) {
  ensure(index(s.size, Sea.sizes.length) && index(s.land, Sea.lands.length) && Number.isSafeInteger(s.seed))
  const [, w, h] = Sea.sizes[s.size],
    n = w * h
  ensure(
    !s.chart &&
      ['solo', 'pass', 'watch'].includes(s.mode) &&
      ['dominion', 'crown', 'wake', 'season'].includes(s.style)
  )
  ensure(
    index(s.count, 5) &&
      s.count >= 2 &&
      s.sides?.length === s.count &&
      index(s.turn, s.count) &&
      index(s.round, 1e7)
  )
  ensure(array(s.units, n) && array(s.towns, n) && s.towns.length >= s.count)
  for (const side of s.sides) {
    ensure(
      index(side.clan, 4) &&
        array(side.stock, 4) &&
        side.stock.length === 4 &&
        side.stock.every(Number.isFinite)
    )
    ensure(array(side.seen, n))
  }
  const ids = new Set(),
    tiles = new Set()
  for (const u of s.units) {
    ensure(
      index(u.at, n) &&
        index(u.p, s.count) &&
        index(u.id, 1e8) &&
        index(u.r, 10) &&
        !ids.has(u.id) &&
        !tiles.has(u.at)
    )
    ids.add(u.id)
    tiles.add(u.at)
  }
  tiles.clear()
  for (const t of s.towns) {
    ensure(
      index(t.at, n) && !tiles.has(t.at) && index(t.p + 1, s.count + 1) && (t.port === -1 || index(t.port, n))
    )
    ensure(typeof t.name === 'string' && t.name.length < 128)
    tiles.add(t.at)
  }
  for (const at of Object.keys(s.works || {})) ensure(index(Number(at), n))
}
function campaign(raw) {
  const z = parse(raw)
  board(z.s)
  ensure([z.cam.x, z.cam.y, z.cam.z].every(Number.isFinite) && z.cam.z > 0)
  ensure(array(z.history || [], 2048) && array(z.notes || [], 10000) && array(z.parked || [], 2255))
  for (const record of z.history || []) {
    const previous = parse(record.s)
    board(previous)
    ensure(previous.seed === z.s.seed && previous.size === z.s.size && previous.mode === z.s.mode)
  }
  return copyInfo(raw)
}
function orders(raw) {
  if (!raw) return null
  ensure(raw.length <= 256 * 1024)
  const { seat, version, groups } = parse(raw)
  ensure(index(seat, 4) && Number.isSafeInteger(version) && array(groups, 2048))
  for (const group of groups) {
    ensure(array(group, 2255))
    for (const order of group) {
      ensure(typeof order.k === 'string' && /^[a-zA-Z]+$/.test(order.k))
      ensure(
        Object.entries(order).every(
          ([k, v]) => k === 'k' || (['i', 'j', 'v'].includes(k) && (v === null || Number.isSafeInteger(v)))
        )
      )
    }
  }
  return raw
}

// Enumerate launchable entries only. No lookup of a running room or background read.
export function choices(store) {
  const games = [],
    keys = [localSlot(false), localSlot(true)]
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i)
    if (k?.startsWith(copyPrefix) && isCopy(k.slice(copyPrefix.length))) keys.push(k)
  }
  for (const key of keys) {
    try {
      const { clan, pass, watch, seed, round, ended } = copyInfo(store.getItem(key))
      const from = key.startsWith(copyPrefix) ? key.slice(copyPrefix.length).split('-')[0] : null
      games.push({
        source: from === 'device' ? 'Another device' : previous.find((x) => x.id === from)?.name,
        clan,
        round,
        seed,
        ended,
        kind: pass ? 'Pass & play' : watch ? 'Watch bots' : 'Solo',
        snapshot: () => ({ v: 1, type: 'local', raw: store.getItem(key) }),
      })
    } catch {}
  }
  for (const row of recent(store)) {
    if (!validId(row?.code) || !index(row.clan, 4)) continue
    const key = roomSlot(row.code, row)
    if (!validId(store.getItem(key))) continue
    const { clan, seed, round, code, end } = row
    games.push({
      clan,
      seed,
      round,
      ended: end,
      kind: 'Online',
      source: row.archive ? 'Original site' : row.linked ? 'Linked seat' : '',
      snapshot: () => ({
        v: 1,
        type: 'seat',
        row: { clan, seed, round, code, end },
        archive: !!row.archive,
        ticket: store.getItem(key),
        draft: store.getItem(key + '.draft'),
      }),
    })
  }
  return games
}

function validate(item) {
  ensure(item.v === 1)
  if (item.type === 'local') return campaign(item.raw)
  const { row, archive, ticket, draft } = item
  ensure(
    item.type === 'seat' &&
      typeof archive === 'boolean' &&
      validId(row.code) &&
      validId(ticket) &&
      index(row.clan, 4)
  )
  ensure(draft === null || typeof draft === 'string')
  orders(draft)
}

export async function pack(game) {
  validate(game)
  const text = JSON.stringify(game)
  ensure(text.length <= max)
  const blob = new Blob([text])
  ensure(blob.size <= max)
  const zip = new Uint8Array(
    await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
  )
  ensure(zip.length <= 768 * 1024)
  let raw = ''
  for (let i = 0; i < zip.length; i += 8192) raw += String.fromCharCode(...zip.subarray(i, i + 8192))
  return btoa(raw)
}
export async function unpack(packet) {
  ensure(typeof packet === 'string' && packet.length <= 1024 * 1024)
  const zip = Uint8Array.from(atob(packet), (c) => c.charCodeAt(0))
  const reader = new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks = []
  let n = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    if ((n += value.length) > max) {
      void reader.cancel()
      throw Error('Large game')
    }
    chunks.push(value)
  }
  return JSON.parse(await new Blob(chunks).text())
}

export async function installGame(store, game) {
  const info = validate(game)
  if (game.type === 'local') {
    const tag = await campaignTag(game.raw, 'device'),
      key = copyPrefix + tag
    // Repeating the same transfer must never replace later play on the phone.
    if (store.getItem(key) === null) store.setItem(key, game.raw)
    return 'game?' + (info.pass ? 'pass&' : '') + 'save=' + tag
  }
  const { row, ticket, draft, archive } = game
  const already = recent(store).filter(
    (r) => r.code === row.code && !!r.archive === archive && r.clan !== null
  )
  ensure(!already.length || already.some((r) => store.getItem(roomSlot(row.code, r)) === ticket))
  const written = []
  try {
    copyRoom(
      {
        getItem: (k) => store.getItem(k),
        setItem(k, v) {
          store.setItem(k, v)
          written.push(k)
        },
      },
      { row, ticket, draft },
      archive
    )
  } catch (error) {
    // copyRoom only adds absent keys before the final recent list update.
    for (const k of written) store.removeItem(k)
    throw error
  }
  const linked = store.getItem(roomSlot(row.code, { archive })) !== ticket
  return 'game' + roomQuery({ archive, linked }) + '#join=' + row.code
}
