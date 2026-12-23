const { test } = require('node:test')
const assert = require('node:assert/strict')
const G = require('../server/app/round.cjs')
test('Stable device keys separate solo, pass, legacy and simultaneous seats', async () => {
  const keys = await import('../client/persistence/keys.mjs')
  assert.equal(keys.localSlot(false), 'wayfarers.realm.v1')
  assert.equal(keys.localSlot(true), 'wayfarers.realm.v1.pass')
  assert.equal(keys.seatSlot('example', false), 'wayfarers.realm.v1.wifi.example')
  assert.equal(keys.seatSlot('example', true), 'wayfarers.realm.v1.sim.example')
  assert.equal(keys.recentRoomsKey, 'wayfarers.games')
})
test('A campaign survives repeated reads across all modes and retains the camera used before aiming', async () => {
  const { readCampaign, snapshot } = await import('../client/persistence/campaign.mjs')
  for (const [i, style] of ['dominion', 'season', 'wake', 'crown'].entries()) {
    for (const mode of ['solo', 'pass', 'watch']) {
      const game = G.start(111 + i, 0, i, 2, i, 0, {
        mode,
        style,
        roam: true,
        humans: mode === 'pass' ? 2 : mode === 'watch' ? 0 : 1,
        rival: (i + 1) % 4,
      })
      const cam = { x: 13, y: 26, z: 1.22 },
        start = {
          s: game,
          parked: [7],
          routes: { 0: 2 },
          pins: { 0: 9 },
          swift: false,
          notes: [[1, 'Scout']],
          history: [{ sel: 3 }],
          sel: 2,
          mode: 'unit',
          target: null,
          cam,
          grid: true,
        }
      const raw = JSON.stringify(start)
      const read = readCampaign(raw)
      const saved = snapshot(
        { ...read.session, room: { ticket: 'private' }, previewCam: cam },
        { ...read.view, aim: true, cam: { x: 0 } }
      )
      assert.equal(saved.cam, cam)
      assert(!JSON.stringify(saved).includes('private'))
      assert.deepEqual(readCampaign(JSON.stringify(saved)), read)
      assert.equal(read.session.game.style, style)
      assert.equal(read.session.game.mode, mode)
    }
  }
  assert.throws(() => readCampaign('{'))
  assert.throws(() => readCampaign('{}'), /Invalid campaign/)
})
test('Quota fallback preserves the board and only removes history in the stored copy', async () => {
  const { writeCampaign } = await import('../client/persistence/campaign.mjs')
  const data = { s: { round: 19 }, history: [42] },
    writes = []
  const store = {
    setItem(k, raw) {
      writes.push([k, JSON.parse(raw)])
      if (writes.length === 1) throw Error('full')
    },
  }
  assert.equal(writeCampaign(store, 'solo', data), 'compact')
  assert.deepEqual(writes, [
    ['solo', data],
    ['solo', { s: { round: 19 }, history: [] }],
  ])
  assert.deepEqual(data.history, [42])
  assert.throws(
    () =>
      writeCampaign(
        {
          setItem() {
            throw Error('full')
          },
        },
        'solo',
        data
      ),
    /full/
  )
})
