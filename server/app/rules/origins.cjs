// Layout 1 is part of the solo save and coast-code format. Given the same
// seed, changing people must not move the capitals. Keep the roll order stable.
function choose({ C, w, h, id, near, dist, disk, water, map, trench, channel, inland, count, roll }) {
  // Use the same seeded shore depth and spacing rule for every seat. Keep
  // the terrain and material streams independent of the search for homes.
  const core = id(w >> 1, h >> 1)
  const gap = Math.max(6, Math.floor(h * (count === 2 ? 0.64 : 0.44))),
    margin = Math.max(3, Math.ceil(h * (0.12 + 0.12 * roll())))
  const bank = (i) => C[i].x < trench(C[i].y),
    opposite = [1, 0, 5, 4, 3, 2]
  const pool = []
  for (const { i, x, y } of C) {
    const edge = Math.min(x, y, w - 1 - x, h - 1 - y)
    if (edge < 2 || dist(i, core) < 3 || (channel.size && Math.abs(x - trench(y)) < 4)) continue
    // Prefer a broad land approach. Water is useful behind the dock, not
    // a reason to move a capital out to the very end of a peninsula.
    let best = -Infinity,
      direction
    for (const [d, j] of near[i].entries()) {
      const front = near[i][opposite[d]],
        f = C[front],
        out = near[j][d]
      if (Math.min(f.x, f.y, w - 1 - f.x, h - 1 - f.y) < 2 || channel.has(front) || channel.has(out)) continue
      const facing =
        roll() * 3 +
        Number(!water(map[front])) * 2 +
        Number(water(map[out])) +
        Number(inland !== water(map[j]))
      if (facing > best) {
        direction = d
        best = facing
      }
    }
    if (direction === undefined) continue
    const support = disk(i, 2).reduce((n, j) => n + Number(!water(map[j])), 0)
    const score =
      Math.min(15, support) * 0.56 +
      Number(!water(map[i])) * 2 -
      Math.max(0, margin - edge) * 2.4 +
      roll() * 8
    pool.push({ i, direction, score })
  }
  // Rank whole layouts. A good first capital must leave room for the
  // last opponent too. Bounds keep small four-player islands inexpensive.
  let group,
    topScore = -Infinity
  for (let pass = 0; pass < 10; pass++) {
    const taken = []
    let score = 0
    while (taken.length < count) {
      let pick,
        value = -Infinity
      for (const o of pool) {
        if (channel.size && taken.length === 1 && bank(o.i) === bank(taken[0].i)) continue
        let apart = gap
        for (const other of taken) apart = Math.min(apart, dist(o.i, other.i))
        if (apart < gap) continue
        const rank = o.score + (pass ? roll() * 6 : 0)
        if (rank > value) {
          pick = o
          value = rank
        }
      }
      if (!pick) break
      taken.push(pick)
      score += pick.score
    }
    if (taken.length === count && score > topScore) {
      group = taken
      topScore = score
    }
    if (group && pass >= 2) break
  }
  // A crowded island may exhaust the search. Opposite banks and
  // two rows leave at least eight steps even on the smallest board.
  if (!group) {
    const north = roll() < 0.5 ? 2 : h - 3,
      south = h - 1 - north
    group = [
      [2, north, 0],
      [w - 3, south, 1],
      [2, south, 0],
      [w - 3, north, 1],
    ]
      .slice(0, count)
      .map(([x, y, direction]) => ({ i: id(x, y), direction }))
  }
  // Do not reserve the first and most flexible pick for the human.
  // Alternate banks on divided maps and rotate the pairs independently.
  const swap = (a, b) => {
    ;[group[a], group[b]] = [group[b], group[a]]
  }
  if (channel.size) {
    for (let a = count - 1; a >= 2; a--) {
      const peers = group.slice(0, a + 1).flatMap((o, i) => (bank(o.i) === bank(group[a].i) ? [i] : []))
      swap(a, peers[Math.floor(roll() * peers.length)])
    }
    if (roll() < 0.5) swap(0, 1)
  } else for (let i = count - 1; i > 0; i--) swap(i, Math.floor(roll() * (i + 1)))
  return group
}

function approaches({ homes, spawns, bays, disk, near, dist, water, map, locked, set }) {
  // Keep a land approach beside the Rider even on a small island. Do
  // not fill the ocean channel, the bay or a town chosen for expansion.
  for (const [p, i] of homes.entries()) {
    const front = spawns[p],
      patch = disk(i, 2)
    const dry = patch.filter((j) => !water(map[j])).length
    if (dry >= 13) continue
    const approach = patch.filter(
      (j) =>
        !locked.has(j) &&
        water(map[j]) &&
        near[j].length === 6 &&
        dist(front, j) <= 2 &&
        dist(bays[p], j) > 1 &&
        near[j].some((k) => !water(map[k]))
    )
    approach.sort((a, b) => dist(front, a) - dist(front, b))
    for (const j of approach.slice(0, 13 - dry)) set(j, 0)
  }
}

function foothills({ homes, keepers, disk, near, dist, map, sites, water }) {
  // A foothill is usable without a mountain skill. Keep existing opening
  // works, resources under crews, navigation and discoveries intact.
  for (const [p, i] of homes.entries()) {
    const area = disk(i, 2)
    if (area.some((j) => map[j] === 7 || (map[j] === 2 && map[keepers[p]] === 2))) continue
    const j =
      area.find(
        (j) =>
          dist(i, j) === 2 &&
          [0, 1, 2, 3].includes(map[j]) &&
          !sites.some((t) => t.at === j) &&
          near[j].some((k) => dist(i, k) === 1 && !water(map[k]))
      ) ?? near[i].find((j) => map[j] === 3 && j !== keepers[p] && map[keepers[p]] === 3)
    if (j !== undefined) map[j] = 7
  }
}

module.exports = { choose, approaches, foothills }
