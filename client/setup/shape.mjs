import { $, G, S } from '../runtime/core.mjs'

// The preview deliberately omits homes, units, resources, sites and rival identities.
function coastSilhouette(c) {
  const el = $('tidemap'),
    q = G.start(c.seed, c.size, c.land, c.count, c.cl, c.first, {
      ...c.options,
      mode: c.options.varied ? 'solo' : 'watch',
    }),
    world = G.W(q),
    x = el.getContext('2d'),
    z = Math.min(340 / world.width, 210 / world.height)
  el.setAttribute(
    'aria-label',
    S.lands[c.land] + ' · coastline only · ' + world.w + ' by ' + world.h + ' · no starts shown'
  )
  x.clearRect(0, 0, 360, 230)
  x.save()
  x.translate(180 - (world.width * z) / 2, 115 - (world.height * z) / 2)
  x.scale(z, z)
  x.lineJoin = 'round'
  const coast = new Path2D()
  for (const cell of world.C) {
    if (S.water(world.map[cell.i])) continue
    for (let k = 0; k < 6; k++) {
      const a = Math.PI * (k / 3 - 0.5),
        pt = [cell.X + 58.5 * Math.cos(a), cell.Y + 52 * Math.sin(a)]
      if (!k) coast.moveTo(...pt)
      else coast.lineTo(...pt)
    }
    coast.closePath()
  }
  for (const [col, l] of [
    ['#4cb4ba77', 12],
    ['#73d9cb', 6],
    ['#ffdb83', 3.5],
  ]) {
    x.strokeStyle = col
    x.lineWidth = l / z
    x.stroke(coast)
  }
  x.fillStyle = ['#9abb54', '#b2cec5', '#6aba70', '#d1b051', '#92bc77'][c.land]
  x.fill(coast)
  x.clip(coast)
  const shade = x.createLinearGradient(0, 0, 0, world.height)
  shade.addColorStop(0, '#fff1b373')
  shade.addColorStop(1, '#02402966')
  x.fillStyle = shade
  x.fillRect(0, 0, world.width, world.height)
  x.restore()
}
export { coastSilhouette }
