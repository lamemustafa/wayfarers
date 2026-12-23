import { Civic } from '../settlements/models.mjs'
import { G, line, oval } from './brush.mjs'
import { paintState } from './state.mjs'
import { neighboursAtWork } from './regions.mjs'
import { art } from './sprites.mjs'
import { trace } from './trails.mjs'

// Choose one visible street for the town's residents. They have no hit
// target, hero marker or ability to travel into another hex under fog.
function localLife(v, c, t, occupied) {
  const visible = paintState.watch || v.s.winner !== null || paintState.seen.has(t.at)
  if (!visible || paintState.scale < 0.7 || t.chart || t.p < 0 || (!v.study && v.aim)) return
  const important = v.study || v.sel === t.at || t.home === t.p
  if (!important && (paintState.scale < 1.04 || neighboursAtWork(v.s, c.i) > 2)) return
  const cl = G.clan(v.s, t.p),
    n = Civic.phase(t)
  let a = c.X,
    b = c.Y
  const next = paintState.lanes.get(t.at)
  const road = next != null && paintState.world.C[next].Y >= b && !paintState.reach.has(next) ? next : null
  // A garrison and action markers take priority over a passing household.
  if (
    !v.study &&
    ((occupied && (road == null || paintState.world.C[road].X > a)) ||
      (paintState.reach.has(c.i) && paintState.scale < 0.84))
  )
    return

  const dest = road != null ? paintState.world.C[road] : null
  const dx = dest ? dest.X - a : 0,
    dy = dest ? dest.Y - b : 0
  // A footpath or a turning court stays within the town's own boundary.
  if (dest) {
    const d = Math.hypot(dx, dy)
    paintState.residents.push({
      a,
      b,
      dx: dx / d,
      dy: dy / d,
      road: true,
      cl,
      n,
      id: c.i,
      key: Civic.citizen(cl, t),
    })
  } else
    paintState.residents.push({ a, b, dx: 1, dy: 0, road: false, cl, n, id: c.i, key: Civic.citizen(cl, t) })
}
function neighbours(v, T) {
  for (const o of paintState.residents) {
    const { a, b, dx, dy, n, key, id, road } = o
    const t = v.still ? 0.51 : (T * 0.054 + 0.097 * id) % 1,
      sway = Math.sin(2 * Math.PI * t)
    const d = road ? 55 + sway * 7 : v.study ? 43 + 3 * sway : 31 + 1.4 * sway,
      sign = dx < 0 ? -1 : 1
    const px = a + dx * d,
      py = b + (road ? dy * d + 11 : v.study ? 28 : 19)
    const size = v.study ? 0.373 : road ? 0.337 : 0.292
    const beat = T * [3.7, 2.6, 3.19, 4.35][o.cl] + id
    paintState.context.save()
    paintState.context.translate(
      px,
      py - (v.still ? 0 : [1, 0.64, 1.3, 1.62][o.cl] * Math.abs(Math.sin(beat)))
    )
    paintState.context.scale(sign, 1)
    oval(0, 0, 10.2, 3.1, '#5036213e')
    oval(1, -0.4, 6.8, 2.05, '#412c2545')
    art(key, 0, 0, size)
    paintState.context.restore()
  }
}
function beacon(v, { a, b, cl, u, f }, T) {
  // At full growth a glass lantern, hearth, sun dial or fireflies come alive.
  const t = v.still ? 0 : T + f * 4
  const tone = ['#ffdb6c', '#ffa127', '#ffe582', '#e5fd76'][cl]
  paintState.context.save()
  paintState.context.translate(a, b)
  paintState.context.scale(u, u)
  const glow = (a, b, z, o) => {
    paintState.context.globalAlpha = o
    const sun = paintState.context.createRadialGradient(a, b, 0, a, b, z)
    sun.addColorStop(0, '#fffeca')
    sun.addColorStop(0.29, tone + 'cf')
    sun.addColorStop(1, tone + '00')
    oval(a, b, z, z, sun)
  }
  if (!cl) {
    paintState.context.save()
    paintState.context.scale(Math.cos(t * 0.88) * 0.96, 0.56)
    const ray = paintState.context.createLinearGradient(0, 0, 37, 0)
    ray.addColorStop(0, '#fffcaaab')
    ray.addColorStop(1, '#fff8ac00')
    paintState.context.fillStyle = ray
    paintState.context.beginPath()
    paintState.context.moveTo(0, -2)
    paintState.context.lineTo(37, -13)
    paintState.context.lineTo(37, 9)
    paintState.context.lineTo(0, 3)
    paintState.context.fill()
    paintState.context.restore()
    glow(0, 0, 14, 0.86)
  } else if (cl === 1) {
    glow(0, 0, 13 + Math.sin(t * 3), 0.94)
    for (let k = 0; k < 3; k++) {
      const n = (t * 0.48 + k / 3 + 0.11) % 1
      paintState.context.globalAlpha = 1 - n
      oval(Math.sin(7 * n) * 4, -n * 13, 1.4, 2.6, tone)
    }
  } else if (cl === 2) {
    glow(0, 0, 13, 0.73)
    paintState.context.globalAlpha = 0.91
    paintState.context.rotate(0.18 * t)
    for (let k = 0; k < 8; k++) {
      line(
        [
          [0, 5],
          [0, 8.5],
        ],
        '#fff3a9',
        1.42
      )
      paintState.context.rotate(Math.PI / 4)
    }
  } else {
    for (let k = 0; k < 5; k++) {
      const n = t * 0.7 + (k * 2 * Math.PI) / 5
      const h = 15 * Math.cos(n),
        j = 4 * Math.sin(n) + 2 * Math.cos(n * 2)
      glow(h, j, 6, 0.93)
      oval(h, j, 1.45, 1.75, '#ffffbe')
    }
  }
  paintState.context.restore()
}
function buildingLight(v, time) {
  const h = v.fx?.hearth
  if (!h || v.still || paintState.scale < 0.48) return
  const age = (time - v.fx.start) / 1020
  if (age < 0 || age > 1) return
  const c = paintState.world.C[h.at],
    cl = G.clan(v.s, paintState.viewer),
    tone = ['#ff7642', '#baf5ff', '#ffd443', '#a7ed73'][cl]
  paintState.context.save()
  paintState.context.globalAlpha = Math.sin(age * Math.PI)
  oval(c.X, c.Y + 9, 34 + 12 * age, 17 + 7 * age, null, tone, 2.4)
  for (let i = 0; i < 10; i++) {
    const t = (i + 1) * 2.4,
      px = c.X + Math.cos(t) * (28 + 16 * age),
      py = c.Y + 6 + Math.sin(t) * 11 - age * age * (21 + 5 * i)
    paintState.context.save()
    paintState.context.translate(px, py)
    paintState.context.rotate(t + age * 4)
    trace(cl, 0, 0, t, 1.36)
    paintState.context.restore()
  }
  paintState.context.restore()
}

export { beacon, buildingLight, localLife, neighbours }
