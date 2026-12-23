const G = require('../round.cjs'),
  S = G.S

const rank = (list, f, minimum = 0) => {
  let best,
    value = minimum
  for (const x of list) {
    let v = f(x)
    if (v > value) {
      best = x
      value = v
    }
  }
  return best
}

const styles = ['sail', 'siege', 'grow', 'scout']
module.exports = { G, rank, S, styles }
