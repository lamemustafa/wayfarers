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
