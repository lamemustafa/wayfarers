const { G, rank, startsInland } = require('./common.cjs')
function research(s, style, intent) {
  const p = s.turn,
    h = s.sides[p]
  const path = {
    sail: [0, 3, 2, 6, 4, 1, 5, 8, 7, 11, 10, 9],
    grow: [2, 6, 3, 10, 1, 5, 0, 4, 7, 11, 9, 8],
    siege: [1, 5, 3, 9, 7, 2, 6, 0, 4, 11, 10, 8],
    scout: [3, 7, 2, 6, 11, 1, 5, 0, 4, 9, 10, 8],
  }[style]
  if (G.wake(s)) {
    const sequence =
      style === 'siege'
        ? [0, 1, 5, 4, 9, 8, 3, 7, 2, 6, 12, 13, 10, 11, 14, 15]
        : style === 'grow'
          ? [0, 2, 4, 6, 3, 1, 5, 8, 10, 7, 11, 9, 12, 13, 14, 15]
          : style === 'scout'
            ? [0, 3, 4, 7, 1, 5, 8, 12, 2, 6, 11, 15, 9, 10, 14, 13]
            : [0, 4, 1, 5, 8, 12, 3, 2, 6, 7, 9, 10, 11, 13, 14, 15]
    const n = sequence.find((k) => !G.has(s, p, k))
    return G.choices(s).find((a) => a.v === n && G.afford(s, a))
  }
  if (s.style === 'dominion') {
    // Secure a port, choose a tradition, then commit to a land or naval breakthrough.
    const paths = {
      sail: [0, 16, 4, 24, 1, 5, 8, 20, 32, 3, 2, 6, 28, 36, 12, 9, 7, 13, 11, 15, 10, 14],
      siege: [0, 1, 17, 5, 4, 9, 21, 3, 2, 8, 13, 7, 29, 25, 37, 6, 11, 12, 15, 10, 14],
      grow: [2, 0, 18, 6, 4, 3, 10, 22, 1, 5, 26, 30, 7, 15, 25, 33, 38, 8, 11, 31, 34, 9, 12, 13, 14],
      scout: [0, 3, 19, 27, 7, 4, 1, 5, 35, 2, 6, 11, 23, 8, 31, 39, 9, 15, 12, 13, 10, 14],
    }
    const p = s.turn,
      h = s.sides[p],
      w = G.W(s),
      land = s.land,
      folk = G.clan(s, p),
      bank = paths[style]
    const inland = startsInland(s)
    if (inland && style !== 'sail') {
      const lanes = {
        grow: [2, 18, 6, 3, 1, 5, 10, 22, 7, 11, 26, 25, 9, 0, 4],
        siege: [1, 5, 17, 9, 21, 25, 3, 2, 7, 29, 37, 0, 4],
        scout: [3, 19, 27, 7, 1, 5, 35, 2, 6, 11, 23, 0, 4],
      }
      bank.unshift(...lanes[style])
    }
    const priority =
      land === 2 ? [0, 4, 24] : land === 1 ? [1, 5] : land === 4 ? [0, 4] : land === 3 ? [3] : []
    if (s.round <= 5 && !inland) bank.splice(1, 0, ...priority)
    if (style === 'scout')
      bank.unshift(
        ...(land === 2
          ? [0, 4, 3, 27, 19, 7, 1, 5, 8, 2, 6, 11, 15]
          : land === 0
            ? [0, 3, 27, 19, 4, 7, 2, 6, 11, 1, 5, 8]
            : [3, 27, 19, 7, 1, 5, 35, 2, 6, 11, 23])
      )
    if (folk === 3 && style !== 'sail' && s.round < 4 && land !== 2) bank.unshift(3, 27)
    if (folk === 1 && style !== 'sail' && s.round < 4 && land !== 2) bank.unshift(1, 5)
    if (style === 'grow' && inland) bank.unshift(2, 18, 6, 3, 1, 5, 7)
    if (style === 'siege' && land === 1) bank.unshift(1, 5, 17, 25, 9)

    if (style === 'siege' && land === 2) bank.unshift(0, 4, 1, 17, 5, 9, 21, 8)
    if (land === 4 && style === 'scout') bank.unshift(3, 0, 27, 4, 19)
    if (land === 2 && style === 'grow') bank.unshift(2, 0, 18, 6, 4, 3, 10, 22)
    if (style === 'scout' && land === 2) bank.unshift(0, 4, 3, 19, 27, 1, 5, 8)
    if (style === 'siege' && inland && folk === 1) bank.unshift(1, 5, 17, 9, 21)
    if (s.round >= 6 && s.round < 14 && style !== 'scout')
      bank.splice(4, 0, ...[[24], [25], [26], [27]][folk])
    if (
      s.round >= 17 &&
      style !== 'grow' &&
      h.seen.some((x, i) => x && w.map[i] === 9 && G.loc(s, p, i)) &&
      G.mine(s).length >= 3
    )
      bank.splice(9, 0, 26, 30)
    if (intent && intent.mode !== 'grow') {
      const reserve = [2, 18, 6]
      if (intent.mode === 'guard' && intent.atSea) bank.unshift(7, 11, 15)
      else if (intent.mode === 'guard') bank.unshift(1, 25, 5)
      else if (inland) bank.unshift(...reserve, 3, 27, 1, 5, 10, 22, 35)
      else if (intent.contact && intent.water && intent.route)
        bank.unshift(...reserve, 0, 4, 3, 27, 1, 5, 8, 10, 22, 32)
    }
    // Shared island doctrine. Any tradition can buy an escort. Only a
    // sighting or an actual pair at sea justifies diverting the research.
    if (land === 2 && s.size >= 2 && G.has(s, p, 4)) {
      const crews = G.army(s, p).filter((u) => u.boat && G.melee(u.r))
      const targets = Object.values(h.reports).filter(
        (t) => t.home === t.p && t.p >= 0 && t.p !== p && !s.sides[t.p].dead
      )
      if (crews.length && targets.length) {
        if (style !== 'sail' && G.has(s, p, 5) && G.has(s, p, 8)) bank.unshift(24, 32)
        if (!G.has(s, p, 8) && targets.some((t) => w.dist(w.homes[p], t.at) > 10)) bank.unshift(1, 5, 8)
      }
      if (!G.has(s, p, 24)) {
        const vis = G.sight(s, p),
          raiders = s.units.filter((u) => u.p !== p && u.boat && vis.has(u.at))
        if (
          crews.length >= 2 ||
          (G.mine(s, p).some((t) => t.port >= 0) && (raiders.length >= 2 || raiders.some((u) => u.r === 9)))
        )
          bank.unshift(24)
      }
    }
    // When the transports have outrun the home coast, buy sight for the
    // search. Keep the captain's oath and don't divert an active home defence.
    if (
      land === 2 &&
      s.size >= 3 &&
      G.has(s, p, 4) &&
      G.oath(s, p) != null &&
      !G.has(s, p, 16) &&
      intent?.mode !== 'guard' &&
      G.army(s, p).some((v) => v.boat && G.melee(v.r) && w.dist(w.homes[p], v.at) > 5)
    ) {
      const known = Object.values(h.reports).some(
        (t) => t.p >= 0 && t.p !== p && t.home === t.p && !s.sides[t.p].dead
      )
      if (!known) bank.unshift(1, 5, 8, 12)
      else bank.unshift(1, 5, 8, 24, 32, 9, 13)
    }
    bank.push(24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39)
    const allowed = G.choices(s)
    const n = paths[style].find((k) => allowed.some((a) => a.v === k))
    return allowed.find((a) => a.v === n && G.afford(s, a))
  }
  path.push(12, 13, 14, 15)
  return rank(
    G.choices(s).filter((a) => G.afford(s, a)),
    (a) =>
      100 -
      5 * path.indexOf(a.v) +
      (s.land === 2 && [0, 4].includes(a.v) ? 48 : 0) +
      (s.land === 1 && [1, 5].includes(a.v) ? 30 : 0)
  )
}
module.exports = { research }
