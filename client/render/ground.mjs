import { G, S, cream, gold, ink, line, oval, shade, tau, wine } from './brush.mjs'
import { paintState } from './state.mjs'
import { color } from './sprites.mjs'

function lawn(v, c) {
  const { X: a, Y: b, i, fl } = c,
    t = paintState.towns.get(i),
    u = paintState.troops.get(i)
  if (u && !u.boat && paintState.world.map[i] === 5) {
    // On foot in the shallows. The light curve marks the waterline at the boots.
    const h = [
      [a - 30, b + 9],
      [a - 17, b + 1],
      [a + 16, b + 2],
      [a + 29, b + 12],
      [a + 22, b + 18],
      [a + 3, b + 22],
      [a - 19, b + 20],
      [a - 28, b + 15],
    ]
    for (let k = 0; k < 3; k++) {
      paintState.context.beginPath()
      for (let [p, q] of h) paintState.context.lineTo(p, q + (k === 1 ? 2 : 0))
      paintState.context.closePath()
      paintState.context.fillStyle = ['#bdf7d49e', '#be9856', '#ffe1a1'][k]
      paintState.context.fill()
      if (!k) {
        paintState.context.lineWidth = 6
        paintState.context.strokeStyle = '#a4fff99c'
        paintState.context.stroke()
      }
    }
    oval(a + 23, b + 13, 4, 2, '#b29972')
    oval(a - 19, b + 17, 3, 2, '#b4996c')
    paintState.springs.push([a, b, fl])
    return
  }
  if (!t || t.chart) return
  const l = t.p === -1 ? -1 : t.lvl,
    occ = !!u
  paintState.context.save()
  paintState.context.translate(a + (occ ? -16 : 0), b + (occ ? -6 : 5))
  paintState.context.scale(occ ? 0.68 : 1, occ ? 0.68 : 1)
  const size = l < 0 ? 30 : l === 0 ? 31 : l === 1 ? 34 : 39,
    jit = S.rng(fl + 5)
  function rim(scale, h, color) {
    paintState.context.beginPath()
    for (let k = 0; k < 12; k++) {
      const r = size * scale * (1 + 0.041 * Math.sin(fl + k * 2.34)),
        d = (k * tau) / 12 + 0.106
      paintState.context.lineTo(r * Math.cos(d), r * 0.581 * Math.sin(d) + h)
    }
    paintState.context.closePath()
    paintState.context.fillStyle = color
    paintState.context.fill()
  }
  rim(1.1, 3, '#54331737')
  rim(1, 2, l >= 1 ? '#b18a5c' : '#b89350')
  rim(1, 0, l >= 1 ? '#ffdc9b' : '#e4b96a')
  rim(0.91, 0.4, l >= 2 ? '#e7c186' : '#d5a45d')
  if (l >= 1)
    for (let k = 0; k < 19; k++) {
      let d = 0.055 + (Math.PI * k) / 18,
        r = size * 0.94
      const px = r * Math.cos(d),
        py = r * 0.584 * Math.sin(d)
      line(
        [
          [px, py],
          [px * 0.873, py * 0.855],
        ],
        '#8563437a',
        1
      )
    }
  for (let j = 0; j < 7; j++) {
    const y = 14 + j * 2.14
    if (y < 18 || l < 0) continue
    const m = Math.sin(j * 0.78 + fl) * 1.74
    oval(m, y, 3.3 + jit() * 1.6, 1.47, '#ae813f')
    oval(m, y - 0.7, 3.4, 1.32, '#f8d8a1')
  }
  paintState.context.restore()
}

// Trace only the outer boundary of each kind of move. The hex centers
// and their neighbours come from the same view used to accept a tap.
const corners = [
  [0, -51],
  [50, -25],
  [50, 25],
  [0, 51],
  [-50, 25],
  [-50, -25],
]
function movementArea(c, stop) {
  const { context: d, reach, world, scale } = paintState
  let shared = 0
  for (const n of world.near[c.i]) {
    const other = reach.get(n)
    if (other?.k !== 'go' || (!stop && other.stop)) continue
    const q = world.C[n],
      right = q.X > c.X
    const side = Math.abs(q.Y - c.Y) < 1 ? (right ? 1 : 4) : q.Y < c.Y ? (right ? 0 : 5) : right ? 2 : 3
    shared |= 1 << side
  }
  shade(c.X, c.Y, stop ? '#5982bf20' : '#62ffcd35', '#fffced94', 1 / scale)
  d.save()
  d.translate(c.X, c.Y)
  d.beginPath()
  for (let side = 0; side < 6; side++) {
    if (shared & (1 << side)) continue
    d.moveTo(...corners[side])
    d.lineTo(...corners[(side + 1) % 6])
  }
  d.lineCap = 'round'
  if (stop) d.setLineDash([6 / scale, 5 / scale])
  d.lineWidth = (stop ? 3.4 : 4.3) / scale
  d.strokeStyle = stop ? '#102d4fd9' : '#043d38e8'
  d.stroke()
  d.lineWidth = (stop ? 1.5 : 2.3) / scale
  d.strokeStyle = stop ? '#e6f2ff' : '#8dffe3'
  d.stroke()
  d.restore()
}

function base(v, c) {
  const { s, mode, sel, opts, aim } = v,
    i = c.i,
    a = c.X,
    b = c.Y
  const tile = paintState.world.map[i],
    occup = paintState.troops.has(i),
    tr = paintState.towns.get(i),
    dock = paintState.harbors.get(i)
  if (S.water(tile)) paintState.sea.push(c)
  if (!paintState.seen.has(i) && !paintState.watch && s.winner === null) {
    shade(a, b, '#0c465637')
    if (tr) {
      paintState.context.save()
      paintState.context.setLineDash([6, 5])
      shade(a, b, null, '#eff4df90', 1.9)
      paintState.context.restore()
    }
  }
  if (v.grid) shade(a, b, null, '#183f4b73', 1.25 / paintState.scale)
  if (mode === 'town' && paintState.towns.has(sel)) {
    const t = paintState.towns.get(sel)
    if (t.p === paintState.viewer && (t.port === i || t.plots.includes(i)))
      shade(a, b, '#ffca322b', '#ffdb58', 3.6)
    else if (paintState.world.dist(sel, i) <= G.range(t)) shade(a, b, '#fff8e51e', '#ffffe27a', 1.35)
  }
  if (paintState.work.has(i)) {
    const owner = paintState.work.get(i)
    shade(a, b, color(s, owner.p, 1) + '1e')
  }
  const possible = paintState.reach.get(i)
  if (possible?.k === 'go' && !aim && paintState.scale >= 0.48) {
    movementArea(c, possible.stop)
  }
  if ((i === sel && !v.busy) || i === v.target || i === aim?.j) {
    let col = i === aim?.j ? '#b72d1c' : i === sel ? ink : '#804a0d'
    oval(a, b + 7, 40, 23, '#fff8bf31', cream, 5.25)
    oval(a, b + 7, 40, 23, null, col, 3.1)
    oval(a, b + 7, 37.6, 20.8, null, gold, 1.85)
  }
  if (tr?.p === -1 && possible?.k === 'go') oval(a, b + 7, 43, 27, '#ffed7770', gold, 4)
  if (possible?.k === 'hit') oval(a, b + 8, 42, 24, null, wine, 4)
}

export { base, lawn }
