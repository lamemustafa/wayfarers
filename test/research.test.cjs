const test = require('node:test')
const assert = require('node:assert/strict')
const { tech } = require('../server/app/rules/catalog.cjs')

let researchGraph
test.before(async () => ({ researchGraph } = await import('../client/research/graph.mjs')))

test('research graph uses the live catalog, mode visibility, and tradition gates', () => {
  const base = researchGraph(tech, { dominion: false })
  assert.deepEqual(
    base.ids,
    Array.from({ length: 16 }, (_, id) => id)
  )
  assert.deepEqual(base.parents(8), [4, 5])
  assert.deepEqual(base.children(0), [4])
  assert.equal(base.blocked(16), false)
  assert.equal(base.pending(16), false)

  const townNeeded = researchGraph(tech, { dominion: true, chartered: false })
  assert.equal(townNeeded.ids.length, tech.length)
  assert.equal(townNeeded.pending(16), true)
  assert.equal(townNeeded.pending(22), true)
  assert.equal(townNeeded.pending(24), false)

  const iron = researchGraph(tech, { dominion: true, vow: 17, chartered: true })
  assert.equal(iron.blocked(17), false)
  assert.equal(iron.blocked(21), false)
  assert.equal(iron.blocked(16), true)
  assert.equal(iron.blocked(20), true)
  assert.equal(iron.blocked(24), false)
})

test('research graph traces a unique prerequisite-first path and keeps logical ancestry', () => {
  const learned = new Set([2, 7])
  const graph = researchGraph(tech, { learned: (id) => learned.has(id) })
  assert.deepEqual(graph.trail(11), {
    all: [2, 6, 3, 7, 11],
    remaining: [6, 3, 11],
    total: 19,
  })
  assert.equal(graph.group(8), 0)
  assert.equal(graph.group(11), 2)
  assert.equal(graph.group(15), 2)
})

test('research graph handles diamond and deep synthetic catalogs without recursive traversal', () => {
  const diamond = [
    ['Sails', 1, []],
    ['Masonry', 2, []],
    ['Harbour', 3, [0, 1]],
    ['Fleet', 4, [2, 1]],
  ]
  const graph = researchGraph(diamond, { price: (id) => diamond[id][1] })
  assert.deepEqual(graph.trail(3), { all: [0, 1, 2, 3], remaining: [0, 1, 2, 3], total: 10 })
  assert.equal(graph.group(3), 0)

  const deep = Array.from({ length: 512 }, (_, id) => ['T' + id, 1, id ? [id - 1] : []])
  const deepGraph = researchGraph(deep)
  const route = deepGraph.trail(511)
  assert.equal(route.all.length, 512)
  assert.equal(route.all[0], 0)
  assert.equal(route.all.at(-1), 511)
  assert.equal(route.total, 512)
})

test('research graph rejects malformed references and cycles before exposing a route', () => {
  assert.throws(() => researchGraph([['Bad', 1, [1]]]), /outside the catalog/)
  assert.throws(() => researchGraph([['Bad', 1, ['0']]]), /integer ID/)
  assert.throws(
    () =>
      researchGraph([
        ['Sails', 1, [1]],
        ['Masonry', 1, [0]],
      ]),
    /Circular research prerequisite/
  )
})

test('wider catalogs can add an independent root and many more branches without moving existing IDs', () => {
  const extended = [
    ...tech,
    ['New subject', 5, []],
    ...Array.from({ length: 128 }, (_, id) => ['Extra ' + id, 3, [tech.length, 0]]),
  ]
  const graph = researchGraph(extended)
  assert.deepEqual(graph.roots, [0, 1, 2, 3, tech.length])
  assert.equal(graph.children(tech.length).length, 128)
  assert.equal(graph.group(extended.length - 1), tech.length)
  assert.equal(graph.trail(extended.length - 1).total, 5 + tech[0][1] + 3)
  const compact = researchGraph(extended, { dominion: false })
  for (const id of compact.ids) assert(compact.children(id).every((k) => compact.ids.includes(k)))
})

test('every discovery has one seat and sits below the requirements drawn in its path', async () => {
  const { seats, subject, tradition } = await import('../client/research/paths.mjs')
  const graph = researchGraph(tech)
  const lane = (k) => subject(graph, k)
  const taken = new Set()
  for (const k of graph.ids) {
    if (tradition(k)) continue
    assert.ok(seats[k], tech[k][0] + ' needs a seat in client/research/paths.mjs')
    const [row, column] = seats[k]
    assert.ok(column >= 1 && column <= 5)
    for (const half of [column, column + 1]) {
      const place = [lane(k), row, half].join()
      assert.ok(!taken.has(place), tech[k][0] + ' overlaps another discovery')
      taken.add(place)
    }
    for (const parent of graph.parents(k))
      if (lane(parent) === lane(k))
        assert.ok(seats[parent][0] < row, tech[k][0] + ' sits above ' + tech[parent][0])
  }
})
