// These keys are part of the public save contract. Online seats and the
// two local campaigns can coexist on the same origin.
export const campaignKey = 'wayfarers.realm.v1'
export const recentRoomsKey = 'wayfarers.games'
export function localSlot(passPlay) {
  return passPlay ? campaignKey + '.pass' : campaignKey
}
export function seatSlot(code, simultaneous) {
  return campaignKey + (simultaneous ? '.sim.' : '.wifi.') + code
}

export const primary = 'https://wayfarers-play.pages.dev'
export const previous = [
  { id: 'coast', name: 'Cloudflare', url: 'https://wayfarers-game.tapishkhandelwal13.workers.dev/' },
  { id: 'isles', name: 'GitHub', url: 'https://lamemustafa.github.io/wayfarers/' },
  { id: 'first', name: 'Original site', url: 'https://wayfarers.outercoconut256.chatgpt.site/' },
]
export const copyPrefix = campaignKey + '.copy.'
export const isCopy = (s) => /^(coast|isles|first|device)-(solo|pass)-[a-f0-9]{32}$/.test(s)
export const validId = (s) => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s)

export function campaignSlot(pass, loc) {
  const copy = new URLSearchParams(loc.search).get('save')
  if (loc.origin === primary && isCopy(copy) && copy.split('-')[1] === (pass ? 'pass' : 'solo')) {
    return copyPrefix + copy
  }
  return localSlot(pass)
}

// Routing flags select a storage namespace. They never contain a player's key.
export function roomFlags(loc) {
  const query = new URLSearchParams(loc.search)
  const joined = loc.origin === primary && /^#join=[a-f0-9]{32}$/.test(loc.hash)
  return { archive: joined && query.has('original'), linked: joined && query.has('linked') }
}
export function roomQuery({ archive, linked }) {
  return archive ? (linked ? '?original&linked' : '?original') : linked ? '?linked' : ''
}
export function roomSlot(code, { archive, linked }) {
  return seatSlot(code, true) + (archive ? '.original' : '') + (linked ? '.linked' : '')
}
export const roomId = (room) => room.code + roomQuery(room)

// Older invitations keep their original room. Create new ones on the
// primary site from any of our published clients, including the setup menu.
export function hostLink(loc) {
  if (loc.origin === primary || previous.some((p) => new URL(p.url).origin === loc.origin))
    return primary + '/game#host'
  return 'game.html#host'
}

// A shared invitation is public to its recipients. Never include a local
// slot, key or draft. Older rooms are still served by the original service.
export function invitation(loc, code, flags) {
  const source = previous.find((p) => new URL(p.url).origin === loc.origin)
  const base = source || loc.origin === primary ? primary + '/game' : loc.origin + loc.pathname
  return base + roomQuery({ archive: flags.archive || source?.id === 'first' }) + '#join=' + code
}
