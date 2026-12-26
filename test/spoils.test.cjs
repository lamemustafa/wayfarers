const { test } = require('node:test')
const assert = require('node:assert/strict')
const G = require('../server/app/round.cjs')

function duel() {
  const s = G.start(44, 0, 0, 2, 0, 0, { style: 'dominion', mode: 'solo', roam: true, rival: 1 })
  const w = G.W(s),
    mine = s.units.find((u) => u.p === 0),
    rival = s.units.find((u) => u.p === 1)
  s.units = [mine, rival]
  s.round = 10
  s.turn = 0
  for (const u of s.units)
    Object.assign(u, { r: 1, hp: G.hp({ ...u, r: 1 }), boat: false, done: false, moved: false })
  const land = (i) => w.map[i] !== 4 && !G.town(s, i)
  for (const i of w.map.keys()) {
    if (!land(i)) continue
    for (const j of w.disk(i, 1)) {
      if (j === i || !land(j)) continue
      mine.at = i
      rival.at = j
      G.survey(s, 0)
      const hit = G.field(s, mine).find((o) => o.k === 'hit' && o.j === j)
      if (hit?.back && !hit.kill) return { s, rival, hit }
    }
  }
  assert.fail('no strike with retaliation found')
}

test('The forecast promises a rival exactly the XP that hitting back earns', async () => {
  const { rivalXp } = await import('../client/combat/spoils.mjs')
  for (const xp of [0, 1]) {
    const { s, rival, hit } = duel()
    rival.xp = xp
    const text = rivalXp(hit, rival)
    G.execute(s, hit)
    assert.equal(rival.xp, xp + 1)
    assert.match(text, /They earn 1 battle XP/)
    assert.equal(/choose a promotion/.test(text), rival.xp >= 2)
  }
  const { rival, hit } = duel()
  assert.equal(rivalXp({ ...hit, back: 0 }, rival), '')
  assert.equal(rivalXp({ ...hit, kill: true }, rival), '')
  assert.equal(rivalXp(hit, undefined), '')
  assert.doesNotMatch(rivalXp(hit, { ...rival, rank: 2, xp: 5 }), /promotion/)
})
