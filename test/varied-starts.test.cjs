const test = require('node:test')
const assert = require('node:assert/strict')
const G = require('../server/app/round.cjs')

function board(seed, clan, options = {}, land = 2, count = 4) {
  return G.start(seed, 0, land, count, clan, 0, {
    mode: 'solo',
    style: 'dominion',
    roam: true,
    rival: 4,
    ...options,
  })
}
function signature(s) {
  const { homes, spawns, keepers, bays, map, sites } = G.W(s)
  return { homes, spawns, keepers, bays, map, sites }
}

test('new layout does not remap old seeds, rooms or Home bays, including after cache eviction', () => {
  const classic = board(44, 0, {}, 0, 2)
  assert.deepEqual(G.W(classic).homes, [48, 138])
  const old = structuredClone(signature(classic))
  const next = board(44, 0, { varied: true }, 0, 2)
  const fresh = structuredClone(signature(next))
  assert.deepEqual(fresh.homes, [105, 81])
  assert.notDeepEqual(fresh, old)
  assert.deepEqual(signature(classic), old)
  for (const options of [{ mode: 'room' }, { mode: 'pass' }, { mode: 'watch' }, { roam: false }]) {
    assert.deepEqual(signature(board(44, 0, { ...options, varied: true })), signature(board(44, 0, options)))
  }
  for (let seed = 1; seed <= 15; seed++) board(seed, 1)
  assert.deepEqual(signature(JSON.parse(JSON.stringify(next))), fresh)
  assert.deepEqual(signature(classic), old)
})

test('small divided and crowded starts retain separation, outlets and opening orders', () => {
  for (const seed of [175273, 135875, 486104, 946446, 1401, 44]) {
    for (let clan = 0; clan < 4; clan++) {
      const s = board(seed, clan, { varied: true }, seed === 135875 ? 0 : 2)
      const w = G.W(s)
      for (const [p, i] of w.homes.entries()) {
        assert(w.homes.every((j) => j === i || w.dist(i, j) >= 6))
        assert.equal(w.map[w.bays[p]], 5)
        assert(w.disk(i, 2).some((j) => w.map[j] === 7 || (s.chosen[p] === 1 && w.map[j] === 2)))
        const turn = structuredClone(s)
        turn.turn = p
        const [rider, steward] = G.army(turn, p)
        assert(G.field(turn, steward).some((o) => o.k === 'gather' && G.afford(turn, o)))
        const go = G.field(turn, rider).find(
          (o) =>
            o.k === 'go' && w.dist(rider.at, o.j) === 1 && turn.towns.some((t) => t.at === o.j && t.p === -1)
        )
        assert(go && G.execute(turn, go))
        assert(G.field(turn, rider).some((o) => o.k === 'settle' && G.afford(turn, o)))
      }
    }
  }
})

test('layout 1 mixes coastal and inland openings without moving capitals for the chosen people', () => {
  const homes = new Set(),
    depths = new Set()
  for (let seed = 1; seed <= 20; seed++) {
    const expected = board(seed, 0, { varied: true }, 0)
    homes.add(G.W(expected).homes[0])
    depths.add(!!expected.inland)
    for (let clan = 0; clan < 4; clan++) {
      const s = board(seed, clan, { varied: true }, 0)
      assert.deepEqual(G.W(s).homes, G.W(expected).homes)
      assert.equal(s.startLayout, 1)
      assert.equal(s.portRoutes, 1)
      for (const [p, i] of G.W(s).homes.entries()) {
        const w = G.W(s),
          bay = w.bays[p]
        assert.equal(w.dist(i, bay), s.inland ? 2 : 1)
        const sea = new Set([bay])
        for (const j of sea) {
          if (w.near[j].length < 6) break
          for (const k of w.near[j]) if (G.S.water(w.map[k])) sea.add(k)
        }
        assert([...sea].some((j) => w.near[j].length < 6))
        assert.deepEqual(s.sides[p].stock, [8, 6, 1, 3])
        assert.equal(s.sides[p].draft, 2)
        assert.deepEqual(
          G.army(s, p).map((u) => u.r),
          [0, 4]
        )
      }
    }
  }
  assert.deepEqual(depths, new Set([true, false]))
  assert(homes.size >= 10)
})

test('all four captains play five rounds with legal orders and the original initiative', () => {
  const Captain = require('../server/app/captain.cjs')
  for (const style of ['dominion', 'crown', 'season', 'wake']) {
    for (let land = 0; land < 5; land++) {
      const args = [1401 + land, 0, land, 4, land % 4, -1]
      const options = { mode: 'solo', style, roam: true, rival: 4 }
      const old = G.start(...args, options)
      const s = G.start(...args, { ...options, varied: true })
      assert.deepEqual(s.chosen, old.chosen)
      assert.equal(s.first, old.first)
      assert.deepEqual(s.bonus, old.bonus)
      const acted = new Set()
      for (let i = 0; i < 5 * s.count; i++) {
        const p = s.turn
        for (const order of Captain.plan(s)) {
          assert(G.legal(s, order), order.k)
          assert(G.execute(s, order))
          assert(s.sides[p].stock.every((n) => n >= 0))
          acted.add(s.chosen[p])
        }
        G.end(s)
      }
      assert.equal(s.round, 6)
      assert.equal(s.turn, s.first)
      assert.equal(acted.size, 4)
    }
  }
})

test('captains plan research and training for the rolled bay, leaving classic maps alone', () => {
  const { research } = require('../server/app/captain.cjs')
  const { pilot } = require('../server/app/ai/pilot.cjs')
  for (const land of [0, 3]) {
    for (const varied of [true, false]) {
      const s = board(1, 2, { varied }, land, 2)
      const w = G.W(s)
      const inland = w.dist(w.homes[0], w.bays[0]) === 2
      assert.equal(inland, varied ? land === 0 : land === 3)
      // With only five logs, reserve a port on the coast. Inland, hire a guard.
      s.sides[0].stock = [8, 5, 1, 10]
      const train = pilot(s, 0, null).train(G.mine(s, 0)[0], 'grow')
      assert.equal(train?.v, inland ? 1 : undefined)
      // Coastal research still follows local terrain priorities.
      const study = research(s, 'grow')
      assert.equal(G.tech[study.v][0], inland ? 'Caravans' : land === 3 ? 'Trails' : 'Sails')
    }
  }
})

test('coast codes replay varied maps with or without crew search and reject incompatible versions', async () => {
  const { parsePreset, preset } = await import('../client/setup/coast-code.mjs')
  for (const crewSearch of [false, true]) {
    const settings = board(44, 0, { crewSearch, varied: true }).settings
    const code = preset(settings)
    assert.equal(code.split('-').slice(2).join('-'), crewSearch ? 'R-V' : 'V')
    const replay = parsePreset(code.toLowerCase())
    assert.equal(replay.options.varied, true)
    assert.equal(!!replay.options.crewSearch, crewSearch)
    assert.equal(preset(replay), code)
    const classic = code.slice(0, -2)
    assert.equal(parsePreset(classic).options.varied, undefined)
    assert.equal(preset(parsePreset(classic)), classic)
    assert.equal(parsePreset(code + '-R'), undefined)
  }
  const home = preset(board(44, 0, { roam: false }).settings)
  assert.equal(parsePreset(home + '-V'), undefined)
})
