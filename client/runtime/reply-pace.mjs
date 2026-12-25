// Keep full combat animation, landings and discoveries. In a long campaign
// shorten only the hold after familiar movement. Five such moves save enough
// time for a later hit on the player that would miss the ten-action window.
export function replyPace(G, s, player) {
  const late =
    s.style === 'dominion' &&
    s.count >= 3 &&
    (s.round >= G.fireAt(s) || s.sides.some((side, p) => side.dead && s.sides[player].met[p]))
  let quickMoves = 0
  let waited = false
  return {
    show(n, playerTarget) {
      return n < 10 || (playerTarget && quickMoves >= 5)
    },
    pauseAfter(a, n, routine) {
      if (a.k === 'hit') {
        if (n >= 10) quickMoves -= 5
        return 360
      }
      if (late && a.k === 'go' && routine) {
        quickMoves++
        return 40
      }
      return 205
    },
    waitForRival() {
      if (late && waited) return false
      waited = true
      return true
    },
  }
}
