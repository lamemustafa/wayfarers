// Orders come from this player's current board, including protected online seats.
// A player can compare prices without being offered a hire that will be rejected.
export function recruitment(orders, afford, { siege, used, full, waiting }) {
  const offers = orders.filter((a) => a.k === 'train')
  const ready = offers.filter(afford)
  if (offers.some((o) => o.reliefGuard))
    return {
      ready: !!ready.length,
      gate: true,
      label: 'Defend gate',
      priceOnly: !ready.length,
      reason: ready.length ? '' : 'Guard needs supplies',
    }
  if (ready.length) {
    const ships = ready.every((o) => o.launch)
    const label = ships ? 'Launch ship' : ready[0].extra ? 'Train again' : 'Train crew'
    return { ready: true, label, priceOnly: false, reason: '' }
  }
  if (offers.length) return { ready: false, label: 'See costs', priceOnly: true, reason: 'Short on supplies' }
  const reason = siege
    ? 'Under siege'
    : used
      ? 'Trained this round'
      : full
        ? 'No free beds'
        : waiting
          ? 'Waiting for recruits'
          : 'No open space'
  return { ready: false, label: '', priceOnly: false, reason }
}
