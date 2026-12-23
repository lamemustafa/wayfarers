import { G, cream, glyph, gold, icons, ink, line, oval, rect, tau, wine, word } from './brush.mjs'
import { paintState } from './state.mjs'
import { art, color } from './sprites.mjs'
import { clash, impact } from './combat.mjs'
import { beacon, buildingLight, neighbours } from './settlements.mjs'
import { labels } from './labels.mjs'
import { clear, init } from './surface.mjs'
import { trace } from './trails.mjs'

// Character movements and household weather belong to the visible miniatures,
// never to controls. Everything freezes for the still camera.

function districtLife(v, T) {
  if (v.still || v.aim || paintState.scale < 0.64) return
  for (const { i, a, b, z, cl, l, trained, full } of paintState.seasons) {
    const r = T + i * 0.47,
      phase = (r * 0.32) % 1
    paintState.context.save()
    paintState.context.translate(a, b)
    paintState.context.scale(z, z)
    // The terrain mark is small enough to leave the roof, wall and target free.
    if (cl === 0) {
      const x0 = 24,
        y0 = -[54, 60, 65, 69][l],
        edge = 16 + 4 * Math.sin(r * 2.42)
      line(
        [
          [x0, y0],
          [x0, y0 - 6],
        ],
        '#7d442a',
        1.6
      )
      paintState.context.fillStyle = trained ? '#ffe48a' : '#f9faf0'
      paintState.context.beginPath()
      paintState.context.moveTo(x0, y0 - 6)
      paintState.context.quadraticCurveTo(
        x0 + 6,
        y0 - 10 + 2 * Math.sin(r * 2.42),
        x0 + edge,
        y0 - 3 + Math.cos(r * 2.42) * 3
      )
      paintState.context.lineTo(x0, y0)
      paintState.context.fill()
    } else if (cl === 1) {
      const z0 = [-46, -52, -61, -65][l]
      for (let j = 0; j < 4; j++) {
        let m = (phase + j * 0.25) % 1
        paintState.context.globalAlpha = 0.73 * (1 - m)
        oval(25 + m * 14 + Math.sin(4 * m - r) * 3, z0 - 26 * m, 2.1 + m * 4, 2.2 + m * 3, '#fffbef')
      }
    } else if (cl === 2 && l) {
      paintState.context.save()
      paintState.context.translate(25, -56)
      paintState.context.rotate(r * 0.88)
      for (let k = 0; k < 5; k++) {
        paintState.context.rotate(tau / 5)
        paintState.context.fillStyle = '#138471'
        paintState.context.beginPath()
        paintState.context.moveTo(0, 1)
        paintState.context.lineTo(10, -2)
        paintState.context.lineTo(9, 3)
        paintState.context.fill()
        line(
          [
            [1, 0],
            [9, 2],
          ],
          '#ffd862',
          0.93
        )
      }
      oval(0, 0, 2.5, 2.5, '#ffda71')
      paintState.context.restore()
    } else if (cl === 3) {
      for (let j = 0; j < 2 + l; j++) {
        const ang = r * 0.81 + j * 2.4,
          r0 = 29 + 3 * Math.cos(ang)
        const px = r0 * Math.cos(ang),
          py = -18 + 7 * Math.sin(ang * 2) - 7 * j
        paintState.context.globalAlpha = 0.7 + 0.26 * Math.sin(j + r * 3)
        oval(px, py, 3.8, 3.8, '#fcef6452')
        oval(px, py, 1.46, 1.52, '#ffffa3')
      }
    }
    if ((trained || full) && paintState.scale > 0.7) {
      const n = full ? 5 : 3
      for (let j = 0; j < n; j++) {
        const m = (phase + j / n) % 1
        paintState.context.globalAlpha = 0.84 * Math.sin(Math.PI * m)
        const y = cl === 0 ? -24 - 8 * Math.sin(m * 3.14) : cl === 3 ? -13 - 36 * m : -49 + m * 43
        trace(cl, -39 + 78 * m, y + 7 * Math.sin(r + j), m * 3.51 + j, 0.86)
      }
    }
    paintState.context.restore()
  }
}

function weather(v, time) {
  if (!paintState.world) return
  const ctx = v.sky,
    s = v.s
  clear(ctx)
  init(v, ctx)
  const now = v.still ? 150 : time,
    T = now / 1000
  if (paintState.scale >= 0.48) {
    for (const c of paintState.sea) {
      const k = paintState.world.map[c.i],
        f = c.fl,
        ox = Math.sin(T * 1.21 + f)
      for (let j = 0; j < 2; j++) {
        let a = c.X + ox * 6 + (j ? 17 : -16),
          b = c.Y + Math.cos(T + f + j) * 2 + (j ? -12 : 17)
        line(
          [
            [a - 5, b],
            [a, b - 1],
            [a + 8, b + 0.25],
          ],
          '#ddfff2a1',
          1.05
        )
      }
      if (
        k === 5 &&
        !paintState.harbors.has(c.i) &&
        !paintState.troops.has(c.i) &&
        !paintState.work.has(c.i)
      ) {
        const a = c.X + Math.sin(T * 0.66 + f) * 7,
          b = c.Y + Math.cos(T * 0.92 + f) * 3
        paintState.context.save()
        paintState.context.translate(a, b - (paintState.reach.has(c.i) ? 9 : 0))
        paintState.context.rotate(0.12 * Math.sin(T + f))
        art('shore12', 0, 0, 0.87)
        paintState.context.restore()
      }
    }
    for (const b of paintState.beaconLights) beacon(v, b, T)
    neighbours(v, T)
    if (paintState.scale > 0.79 && !v.still)
      for (const [a, b, f, g] of paintState.flowers) {
        for (let j = 0; j < 4; j++) {
          const k = (T * 0.212 + j * 0.23 + f * 0.2) % 1
          paintState.context.globalAlpha = 0.89 * Math.sin(k * Math.PI)
          paintState.context.save()
          paintState.context.translate(a - 33 + 13 * k + 6 * Math.sin(k * 7 + j), b - 18 + 44 * k)
          paintState.context.rotate(k * 6 + j)
          oval(0, 0, 2.6, 1.23, [1, 4, 12].includes(g) ? '#ffe3ed' : '#ffe296')
          paintState.context.restore()
        }
        paintState.context.globalAlpha = 1
      }
    for (const [a, b, f] of paintState.springs) {
      const phase = (T * 0.48 + f) % 1
      paintState.context.globalAlpha = 0.85 * (1 - phase)
      line(
        [
          [a - 20, b + 20 + phase * 5],
          [a - 10, b + 24 + phase * 5],
          [a + 17, b + 23 + phase * 5],
          [a + 25, b + 18 + phase * 5],
        ],
        '#ddfff3',
        1.5
      )
      paintState.context.globalAlpha = 1
    }
    for (const [a, b, p, f] of paintState.flags) {
      for (let j = 0; j < 3; j++) {
        const k = (T * 0.36 + j * 0.31 + f) % 1
        paintState.context.globalAlpha = 0.45 * (1 - k)
        oval(a + 9 + Math.sin(k * 3) * 8, b - 10 - k * 37, 2 + 5 * k, 3 + 5 * k, '#fffde6')
      }
      paintState.context.globalAlpha = 1
    }
    for (const b of s.lights || []) {
      if (
        b.p < 0 ||
        !G.lit(s, b, b.p) ||
        (!paintState.watch && s.winner === null && !paintState.seen.has(b.at))
      )
        continue
      const c = paintState.world.C[b.at],
        ox = c.X - (paintState.troops.has(c.i) ? 18 : 0)
      for (let k = 0; k < 4; k++) {
        const h = (T * 0.42 + k / 4) % 1
        paintState.context.globalAlpha = (1 - h) * 0.88
        oval(
          ox + 16 * Math.sin(k * 18 + T + h * 4),
          c.Y - 27 - 55 * h,
          2.2,
          2.8,
          b.kind === 1 ? '#fff9ac' : '#a8ffff'
        )
      }
      paintState.context.globalAlpha = 1
    }
    for (const [a, b] of paintState.stones) {
      let q = 0.5 + 0.5 * Math.sin(T * 2.4 + a)
      paintState.context.globalAlpha = 0.55 + 0.45 * q
      glyph('star', a, b - 7, 15 + q * 10, '#fffdbb', '#ffdf64')
      paintState.context.globalAlpha = 1
    }
    for (const [u, at] of paintState.ships) {
      const off = Math.sin(T * 2 + u.id) * 1.6
      oval(at.x, at.y + off - 1.5, 36 * at.k, 10.4 * at.k, '#0640516e')
      for (let k = 0; k < 3; k++) {
        const d = (T * 0.47 + u.id + k * 0.3333) % 1
        paintState.context.globalAlpha = 0.66 * (1 - d)
        line(
          [
            [at.x - 28 - 12 * d, at.y - 1 + 5 * d],
            [at.x - 14 - 12 * d, at.y + 6 + 7 * d],
            [at.x + 18, at.y - 4 + 7 * d],
          ],
          '#dcfff8',
          2.3 - d
        )
      }
      paintState.context.globalAlpha = 1
      paintState.context.save()
      paintState.context.translate(at.x, at.y + off)
      paintState.context.rotate(0.029 * Math.sin(T * 2.1 + u.id))
      art(at.key, 0, 0, at.k)
      paintState.context.restore()
      line(
        [
          [at.x - 37, at.y - 6],
          [at.x - 22, at.y + 1],
          [at.x + 4, at.y - 3],
        ],
        '#defcf9ae',
        2
      )
      if (!v.study) labels(v, paintState.world.C[u.at])
    }
    if (!v.still) {
      const a = v.cam.x + (((T * 15) % 750) - 375),
        b = v.cam.y - 194 + 24 * Math.sin(T * 0.34)
      for (let j = 0; j < 3; j++) {
        const m = a - 18 * j,
          d = b + (j % 2) * 16 + (j === 2 ? -4 : 0),
          wing = 3 + 2.4 * Math.sin(T * 5 + j)
        line(
          [
            [m - 6, d - wing],
            [m, d],
            [m + 6, d - wing],
          ],
          '#48606573',
          3.2
        )
        line(
          [
            [m - 6, d - wing - 1],
            [m, d - 1],
            [m + 6, d - wing - 1],
          ],
          '#ffffeb',
          1.8
        )
      }
    }
  }
  // The crew's tether is visible only where the observer is visible.
  // The actual survey footprint belongs to that side until its next turn.
  for (const u of paintState.troops.values())
    if (u.sky) {
      const { aim, range } = u.sky,
        c = paintState.world.C[u.at],
        own = u.p === paintState.viewer || paintState.watch
      if (own) {
        const nodes = paintState.world.disk(aim, range),
          covered = new Set(nodes)
        paintState.context.save()
        paintState.context.beginPath()
        for (const j of nodes) {
          const d = paintState.world.C[j],
            e = d.y % 2
          if (
            Math.abs(d.X - v.cam.x) * paintState.scale > v.width * 0.6 + 100 ||
            Math.abs(d.Y - v.cam.y) * paintState.scale > v.height * 0.6 + 100
          )
            continue
          for (let k = 0; k < 6; k++) {
            const dx = [e, 1, e, e - 1, -1, e - 1][k],
              dy = [1, 0, -1, -1, 0, 1][k]
            if (
              d.x + dx >= 0 &&
              d.x + dx < paintState.world.w &&
              covered.has(j + dy * paintState.world.w + dx)
            )
              continue
            const pt = (r) => [d.X + Math.sin(r) * 57.74, d.Y + Math.cos(r) * 50.67]
            paintState.context.moveTo(...pt((k * Math.PI) / 3))
            paintState.context.lineTo(...pt(((k + 1) * Math.PI) / 3))
          }
        }
        paintState.context.lineWidth = 5.2 / paintState.scale
        paintState.context.strokeStyle = '#15434599'
        paintState.context.stroke()
        paintState.context.lineWidth = 2.6 / paintState.scale
        paintState.context.strokeStyle = gold
        paintState.context.stroke()
        paintState.context.restore()
      }
      const t = own ? paintState.world.C[aim] : c
      const kx = t.X + 23 + 6 * Math.cos(T * 1.5),
        ky = t.Y - 56 + 6 * Math.sin(T * 1.25)
      paintState.context.save()
      paintState.context.beginPath()
      paintState.context.moveTo(c.X + 8, c.Y - 12)
      paintState.context.quadraticCurveTo((c.X + kx) * 0.5, (c.Y + ky) * 0.5 + 32, kx, ky)
      paintState.context.lineWidth = 2.8 / paintState.scale
      paintState.context.strokeStyle = '#26413b6e'
      paintState.context.stroke()
      paintState.context.lineWidth = 1.15 / paintState.scale
      paintState.context.strokeStyle = '#fff5cbdb'
      paintState.context.stroke()
      paintState.context.translate(kx, ky)
      paintState.context.rotate(0.28 + 0.08 * Math.sin(T * 1.9))
      const z = Math.min(2.4, Math.max(0.82, 1 / paintState.scale))
      paintState.context.scale(z, z)
      paintState.context.lineJoin = 'round'
      line(
        [
          [0, 14],
          [3, 20],
          [8, 24],
          [7, 29],
          [1, 34],
        ],
        '#8c3c1a',
        2.8
      )
      line(
        [
          [0, 14],
          [3, 20],
          [8, 24],
          [7, 29],
          [1, 34],
        ],
        '#ffd24c',
        1.5
      )
      paintState.context.beginPath()
      paintState.context.moveTo(0, -16)
      paintState.context.lineTo(12, -4)
      paintState.context.lineTo(0, 16)
      paintState.context.lineTo(-12, -4)
      paintState.context.closePath()
      paintState.context.lineWidth = 5
      paintState.context.strokeStyle = '#123840'
      paintState.context.stroke()
      paintState.context.fillStyle = '#df4c1e'
      paintState.context.fill()
      paintState.context.lineWidth = 2
      paintState.context.strokeStyle = cream
      paintState.context.stroke()
      paintState.context.beginPath()
      paintState.context.moveTo(0, -15)
      paintState.context.lineTo(-11, -4)
      paintState.context.lineTo(0, 15)
      paintState.context.fillStyle = gold
      paintState.context.fill()
      line(
        [
          [-11, -4],
          [11, -4],
        ],
        cream,
        1.25
      )
      paintState.context.restore()
    }

  if (v.arrival && !v.still) {
    const t = Math.max(0, (time - v.arrival) / 1650)
    if (t >= 1) v.arrival = null
    else {
      paintState.context.save()
      if (s.style === 'dominion')
        for (const [i, p, j, dmg] of s.volleys) {
          if (
            !paintState.watch &&
            s.winner === null &&
            p !== paintState.viewer &&
            !(j === paintState.world.homes[paintState.viewer] && paintState.seen.has(i))
          )
            continue
          const a = paintState.world.C[i],
            b = paintState.world.C[j],
            v1 = Math.min(1, t * 1.8),
            r = Math.max(0, (t - 0.55) / 0.45)
          const px = a.X + (b.X - a.X) * v1,
            py = a.Y + (b.Y - a.Y) * v1 - Math.sin(v1 * Math.PI) * 125
          paintState.context.globalAlpha = 0.95 * (1 - r)
          paintState.context.beginPath()
          paintState.context.moveTo(a.X, a.Y)
          paintState.context.quadraticCurveTo((a.X + px) / 2, (a.Y + py) / 2 - 184 * v1 * v1, px, py)
          paintState.context.lineCap = 'round'
          paintState.context.strokeStyle = color(s, p)
          paintState.context.lineWidth = 8 / paintState.scale
          paintState.context.stroke()
          paintState.context.strokeStyle = '#fff7b2'
          paintState.context.lineWidth = 3.6 / paintState.scale
          paintState.context.stroke()
          oval(px, py, 6 / paintState.scale, 6 / paintState.scale, gold, cream, 2 / paintState.scale)
          if (r > 0)
            oval(
              b.X,
              b.Y,
              (70 * r) / paintState.scale,
              (45 * r) / paintState.scale,
              null,
              gold,
              5 / paintState.scale
            )
        }
      if (paintState.scale > 0.6 && !paintState.watch)
        for (const [i, o] of paintState.production) {
          if (o.blocked || !o.n || o.source === 'Port') continue
          const a = paintState.world.C[i],
            b = paintState.world.C[o.town],
            u = Math.min(1, t * 1.15)
          paintState.context.globalAlpha = Math.min(1, Math.sin(Math.PI * u) * 2)
          paintState.context.save()
          paintState.context.translate(
            a.X + (b.X - a.X) * u,
            a.Y + (b.Y - a.Y) * u - 54 * Math.sin(Math.PI * u) - 22
          )
          paintState.context.scale(1 / paintState.scale, 1 / paintState.scale)
          oval(0, 0, 12, 12, ink, cream, 1)
          glyph(icons[o.stock], 0, 0, 17, gold)
          paintState.context.restore()
        }
      paintState.context.restore()
    }
  }
  if (v.motion) {
    // rAF reports the frame's start, sometimes earlier than a pointer event in that frame.
    const m = v.motion,
      q = Math.max(0, Math.min(1, (time - m.time) / m.duration)),
      u = m.path,
      step = Math.min(u.length - 2, Math.floor(q * (u.length - 1))),
      part = q * (u.length - 1) - step
    const a = u[step],
      b = u[step + 1],
      x1 = a.x + (b.x - a.x) * part,
      y1 = a.y + (b.y - a.y) * part - 11 * Math.sin(part * Math.PI)
    if (m.fight) clash(m, q)
    else if (m.clan != null && !m.wet) {
      // Different gaits preserve the exact move time, hit test and end point.
      const cl = m.clan,
        arc = Math.sin(part * Math.PI),
        stride = Math.sin(part * tau)
      const rise = [3, 8, 5, 15][cl] * arc + (cl === 2 ? 4 * Math.abs(stride) : 0)
      paintState.context.save()
      paintState.context.translate(x1, y1 + 11 * arc - rise)
      paintState.context.rotate([-0.071, 0.064, 0.044, -0.099][cl] * stride)
      art(m.key, 0, 0, m.k)
      paintState.context.restore()
      if (v.cam.z > 0.57 && m.mount) {
        paintState.context.save()
        paintState.context.globalAlpha = 0.76 * arc
        for (let n = 0; n < 3; n++)
          trace(
            cl,
            x1 - (b.x - a.x) * (0.12 + 0.091 * n),
            y1 - (b.y - a.y) * (0.12 + 0.091 * n) + 4 * stride + n * 3,
            n + q * 4,
            1.13
          )
        paintState.context.restore()
      }
    } else art(m.key, x1, y1, m.k)
  }
  districtLife(v, T)
  buildingLight(v, time)
  if (v.fx) {
    const { i, label, start, water, hit } = v.fx,
      k = Math.max(0, Math.min(1, (time - start) / 1020)),
      c = paintState.world.C[i]
    if (k >= 1) {
      v.fx = null
      return
    }
    if (v.fx.impact) impact(v, k, c)
    if (v.fx.power && !v.still) {
      paintState.context.save()
      paintState.context.globalAlpha = 1 - k
      const r = Math.sin((k * Math.PI) / 2)
      for (const j of v.fx.targets || []) {
        const b = paintState.world.C[j]
        line(
          [
            [c.X, c.Y],
            [b.X, b.Y],
          ],
          '#ff982e',
          6 * (1 - k) + 1
        )
        oval(b.X, b.Y, 41 * r, 26 * r, null, '#ffeb83', 4)
      }
      if (!hit)
        for (let j = 0; j < 12; j++) {
          const a = (Math.PI * j) / 6 + k * 1.8
          line(
            [
              [c.X + Math.cos(a) * 22 * r, c.Y + Math.sin(a) * 18 * r],
              [c.X + Math.cos(a) * 74 * r, c.Y + Math.sin(a) * 60 * r],
            ],
            j % 2 ? gold : cream,
            3.5
          )
        }
      if (!hit) oval(c.X, c.Y, 64 * r, 48 * r, null, gold, 4)
      paintState.context.restore()
    }
    if (!v.still && !v.fx.impact) {
      for (let j = 0; j < (water ? 3 : 1); j++) {
        let t = Math.max(0, k * 1.9 - j * 0.17)
        if (t > 0 && t < 1) {
          paintState.context.globalAlpha = 1 - t
          oval(c.X, c.Y + 11, 54 * t, 25 * t, null, water ? '#e2ffff' : hit ? '#ff9161' : gold, 3)
        }
      }
      for (let j = 0; j < 13; j++) {
        let a = j * 2.4,
          y = Math.sin(a) * 19 * k - 43 * Math.sin(Math.PI * Math.min(1, k * 1.56))
        paintState.context.globalAlpha = Math.max(0, 1 - 1.64 * k)
        oval(
          c.X + Math.cos(a) * 64 * k,
          c.Y + y,
          2.5,
          water ? 4 : 2.6,
          water ? '#efffff' : j % 2 ? cream : gold
        )
      }
    }
    // Clamp the whole feedback ribbon in screen space, including at deep zoom.
    const size = Math.min(1.06, Math.max(0.88, paintState.scale)),
      screenX = (c.X - v.cam.x) * paintState.scale + v.width / 2,
      screenY = (c.Y - v.cam.y) * paintState.scale + v.height / 2 - (v.still ? 54 : 43 + 30 * k)
    paintState.context.globalAlpha = Math.min(1, (1 - k) * 4)
    paintState.context.save()
    paintState.context.setTransform(v.dpr, 0, 0, v.dpr, 0, 0)
    paintState.context.font = '750 14px "Avenir Next", system-ui, sans-serif'
    const natural = paintState.context.measureText(label).width + 24,
      fit = Math.min(size, (v.width - 18) / natural),
      pad = (natural * fit) / 2 + 8
    paintState.context.translate(
      Math.max(pad, Math.min(v.width - pad, screenX)),
      Math.max(23, Math.min(v.height - 31, screenY))
    )
    paintState.context.scale(fit, fit)
    rect(-natural / 2, -14, natural, 28, 10, hit ? wine : ink, cream, 1.5)
    word(label, 0, 0, 14, cream)
    paintState.context.restore()
    paintState.context.globalAlpha = 1
  }
}

export { weather }
