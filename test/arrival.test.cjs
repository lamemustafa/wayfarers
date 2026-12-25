const { test } = require('node:test')
const assert = require('node:assert/strict')
const G = require('../server/app/round.cjs')
const C = require('../server/app/captain.cjs')

const orders = {
  'Settle here': ['settle'],
  'Take the light': ['light'],
  'Salvage here': ['salvage'],
  'Can attack': ['hit'],
  'Build a port': ['port', 'charter'],
  'Can build': ['build', 'upgrade', 'project'],
  'Work on the town': ['repair', 'perk'],
}

// Walk every marked move on a copy of the game, then compare with what the mark promised.
test('Every move mark tells the truth after the crew arrives', async () => {
  const { arrivals } = await import('../client/orders/arrival.mjs')
  const count = { job: 0, free: 0, stop: 0 }
  for (const seed of [3, 12, 21, 44]) {
    const s = G.start(seed, 1, 0, 2, 0, 0, { style: 'dominion', mode: 'solo', roam: true, rival: 1 })
    while (s.winner === null && s.round < 15) {
      if (s.turn === 0 && s.round % 2 === 0)
        for (const u of G.army(s, 0)) {
          const opts = G.field(s, u),
            before = JSON.stringify(s),
            marks = arrivals(s, u, opts)
          assert.equal(JSON.stringify(s), before, 'reading the marks changes nothing')
          assert.equal(arrivals(s, u, opts), marks, 'one list of orders is worked out once')
          for (const [j, mark] of marks) {
            const step = opts.find((o) => o.k === 'go' && o.j === j),
              copy = JSON.parse(before)
            G.execute(copy, JSON.parse(JSON.stringify(step)))
            const crew = copy.units.find((x) => x.id === u.id)
            if (!crew || crew.at !== j) continue
            const can = G.field(copy, crew).filter((o) => G.afford(copy, o)),
              where = [seed, s.round, u.r, j, mark.text].join(' ')
            count[mark.kind]++
            if (mark.kind === 'job') {
              const wanted = orders[mark.text]
              if (wanted)
                assert.ok(
                  can.some((o) => wanted.includes(o.k)),
                  where
                )
              else
                assert.ok(
                  can.some((o) => o.k === 'gather' && o.amount === mark.amount),
                  where
                )
            } else {
              const visible = G.sight(s, 0)
              const work = can.filter(
                (o) =>
                  !['go', 'promote', 'evolve', 'flight'].includes(o.k) && (o.k !== 'hit' || visible.has(o.j))
              )
              assert.deepEqual(
                work.map((o) => o.k),
                [],
                where
              )
            }
          }
        }
      for (const order of C.plan(s)) if (G.legal(s, order)) G.execute(s, order)
      G.end(s)
    }
  }
  assert.ok(count.job > 100 && count.free > 100 && count.stop > 100, JSON.stringify(count))
  console.log('marks checked', JSON.stringify(count))
})
