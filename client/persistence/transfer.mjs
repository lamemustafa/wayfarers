import {
  campaignKey,
  copyPrefix,
  isCopy,
  localSlot,
  recentRoomsKey,
  roomId,
  roomSlot,
  seatSlot,
  validId,
} from './keys.mjs'

const pref = 'starwake.score.v1'
const list = (s) => {
  const rows = JSON.parse(s.getItem(recentRoomsKey) || '[]')
  if (!Array.isArray(rows)) throw Error('Unreadable room list')
  return rows
}

// No room lookups here. Even a read can resolve a running timer. Earlier
// versions listed only 12 rooms, so look for older saved seats by exact key.
export function collect(store, source) {
  const campaigns = [store.getItem(localSlot(false)), store.getItem(localSlot(true))]
  const rooms = []
  if (source !== 'isles') {
    const rows = new Map()
    try {
      for (const row of list(store)) if (validId(row?.code)) rows.set(row.code, row)
    } catch {
      /* The keys can still be recovered. */
    }
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)
      const code = key?.slice(-32)
      if (validId(code) && key === seatSlot(code, true) && !rows.has(code))
        rows.set(code, { code, clan: null })
    }
    for (const row of rows.values()) {
      if (!validId(row?.code)) continue
      const key = seatSlot(row.code, true)
      const ticket = store.getItem(key)
      if (validId(ticket)) {
        const pins = [0, 1, 2, 3].map((i) => store.getItem(campaignKey + '.discovery.' + row.code + '.' + i))
        rooms.push({ row, ticket, pins, draft: store.getItem(key + '.draft') })
      }
    }
  }
  return { campaigns, rooms, sound: store.getItem(pref) }
}

function parse(raw) {
  return JSON.parse(raw, (k, v) => {
    if (
      k === '__proto__' ||
      k === 'prototype' ||
      k === 'constructor' ||
      /[<>]/.test(k) ||
      (typeof v === 'string' && /[<>]/.test(v))
    )
      throw Error('Unexpected data')
    return v
  })
}

export function copyInfo(raw) {
  const { s, cam } = parse(raw)
  if (
    !cam ||
    !Array.isArray(s?.units) ||
    !s.sides?.length ||
    !Number.isInteger(s.round) ||
    !Number.isInteger(s.size) ||
    s.size < 0 ||
    s.size > 4 ||
    !['pass', 'solo', 'watch'].includes(s.mode)
  )
    throw Error('Invalid game')
  return {
    pass: s.mode === 'pass',
    clan: s.sides[0].clan,
    watch: s.mode === 'watch',
    round: s.round,
    seed: Number.isSafeInteger(s.seed) ? s.seed : null,
    ended: s.winner != null,
  }
}

// The original content names a dedicated, playable slot. Importing the same
// source again keeps the newer progress in the copy, even after it was played.
export async function campaignTag(raw, id) {
  // A player can switch play mode after opening setup from either shortcut.
  const { pass } = copyInfo(raw)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  const tag = Array.from(new Uint8Array(digest).slice(0, 16), (x) => x.toString(16).padStart(2, '0')).join('')
  const copy = id + (pass ? '-pass-' : '-solo-') + tag
  if (!isCopy(copy)) throw Error('Unknown site')
  return copy
}

async function copyCampaign(store, raw, id) {
  const { pass } = copyInfo(raw)
  const copy = await campaignTag(raw, id)
  const key = copyPrefix + copy
  if (store.getItem(key) != null || store.getItem(localSlot(pass)) === raw) return false
  store.setItem(key, raw)
  return true
}

export function copyRoom(store, item, archive) {
  const { row, ticket, draft } = item
  if (
    !validId(row?.code) ||
    !validId(ticket) ||
    (row.clan !== null && (!Number.isInteger(row.clan) || row.clan < 0 || row.clan > 3))
  )
    throw Error('Invalid room')
  if (draft && !Array.isArray(parse(draft)?.groups)) throw Error('Invalid draft')
  const record = {
    code: row.code,
    clan: row.clan,
    round: Number.isInteger(row.round) ? row.round : 0,
    end: !!row.end,
    seed: Number.isSafeInteger(row.seed) ? row.seed : undefined,
    archive,
    linked: false,
  }
  let key = roomSlot(row.code, record)
  const existing = store.getItem(key)
  if (existing && existing !== ticket) {
    record.linked = true
    key = roomSlot(row.code, record)
  }
  const seat = store.getItem(key)
  if (seat && seat !== ticket) throw Error('Seat occupied')
  const recent = list(store)
  const known = recent.some((r) => roomId(r) === roomId(record))
  const prior = store.getItem(key + '.draft')
  if (!seat && prior) throw Error('Unidentified orders')
  if (known && seat === ticket) {
    // A player may have restored just the key by hand. Never displace a
    // plan here, even an intentionally empty one. The room rechecks the
    // version, seat and accepted prefix before using any local orders.
    if (draft && prior === null) store.setItem(key + '.draft', draft)
    return false
  }
  // Save the private key and pending orders before exposing the launcher.
  // A failed write leaves the source intact and can be retried safely.
  if (!seat) store.setItem(key, ticket)
  if (draft && !prior) store.setItem(key + '.draft', draft)
  // Carry over a pinned discovery, unless the player has already chosen one here.
  for (let i = 0; i < 4; i++) {
    const pin = item.pins?.[i]
    const target = campaignKey + '.discovery.' + row.code + '.' + i
    if (typeof pin === 'string' && /^\d{1,4}$/.test(pin) && store.getItem(target) === null)
      store.setItem(target, pin)
  }
  if (!known) store.setItem(recentRoomsKey, JSON.stringify([record, ...recent]))
  return true
}

export async function receiveGames(store, source, data) {
  const result = { added: 0, existing: 0, failed: 0 }
  const count = (added) => result[added ? 'added' : 'existing']++
  for (const raw of data.campaigns.slice(0, 2)) {
    if (!raw) continue
    try {
      count(await copyCampaign(store, raw, source))
    } catch {
      result.failed++
    }
  }
  if (source !== 'isles')
    for (const item of data.rooms) {
      try {
        count(copyRoom(store, item, source === 'first'))
      } catch {
        result.failed++
      }
    }
  try {
    if (data.sound && !store.getItem(pref)) {
      const { music, fx } = JSON.parse(data.sound)
      if (typeof music === 'boolean' && typeof fx === 'boolean')
        store.setItem(pref, JSON.stringify({ music, fx }))
    }
  } catch {}
  return result
}
