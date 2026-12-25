'use strict'
// Seeded choices for fuzz.cjs and compare.cjs. The same seed always gives the same orders.
function random(seed) {
  let s = seed | 0
  const next = () => {
    s = (s + 0x6d2b79f5) | 0
    let n = Math.imul(s ^ (s >>> 15), 1 | s)
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
  return { next, below: (n) => Math.floor(next() * n) }
}

// Every order the seat on turn may give now.
function choices(G, s) {
  const out = [...G.choices(s)]
  for (const u of G.army(s, s.turn)) out.push(...G.field(s, u))
  for (const t of G.mine(s, s.turn)) {
    out.push(...G.city(s, t))
    const watch = G.watch(s, t)
    if (watch) out.push(watch)
  }
  return out.filter((a) => G.legal(s, a))
}

// Play random legal orders on `s`. Attacks are rare, so prefer them when offered.
function orders(G, s, r, most, each = () => {}) {
  const done = []
  for (let k = r.below(most); k > 0 && s.winner === null; k--) {
    let open = choices(G, s)
    const hits = open.filter((a) => a.k === 'hit')
    if (hits.length && r.next() < 0.6) open = hits
    if (!open.length) break
    const a = open[r.below(open.length)]
    if (!G.execute(s, a)) throw Error('Legal order refused: ' + JSON.stringify(a))
    done.push(a)
    each(s, a)
  }
  return done
}

const ticket = (p) => String(p + 1).repeat(32)

// A started room with `humans` people and `bots` bots. `run(request)` stores what the room saves.
function room(server, r, { humans, bots, secure, size, land, limit = 30 }) {
  const box = { t: server.lobby.host('a'.repeat(32), ticket(0), 0, 1) }
  box.t.secure = secure
  box.run = (x) => server.lobby.run(box.t, x, 1, (t) => (box.t = t))
  const owner = (x) => box.run({ ticket: ticket(0), version: box.t.version, ...x })
  for (let i = 1; i < humans; i++) box.run({ op: 'join', ticket: ticket(i), clan: i })
  for (let i = 0; i < bots; i++) owner({ op: 'bot', clan: humans + i })
  owner({
    op: 'world',
    config: {
      style: 'dominion',
      limit,
      size,
      land,
      seed: 1 + r.below(99999),
      roam: true,
      first: 0,
      gift: 0,
    },
    policy: { quiet: [0, 2, 3][r.below(3)], pace: 0 },
  })
  owner({ op: 'start' })
  if (!box.t.s) throw Error('The room did not start')
  return box
}

const load = (root) => ({
  lobby: require(root + '/server/lobby.cjs'),
  engine: require(root + '/server/app/engine.cjs'),
  view: require(root + '/server/visibility.cjs'),
  captain: require(root + '/server/app/captain.cjs'),
})

module.exports = { choices, load, orders, random, room, ticket }
