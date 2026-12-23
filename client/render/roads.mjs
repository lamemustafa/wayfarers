import { Civic } from '../settlements/models.mjs'
import { G, S, line, oval, tau } from './brush.mjs'
import { paintState } from './state.mjs'
import { iFrom } from './combat.mjs'

// Roads are drawn only between already-charted, reported destinations.
// Select a shortest continuous land path. No line out to an offshore farm.

function linkSites(s, finished) {
  paintState.avenues = []
  paintState.lanes = new Map()
  streets = []
  const fresh = new Map()
  const streetsById = new Map()
  const preference = (a, b) =>
    Math.abs(paintState.world.C[b].Y - paintState.world.C[a].Y) +
    (paintState.world.C[b].Y < paintState.world.C[a].Y ? 300 : 0)
  const visible = (i) => finished || s.sides[paintState.viewer].seen[i]
  for (const t of paintState.towns.values()) {
    if (t.p < 0 || !visible(t.at)) continue

    for (const edge of G.links(
      s,
      t,
      visible,
      (i) => finished || t.p === paintState.viewer || paintState.seen.has(i)
    )) {
      const [a, b, , dock] = edge
      paintState.avenues.push(edge)
      const id = Math.min(a, b) * paintState.world.n + Math.max(a, b)
      const hash = [
        a,
        b,
        G.clan(s, t.p),
        Civic.phase(t),
        dock,
        paintState.work.has(a),
        paintState.work.has(b),
        paintState.towns.has(a),
        paintState.towns.has(b),
      ].join('/')
      let r = paintState.streetCache.get(hash)
      if (!r) r = street(s, a, b, t, dock)
      if (r.t !== t) r = { ...r, t }
      fresh.set(hash, r)
      const old = streetsById.get(id)
      if (
        !old ||
        (t.p === paintState.viewer && old.t.p !== paintState.viewer) ||
        (old.t.p === t.p && t.lvl > old.t.lvl)
      )
        streetsById.set(id, r)
      if (
        !dock &&
        a === t.at &&
        !paintState.troops.has(b) &&
        !paintState.towns.has(b) &&
        !S.water(paintState.world.map[b]) &&
        (finished || paintState.seen.has(b)) &&
        (!paintState.lanes.has(t.at) || preference(a, b) < preference(a, paintState.lanes.get(t.at)))
      )
        paintState.lanes.set(t.at, b)
    }
  }
  streets = [...streetsById.values()]
  paintState.streetCache = fresh
}
// All roads follow legal supply edges. The path breaks into irregular earth,
// verge and local pavers. A shared junction is painted once, whichever end is selected.
const paving = [
  ['#9c6737', '#dbad68', '#f8dd9e', '#fff2cf', '#ad7344'], // shell and sand
  ['#515447', '#788b96', '#bdc9c8', '#fff8dc', '#627584'], // glacial flagstone
  ['#a96439', '#e2a557', '#f6cd83', '#ffebaf', '#c5753d'], // fired clay
  ['#835e31', '#bb9149', '#dbbd79', '#f8dc97', '#896637'], // forest earth
]
function street(s, i, j, t, dock) {
  const cl = G.clan(s, t.p),
    age = Civic.phase(t),
    a = paintState.world.C[i],
    b = paintState.world.C[j]
  let seed = (Math.imul(i + 11, 27211) ^ Math.imul(j + 53, 7976951) ^ (s.seed ?? 809)) >>> 0
  const roll = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const home = (p) => paintState.towns.has(p)
  const entry = (p, o) => {
    const z = paintState.world.C[p],
      hill = [1, 7, 2].includes(paintState.world.map[p]) && !paintState.work.has(p),
      shift = home(p) ? 12 : hill ? 18 : 6
    return [z.X + (hill ? (z.fl % 2 ? 6 : -6) : 0), z.Y + (p === j && dock ? 2 : shift)]
  }
  const A = entry(i),
    B = entry(j),
    dx = B[0] - A[0],
    dy = B[1] - A[1],
    len = Math.hypot(dx, dy),
    u = dx / len,
    f = dy / len
  const sign = roll() < 0.5 ? -1 : 1,
    bend = dock ? 0 : sign * (4.7 + roll() * 7),
    bias = (roll() - 0.5) * 6
  const width = dock ? 8 : [4.4, 5.3, 7.4, 8.3, 9.6, 10.6][age] * (0.94 + roll() * 0.1)
  const pt = (q, h = 0) => {
    const curve = dock ? 0 : Math.sin(Math.PI * q) * (bend + bias * Math.cos(Math.PI * q))
    return [A[0] + dx * q - f * (curve + h), A[1] + dy * q + u * (curve + h)]
  }
  const n = 14,
    v = Array.from({ length: n + 1 }, (_, k) => [
      k / n,
      width * (0.45 + 0.1 * roll() + 0.036 * Math.sin(k * 1.8)),
      (roll() - 0.5) * 0.72,
    ])
  const strip = (m, offset = 0, shift = 0) => {
    const p = new Path2D()
    for (const dir of [1, -1])
      for (let k = 0; k <= n; k++) {
        const [q, d, r] = v[dir === 1 ? k : n - k],
          xy = pt(q * (dock ? 0.49 : 1), r + offset + d * dir * m)
        if (!k && dir === 1) p.moveTo(xy[0], xy[1] + shift)
        else p.lineTo(xy[0], xy[1] + shift)
      }
    p.closePath()
    return p
  }
  const base = strip(1),
    earth = strip(1.19, 0, 0.84),
    dust = strip(1.57),
    shine = strip(0.62, -0.13 * width, -0.22)
  const stone = new Path2D(),
    pearl = new Path2D(),
    dark = new Path2D(),
    tufts = new Path2D()
  for (let r = 0; r < (dock ? 6 : 21); r++) {
    const q = 0.09 + roll() * (dock ? 0.34 : 0.82),
      side = roll() < 0.5 ? -1 : 1
    const [x0, y0] = pt(q, side * width * (0.44 + 0.49 * roll())),
      sz = 0.42 + roll() * 1.27
    const path = r % 3 ? dark : pearl
    path.moveTo(x0 + sz, y0)
    path.ellipse(x0, y0, sz, sz * 0.63, 0, 0, tau)
  }
  if (!dock) {
    // Two broken courses set into the wheel wear. No repeating full-width ties.
    for (let row = 0; row < 2; row++) {
      let q = 0.08 + 0.13 * roll()
      while (q < 0.92) {
        let ht = (row - 0.5) * width * 0.48,
          l = (cl === 1 ? 5.6 : 4.3) + roll() * 4
        const q1 = Math.min(q + l / len, 0.95),
          d = width * (0.131 + 0.057 * roll())
        if (roll() < (age >= 4 ? 0.85 : 0.5)) {
          const path = roll() < 0.22 ? pearl : stone
          const corners = [
            [q - 0.006, ht + d * 0.55],
            [q + 0.006, ht - d],
            [q1 - 0.013, ht - d * 0.9],
            [q1, ht - d * 0.19],
            [q1 - 0.011, ht + d],
            [q + 0.012, ht + d * 0.85],
          ]
          for (let k = 0; k < corners.length; k++) {
            const p = pt(...corners[k])
            if (!k) path.moveTo(...p)
            else path.lineTo(...p)
          }
          path.closePath()
        }
        q = q1 + (0.6 + roll() * 1.1) / len
      }
    }
    for (let j = 0; j < 3; j++) {
      const [a, b] = pt(0.2 + 0.58 * roll(), (j === 1 ? -1 : 1) * (width * 0.6 + roll() * 2.2))
      for (let k of [-1, 0, 1]) {
        tufts.moveTo(a + k * 0.85, b)
        tufts.lineTo(a + 2.4 * k, b - 2.4 - roll() * 2)
        tufts.lineTo(a + k + 1, b)
        tufts.closePath()
      }
    }
  }
  return { i, j, t, cl, age, dock, A, B, pt, dust, earth, base, shine, stone, pearl, dark, tufts, width }
}
let streets = []
function pathwork(v) {
  const { cam, width, height } = v,
    free = new Set(v.opts.filter((o) => o.road).map((o) => o.path[0]))
  const pieces = []
  for (const p of streets) {
    if (
      Math.abs(p.A[0] - cam.x) > width / (2 * paintState.scale) + 132 ||
      Math.abs(p.A[1] - cam.y) > height / (2 * paintState.scale) + 155
    )
      continue
    const { i, j, t, dock } = p,
      focus = v.sel === t.at && v.mode === 'town',
      fast =
        !!free.size &&
        !dock &&
        t.p === paintState.viewer &&
        t.lvl > 0 &&
        ((v.sel === i && free.has(j)) || (v.sel === j && free.has(i)))
    pieces.push({ p, focus, fast })
  }
  paintState.context.save()
  const fill = (p, c, a) => {
    paintState.context.globalAlpha = a
    paintState.context.fillStyle = c
    paintState.context.fill(p)
  }
  for (const { p, fast, focus } of pieces) {
    const col = paving[p.cl]
    fill(p.dust, fast ? '#ffed7f' : col[0], fast ? 0.91 : focus ? 0.32 : 0.115)
    fill(p.earth, col[0], fast ? 0.89 : focus ? 0.68 : 0.41)
  }
  for (const { p, focus, fast } of pieces) {
    const { cl, age, dock, pt } = p,
      col = paving[cl],
      solid = fast || focus ? 1 : age >= 2 ? 0.875 : 0.66
    fill(p.base, fast ? '#f4c45d' : col[1], solid)
    fill(p.shine, fast ? '#fff1a3' : col[2], solid * 0.73)
    if (paintState.scale >= 0.69) {
      if (age > 1) fill(p.stone, cl === 1 ? col[3] : col[4], (age > 3 ? 0.49 : 0.32) * solid)
      fill(p.pearl, col[3], solid * 0.69)
      fill(p.dark, col[0], 0.46)
      if (!dock) fill(p.tufts, cl === 1 ? '#718e82' : '#77862a', 0.67)
    }
    paintState.context.globalAlpha = 1
    if (fast) {
      const dir = iFrom(v, p),
        q = dir > 0 ? 0.54 : 0.46
      for (let j = 0; j < 2; j++) {
        const a = q + dir * (j * 0.053 - 0.026)
        const pts = [pt(a - dir * 0.031, -3.1), pt(a + dir * 0.005, 0), pt(a - dir * 0.031, 3.1)]
        line(pts, '#fff5bd', 3.6)
        line(pts, '#664728', 1.77)
      }
    }
    if (!dock) continue
    // Port timber starts where the path meets the water.
    line([pt(0.362), pt(0.963)], '#5b442a', 11.4)
    line([pt(0.36), pt(0.957)], '#96542a', 9.4)
    for (let k = 0; k < 10; k++) {
      let q = 0.36 + k * 0.059
      line([pt(q, -4.55), pt(q, 4.55)], k % 3 ? '#ebad61' : '#ffcb7b', 4.29)
      if (k % 3 === 0)
        for (const sign of [-1, 1]) {
          let [a, b] = pt(q, sign * 5.55)
          line(
            [
              [a, b + 2],
              [a, b - 3],
            ],
            '#784624',
            3.2
          )
          oval(a, b - 3.4, 1.78, 1.2, '#fff2ce')
        }
    }
  }
  paintState.context.restore()
}

export { linkSites, pathwork }
