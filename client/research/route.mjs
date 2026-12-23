import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { researchGraph } from './graph.mjs'
import { looking } from '../online/access.mjs'

function currentGraph() {
  const s = session.game,
    p = session.player
  return researchGraph(G.tech, {
    dominion: s.style === 'dominion',
    learned: (k) => G.has(s, p, k),
    price: (k) => G.price(s, p, k),
    vow: G.oath(s, p),
    chartered: G.chartered(s, p),
  })
}

// Rangers is a woodland skill that deliberately crosses over from trade.
// Its descendants follow this subject. Orders and prices always use both parents.
function subject(graph, k) {
  return [11, 15].includes(k) && graph.roots.includes(3) ? 3 : graph.group(k)
}

// Estimates freeze current income and territory. One discovery per turn.
function quote(k, graph = currentGraph(), income = G.income(session.game, session.player)[3]) {
  const h = session.game.sides[session.player],
    order = graph.trail(k).remaining
  const vow = G.oath(session.game, session.player),
    closed = order.some(graph.blocked)
  if (closed) return { line: 'Closed by ' + G.tech[vow][0], closed }
  if (!order.length) return { line: 'Already learned' }
  const needsTown = order.some((i) => i < 20 && graph.pending(i))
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
  return { next, delay, sum, needsTown, eta, line: sum + ' insight · ' + eta + start }
}

export { quote, currentGraph, subject }
