'use strict'
const test = require('node:test')
const A = require('node:assert/strict')
const E = require('../server/app/engine.cjs')
const Captain = require('../server/app/captain.cjs')
const { G } = E

// Everyone plans like a captain, so these are ordinary rounds from full matches.
function plans(s) {
  return s.sides.map((side, p) => {
    const x = structuredClone(s)
    x.turn = p
    const list = []
    if (side.dead) return list
    for (const a of Captain.plan(x)) {
      list.push(E.simple(a))
      G.execute(x, a)
      if (x.winner !== null) break
    }
    return list
  })
}
const at = (r, o) => r.s.units.find((u) => u.id === o.actor)?.at
const held = (r, o) =>
  ![undefined, o.req.j].includes(at(r, o)) &&
  r.report[o.p].notes.some((n) => n.startsWith(o.name + ' · Same destination'))

// Both matches stopped crews for a rival that could not move.
test('a crew is only held by a rival that could have reached the same hex', () => {
  let clashes = 0
  const phantom = []
  for (const g of [5, 9]) {
    let s = E.open(
      G.start(g * 31 + 5, g % 3, g % 5, 3, 0, 0, {
        mode: 'room',
        style: 'dominion',
        humans: 3,
        limit: 30,
        roam: true,
        tribes: [0, 1, 2],
      })
    )
    while (s.winner === null && s.round < 26) {
      const orders = plans(s)
      const result = E.resolve(s, orders)
      const goes = orders.flatMap((q, p) =>
        s.sides[p].dead ? [] : E.compile(s, p, q).filter((o) => o.req.k === 'go')
      )
      const last = (o) => o.actor < s.next && goes.findLast((x) => x.p === o.p && x.actor === o.actor) === o
      const pair = (o) => last(o) && goes.filter((x) => x.req.j === o.req.j).length === 2
      for (const a of goes)
        for (const b of goes) {
          if (a.p >= b.p || a.req.j !== b.req.j || !pair(a) || !pair(b)) continue
          if (!held(result, a) || !held(result, b)) continue
          clashes++
          // Take one crew's order away. The other must then arrive.
          for (const [gone, stays] of [
            [a, b],
            [b, a],
          ]) {
            const without = orders.map((q, p) => {
              if (p !== gone.p) return q
              const cut = q.findIndex((o) => o.k === 'go' && o.i === gone.req.i && o.j === gone.req.j)
              return q.slice(0, cut)
            })
            const alone = E.resolve(s, without)
            if (at(alone, stays) === at(result, stays)) phantom.push({ game: g, round: s.round, hex: a.req.j, seat: stays.p, crew: stays.name })
          }
        }
      s = result.s
    }
  }
  A(clashes > 5, 'only ' + clashes + ' clashes were tested')
  A.deepEqual(phantom, [], phantom.length + ' of ' + clashes + ' clashes')
})
