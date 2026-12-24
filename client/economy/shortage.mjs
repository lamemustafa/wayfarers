import { session } from '../runtime/session.mjs'
import { amountName } from '../ui/components.mjs'

function short(a) {
  const stock = session.game.sides[session.player].stock
  return a.cost
    .map((n, i) => {
      const missing = n - stock[i]
      return missing > 0 ? missing + ' ' + amountName(missing, i) : ''
    })
    .filter(Boolean)
    .join(', ')
}
export { short }
