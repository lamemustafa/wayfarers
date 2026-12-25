// Local games have a complete board. Rooms release only historical shared films.
export function canContinue(s, room) {
  return (
    !room &&
    s.mode === 'solo' &&
    s.winner != null &&
    s.reason === 'exile' &&
    s.sides[0].dead &&
    s.sides.filter((h) => !h.dead).length >= 2
  )
}

export function continueAfterLoss(s, room) {
  if (!canContinue(s, room)) return null
  const copy = structuredClone(s)
  copy.mode = 'watch'
  copy.winner = null
  delete copy.reason
  return copy
}

export function watchOption(session, btn) {
  if (session.defeatWatch) return btn('returnResult', 'Back to my result', 'wide main')
  if (!canContinue(session.game, session.room)) return ''
  return (
    '<p class="caption">Your result stays the same. Watch the remaining sides fight at up to 4× speed.</p>' +
    btn('watchBotsFinish', 'Watch bots finish', 'wide main')
  )
}
