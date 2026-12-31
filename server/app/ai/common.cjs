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

// Only versioned solo games roll the distance to a bay independently of terrain.
function startsInland(s) {
  return s.startLayout === 1 ? !!s.inland : s.style === 'dominion' && [1, 3].includes(s.land)
}

const styles = ['sail', 'siege', 'grow', 'scout']
module.exports = { G, rank, S, startsInland, styles }
