import Game from '../../server/app/round.cjs'

/* Route comparison and the optional local start preset. The campaign itself,
   including sight, order legality, undo and the captains, stays authoritative. */
const Scouting = (() => {
  const G = Game
  const { W, sight, army, field, unit, town, port, tasks } = G
  function configure(s) {
    // The existing cooldown applies to every crew, AI and legality check.
    // Reserve the permanent cooldown only at creation, never on load or undo.
    if (
      s.round === 1 &&
      s.style === 'dominion' &&
      s.count >= 3 &&
      s.mode !== 'room' &&
      s.settings?.options?.crewSearch
    ) {
      for (const h of s.sides) h.kiteReady = Number.MAX_SAFE_INTEGER
    }
    return s
  }
  // Compare legal moves using the chart we already have. Never simulate a
  // discovery or query contents of an unknown hex to pick a route.
  function expedition(s, held = []) {
    if (s.style !== 'dominion' || s.winner !== null) return []
    const p = s.turn,
      h = s.sides[p],
      w = W(s),
      vis = sight(s, p),
      off = new Set(held)
    const rivals = s.units.filter((u) => u.p !== p && vis.has(u.at)),
      options = []
    for (const u of army(s, p)) {
      if (
        u.done ||
        u.moved ||
        u.fast ||
        u.sky ||
        u.patrol != null ||
        u.hp <= 2 ||
        off.has(u.id) ||
        u.at === w.homes[p] ||
        w.map[u.at] === 6
      )
        continue
      const ops = field(s, u)
      if (ops.some((a) => a.k === 'hit' || a.k === 'settle')) continue
      for (const a of ops) {
        if (a.k !== 'go' || a.land || a.board || a.guided || a.pilot || a.path.some((i) => !vis.has(i)))
          continue
        const at = a.j,
          crew = { ...u, at, moved: true, fast: a.path.length > 1 && !a.stride }
        const post = { ...s, units: s.units.map((v) => (v === u ? crew : v)) }
        const reveal = [...sight(post, p)].filter((i) => !h.seen[i])
        if (!reveal.length) continue
        const near = Math.min(Infinity, ...rivals.map((e) => w.dist(at, e.at)))
        const origin = leavingPost(s, p, u)
        const score = reveal.length - Number(near < 3) * 4 - Number(origin) * 3 - (a.path.length - 1) * 0.14
        options.push({ a, reveal, near: near < 5 ? near : 0, keep: !crew.fast, origin, score })
      }
    }
    options.sort((a, b) => b.score - a.score || a.a.i - b.a.i || a.a.j - b.a.j)
    const best = options[0]
    if (!best) return []
    const rest = options.slice(1),
      fresh = new Set(best.reveal)
    // Prefer a route that preserves the action or covers a different frontier.
    const alt = rest.filter(
      (x) => x.a.j !== best.a.j && (x.keep !== best.keep || x.reveal.some((j) => !fresh.has(j)))
    )
    const weight = (x) =>
      x.score + (x.keep !== best.keep ? 18 : 0) + x.reveal.filter((j) => !fresh.has(j)).length * 0.66
    alt.sort((a, b) => weight(b) - weight(a))
    return (alt.length ? [best, alt[0]] : [best]).map((q) => {
      // A long sail can still end in a harvest. Use the actual post-step task.
      const u = unit(s, q.a.i),
        crew = { ...u, prev: u.at, at: q.a.j, moved: true, fast: !q.keep }
      const post = { ...s, units: s.units.map((x) => (x === u ? crew : x)) }
      const take = tasks(post, crew).find((a) => a.k === 'gather')
      return { ...q, harvest: take ? [take.amount, take.stock] : null }
    })
  }
  function leavingPost(s, p, u) {
    const t = town(s, u.at) || port(s, u.at)
    return t?.p === p ? t.name : ''
  }

  return { configure, expedition }
})()

export { Scouting }
