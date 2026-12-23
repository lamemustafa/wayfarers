const { test } = require('node:test')
const assert = require('node:assert/strict')

const world = { size: 4, width: 5550, height: 3146 }
const sw = 3489,
  sh = 1978
const view = (width, height, dpr, z) => ({
  width,
  height,
  dpr,
  ctx: { canvas: { height: Math.round(height * dpr) - 45 } },
  cam: { x: 0, y: 0, z },
  panning: true,
})

test('Scrolling ground covers the visible raster with integer margins through drags, reversals and corners', async () => {
  const { Coast } = await import('../client/render/coast.mjs')
  for (const v of [
    view(1060, 740, 1, 0.53036851),
    view(390, 844, 2, 0.48),
    view(1438, 819, 1.25, 1.42),
    view(1536, 864, 2, 0.18),
  ]) {
    let old
    const sx = sw / world.width,
      sy = sh / world.height
    for (let i = 0; i <= 500; i++) {
      const { cam } = v
      cam.x = world.width * (1 - Math.abs(i - 250) / 250)
      cam.y = world.height * (0.5 + 0.5 * Math.cos((i * Math.PI) / 50))
      const f = Coast.frame(world, v, sw, sh, old, true)
      assert.ok(f.x >= 0 && f.r <= sw && f.y >= 0 && f.b <= sh)
      assert.ok([f.x, f.r, f.y, f.b].every(Number.isInteger))
      const left = cam.x - v.width / (2 * cam.z),
        top = cam.y - v.height / (2 * cam.z)
      assert.ok(f.x <= Math.max(0, Math.floor(left * sx) - 6))
      assert.ok(f.r >= Math.min(sw, Math.ceil((left + v.width / cam.z) * sx) + 6))
      assert.ok(f.y <= Math.max(0, Math.floor(top * sy) - 6))
      assert.ok(f.b >= Math.min(sh, Math.ceil((top + v.ctx.canvas.height / v.dpr / cam.z) * sy) + 6))
      if (old) {
        assert.equal(old.r - old.x, f.r - f.x)
        assert.equal(old.b - old.y, f.b - f.y)
      }
      assert.equal(
        Coast.frame(world, v, sw, sh, f, true),
        f,
        'holding at the edge must reuse the same surface'
      )
      old = f
    }
    v.panning = false
    v.cam.z = 1.4
    const next = Coast.frame(world, v, sw, sh, old, true)
    assert.ok(
      (next.r - next.x) * (next.b - next.y) <=
        Math.max(1350000, 2 * ((v.width * sx) / 1.4 + 310) * ((v.height * sy) / 1.4 + 310))
    )
  }
})

test('A drag leads on the crossed axis only. Fog and unwindowed maps retain their bounds', async () => {
  const { Coast } = await import('../client/render/coast.mjs')
  const v = view(1060, 740, 1, 0.53)
  v.cam.x = 2400
  v.cam.y = 1530
  const old = Coast.frame(world, v, sw, sh, null, true)
  v.cam.x += 310
  v.cam.y -= 80
  const f = Coast.frame(world, v, sw, sh, old, true)
  assert.equal(f.y, old.y)
  assert.ok(f.x > old.x)
  const centered = Coast.frame(world, v, sw, sh, null)
  assert.ok(f.x > centered.x)
  v.panning = false
  assert.deepEqual(Coast.frame(world, v, sw, sh, null), centered)
  const small = Coast.frame({ ...world, size: 1 }, v, sw, sh, null, true)
  assert.deepEqual([small.x, small.y, small.r, small.b], [0, 0, sw, sh])
})

test('A short zoom reversal can reuse the ground, but a settled zoom drops the oversized window', async () => {
  const { Coast } = await import('../client/render/coast.mjs')
  const v = view(1060, 740, 1, 0.53)
  v.cam.x = world.width / 2
  v.cam.y = world.height / 2
  const old = Coast.frame(world, v, sw, sh, null, true)
  v.panning = false
  v.rolling = true
  v.cam.z = 1.3
  assert.equal(Coast.frame(world, v, sw, sh, old, true), old)
  v.rolling = false
  const settled = Coast.frame(world, v, sw, sh, old, true)
  assert.ok((settled.r - settled.x) * (settled.b - settled.y) < (old.r - old.x) * (old.b - old.y))
  const whole = Coast.frame(world, null, sw, sh, null, true)
  v.rolling = true
  assert.notEqual(Coast.frame(world, v, sw, sh, whole, true), whole)
})
