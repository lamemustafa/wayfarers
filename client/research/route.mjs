import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { looking } from '../online/access.mjs'

// The quote freezes today's income and prices, including territory overhead.
// It counts the one-discovery-per-turn limit and never assumes a future Town.
function quote(k) {
  const h = session.game.sides[session.player],
    order = [],
    walk = (i) => {
      if (!G.has(session.game, session.player, i) && !order.includes(i)) {
        G.tech[i][2].forEach(walk)
        order.push(i)
      }
    }
  walk(k)
  const vow = G.oath(session.game, session.player),
    closed = order.some((i) => i >= 16 && i < 24 && vow != null && vow % 4 !== i % 4)
  if (closed) return { line: 'Closed by ' + G.tech[vow][0], closed }
  if (!order.length) return { line: 'Already learned' }
  const needsTown = order.some((i) => i >= 16 && i < 20) && !G.chartered(session.game, session.player)
  const income = G.income(session.game, session.player)[3]
  let sum = 0,
    delay = Number(!!h.study) - 1
  for (const i of order) {
    sum += G.price(session.game, session.player, i)
    delay = Math.max(delay + 1, Math.ceil((sum - h.stock[3]) / Math.max(income, 1)))
  }
  const eta = needsTown
    ? 'Town required'
    : looking()
      ? delay <= 0
        ? 'On your turn'
        : 'Est. ' + delay + (delay === 1 ? ' turn' : ' turns')
      : delay === 0
        ? 'Ready now'
        : 'Est. round ' + (session.game.round + delay)
  const next = order[0],
    start = order.length > 1 ? ' · First ' + G.tech[next][0] : ''
  return { next, delay, sum, needsTown, line: sum + ' insight · ' + eta + start }
}

export { quote }
