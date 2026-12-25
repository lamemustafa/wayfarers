// Four short paths replace one large web. A phone shows the path of the
// selected discovery; a wide screen shows all four. Lines stay inside a path,
// and a card names the skill it still needs from another path.
const paths = ['Sea', 'Stone', 'Growth', 'Wild']

// Where a card sits inside its path: row, then column in half-card steps.
// This only arranges the cards. Every link comes from the rules catalog, and
// test/research.test.cjs checks that no card sits above its own requirement.
const seats = {
  0: [1, 3],
  4: [2, 3],
  24: [3, 2],
  8: [3, 5],
  32: [4, 1],
  28: [4, 3],
  12: [4, 5],
  36: [5, 3],
  1: [1, 3],
  25: [2, 2],
  5: [2, 4],
  33: [3, 1],
  29: [3, 3],
  9: [3, 5],
  37: [4, 3],
  13: [4, 5],
  2: [1, 3],
  26: [2, 2],
  6: [2, 5],
  30: [3, 2],
  10: [3, 5],
  38: [4, 1],
  34: [4, 3],
  14: [4, 5],
  3: [1, 3],
  27: [2, 1],
  7: [2, 4],
  35: [3, 1],
  31: [3, 3],
  11: [3, 5],
  39: [4, 3],
  15: [4, 5],
}

// The four exclusive traditions and their follow-ups sit in a strip of their own.
const tradition = (k) => k >= 16 && k < 24

// Rangers is a woodland skill that deliberately crosses over from trade.
// Its descendants follow this subject. Orders and prices always use both parents.
function subject(graph, k) {
  return [11, 15].includes(k) && graph.roots.includes(3) ? 3 : graph.group(k)
}

export { paths, subject, seats, tradition }
