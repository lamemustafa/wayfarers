import { session } from '../runtime/session.mjs'
import { names } from '../ui/components.mjs'

function short(a) {
  return a.cost
    .map((n, i) =>
      n > session.game.sides[session.player].stock[i]
        ? n - session.game.sides[session.player].stock[i] + ' ' + names[i]
        : ''
    )
    .filter(Boolean)
    .join(', ')
}
export { short }
