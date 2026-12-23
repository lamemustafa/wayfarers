import { cream, glyph, gold, line, oval, rect, tau, word } from './brush.mjs'
import { paintState } from './state.mjs'
import { art } from './sprites.mjs'

function iFrom(v, p) {
  return v.sel === p.i ? 1 : -1
}
// An attack has a wind-up, contact, then release. Hide the resting model
// only during this motion. The rules resolve once, after the wind-up.
function clash(m, q) {
  const { role: k, source: a, target: b } = m.fight
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1,
    ux = dx / len,
    uy = dy / len
  const dir = dx >= 0 ? 1 : -1,
    angle = Math.atan2(dy, dx)
  const clip = (t) => Math.max(0, Math.min(1, t)),
    ease = (t) => {
      t = clip(t)
      return t * t * (3 - 2 * t)
    }
  const shoot = [2, 3, 6, 9].includes(k),
    boat = k === 3 || k === 9
  const wind = ease(q / 0.22),
    thrust = ease((q - 0.22) / 0.43),
    ret = ease((q - 0.68) / 0.32)
  const progress = clip((q - 0.19) / 0.71)
  const wait = wind * (1 - thrust)
  const move = shoot
    ? -Math.sin(progress * Math.PI) * (boat ? 10 : k === 6 ? 6 : 2)
    : (-7 * wait + thrust * Math.min(len * 0.53, [44, 33, 0, 0, 27, 28, 0, 55, 24][k])) * (1 - ret)
  const hop = shoot ? 0 : Math.sin(Math.PI * q) * (k === 7 ? 11 : k === 0 ? 7 : 3.7)
  const ax = a.x + move * ux,
    ground = a.y + move * uy,
    ay = ground - hop
  const tone = k === 2 && m.fight.fire ? '#ff933c' : '#fff5be'
  paintState.context.save()
  paintState.context.lineJoin = paintState.context.lineCap = 'round'
  if (!boat) oval(ax, ground, 17 * m.k, 6 * m.k, '#40270f42')
  else oval(ax, ground + 1, 32, 12, null, '#b3fcffad', 2.4)
  if ((k === 0 || k === 7) && q > 0.14) {
    for (let h = 0; h < 5; h++) {
      const t = clip(q - 0.12 - h * 0.065)
      oval(
        a.x + move * ux * 0.5 - ux * t * (18 + h * 4),
        ground - uy * t * 15 - 8 * Math.sin(Math.PI * t),
        t * 8,
        4 * t,
        '#f5d49786'
      )
    }
  }
  paintState.context.save()
  paintState.context.translate(ax, ay)
  paintState.context.rotate(
    dir *
      (shoot
        ? (k === 6 ? 0.15 : 0.062) * Math.sin(q * Math.PI * 2)
        : -0.145 * wait + 0.184 * thrust * (1 - ret))
  )
  art(m.key, 0, 0, m.k)
  paintState.context.restore()
  if (shoot && progress > 0) {
    const height =
      k === 6 ? Math.min(94, len * 0.38) : k === 2 ? Math.min(51, len * 0.17) : Math.min(22, len * 0.095)
    const sy = a.y - (k === 6 ? 47 : k === 2 ? 33 : 23)
    const at = (t) => [a.x + dx * t, sy + (b.y - sy) * t - 4 * height * t * (1 - t)]
    const p = at(progress)
    if (boat || k === 6) {
      if (progress < 0.66) {
        for (let j = 0; j < 5; j++) {
          const n = Math.min(1, progress * 1.55)
          paintState.context.globalAlpha = (1 - n) * 0.8
          oval(
            a.x + ux * (23 + 15 * n) + 9 * n * Math.cos(j * 2.4),
            sy + uy * (23 + 15 * n) + 10 * n * Math.sin(j * 2.4) - 12 * n,
            3 + 6 * n,
            3 + 6 * n,
            j % 2 ? '#ffedbd' : '#ebdbc4'
          )
        }
        paintState.context.globalAlpha = 1
      }
      const r = k === 6 ? 8 : k === 9 ? 6.3 : 4.7
      for (let n = 1; n < 7; n++) {
        const [h, l] = at(Math.max(0, progress - 0.02 * n))
        paintState.context.globalAlpha = (7 - n) / 9
        oval(h, l, r * (1 - n * 0.125), r * (1 - n * 0.125), boat ? '#ffbc48' : '#ead5a7')
      }
      paintState.context.globalAlpha = 1
      oval(p[0], p[1], r, r, k === 6 ? '#836559' : '#33433e', '#fff3c7', 1.15)
      oval(p[0] - r * 0.26, p[1] - r * 0.44, r * 0.48, r * 0.23, '#ffffff8b')
    } else {
      paintState.context.save()
      paintState.context.translate(...p)
      paintState.context.rotate(Math.atan2(b.y - sy - 4 * height * (1 - 2 * progress), dx))
      if (m.fight.fire)
        line(
          [
            [-34, 0],
            [-1, 0],
          ],
          '#fa832b99',
          8
        )
      line(
        [
          [-27, 0],
          [-1, 0],
        ],
        '#58402d',
        4.7
      )
      line(
        [
          [-27, 0],
          [-1, 0],
        ],
        tone,
        2.4
      )
      for (const d of [-1, 1]) {
        line(
          [
            [-24, 0],
            [-30, 4 * d],
          ],
          '#df5128',
          3
        )
        line(
          [
            [-8, d * 3],
            [0, 0],
          ],
          cream,
          2.6
        )
      }
      paintState.context.restore()
    }
  } else if (!shoot && q > 0.2) {
    const t = thrust * (1 - ret)
    paintState.context.save()
    paintState.context.globalAlpha = clip(t * 2.2)
    paintState.context.translate(ax, ay - 19)
    paintState.context.rotate(Math.atan2(b.y - ay + 19, b.x - ax))
    const length = Math.max(21, Math.hypot(b.x - ax, b.y - ay + 19)) * t
    if (k === 5 || k === 0) {
      line(
        [
          [-9, 0],
          [length - 5, 0],
        ],
        '#513722',
        5
      )
      line(
        [
          [-9, 0],
          [length - 5, 0],
        ],
        '#f2b245',
        2.5
      )
      paintState.context.beginPath()
      paintState.context.moveTo(length - 17, -4.4)
      paintState.context.lineTo(length + 2, 0)
      paintState.context.lineTo(length - 17, 4.4)
      paintState.context.lineTo(length - 14, 0)
      paintState.context.closePath()
      paintState.context.strokeStyle = '#496161'
      paintState.context.lineWidth = 1.7
      paintState.context.stroke()
      paintState.context.fillStyle = '#ecffff'
      paintState.context.fill()
    } else if (k === 4 || k === 8) {
      paintState.context.rotate((1 - thrust) * -1.3)
      line(
        [
          [0, 0],
          [length, 0],
        ],
        '#644328',
        4.5
      )
      line(
        [
          [0, -1],
          [length, -1],
        ],
        '#f9d585',
        1.9
      )
      if (k === 4) rect(length - 4, -8, 9, 16, 2, '#7e9b97', '#fcf4cf', 1.6)
      else {
        oval(length, 0, 6, 6, gold, cream)
        line(
          [
            [length - 6, 0],
            [length - 10, 16],
          ],
          '#e84225',
          6
        )
      }
    } else {
      for (let h = 0; h < (k === 7 ? 2 : 1); h++) {
        const f = h ? -1 : 1,
          rot = f * (thrust * 1.62 - 1.1),
          r = Math.max(12, length - 3)
        paintState.context.beginPath()
        paintState.context.arc(0, 0, r, rot - 0.93, rot + 0.29)
        paintState.context.lineWidth = k === 7 ? 5 : 8
        paintState.context.strokeStyle = '#eaa237a8'
        paintState.context.stroke()
        paintState.context.beginPath()
        paintState.context.arc(0, 0, r, rot - 0.71, rot + 0.29)
        paintState.context.lineWidth = 2.9
        paintState.context.strokeStyle = cream
        paintState.context.stroke()
        paintState.context.save()
        paintState.context.rotate(rot)
        line(
          [
            [r * 0.25, 0],
            [r, 0],
          ],
          '#fffbe1',
          4
        )
        paintState.context.restore()
      }
    }
    paintState.context.restore()
  }
  const h = clip((q - (shoot ? 0.86 : 0.62)) / (shoot ? 0.14 : 0.38))
  if (h > 0) {
    paintState.context.globalAlpha = 1 - h * 0.65
    for (let j = 0; j < 7; j++) {
      const f = angle + (j * tau) / 7,
        r = 11 + h * (j % 2 ? 22 : 13)
      line(
        [
          [b.x + Math.cos(f) * 4, b.y + Math.sin(f) * 4],
          [b.x + Math.cos(f) * r, b.y + Math.sin(f) * r],
        ],
        j % 2 ? '#ffbb45' : cream,
        3.1 * (1 - h) + 1
      )
    }
    oval(b.x, b.y, 9 * (1 - h) + 1, 8 * (1 - h) + 1, cream)
  }
  paintState.context.restore()
}
function impact(v, k, c) {
  const { wall, water, back, from, guarded, kill } = v.fx.impact
  const t = Math.min(1, k * 2.1)
  paintState.context.save()
  if (t < 1 && !v.still) {
    paintState.context.globalAlpha = 1 - t
    if (water)
      for (let h = 0; h < 3; h++)
        oval(c.X, c.Y + 8, 16 + 38 * t - h * 5, 6 + 17 * t - h * 2, null, '#cefffc', 2.7)
    if (guarded) {
      paintState.context.save()
      paintState.context.translate(c.X, c.Y - 28)
      paintState.context.scale(1 + t * 0.6, 1 + t * 0.6)
      glyph('guard', 0, 0, 30, cream, '#0f686a', 2.1)
      paintState.context.restore()
    }
    for (let h = 0; h < (kill ? 17 : 10); h++) {
      const a = h * 2.394,
        m = (25 + (h % 7) * 4.8) * t
      const y = c.Y - 15 + Math.sin(a) * m * 0.55 - (water ? 42 : 25) * 4 * t * (1 - t),
        z = c.X + Math.cos(a) * m
      if (water) oval(z, y, 2.1, 4.8, h % 2 ? '#f1fff7' : '#99f1ff')
      else if (wall) {
        paintState.context.save()
        paintState.context.translate(z, y)
        paintState.context.rotate(t * 6 + a)
        rect(-3, -2, 6.8, 5.6, 1, h % 2 ? '#cb925c' : '#ffdf9b', '#965130', 0.74)
        paintState.context.restore()
      } else
        line(
          [
            [z, y],
            [z + Math.cos(a) * 9 * (1 - t), y + Math.sin(a) * 9 * (1 - t)],
          ],
          h % 2 ? '#ff8b42' : '#fff5c1',
          2.8
        )
    }
  }
  if (back && from != null && k < 0.81 && paintState.scale > 0.56) {
    const start = paintState.world.C[from]
    paintState.context.globalAlpha = Math.min(1, (0.81 - k) * 4)
    paintState.context.translate(start.X, start.Y + 24)
    paintState.context.scale(1 / paintState.scale, 1 / paintState.scale)
    rect(-19, -10, 38, 20, 8, '#8f261e', cream, 1.3)
    word('−' + back, 0, 0.2, 13, cream)
  }
  paintState.context.restore()
}

export { clash, iFrom, impact }
