import { Optics } from './optics.mjs'

import Sea from '../../server/app/world.cjs'

/* Research islands and routes share the real button positions. */
const AtlasSea = (() => {
  function chart(c, width, height, points) {
    const d = Math.max(width, height),
      r = d / 2
    const x = c.getContext('2d'),
      rand = Sea.rng(14915),
      turn = Math.PI * 2
    const scale = Math.min(2, window.devicePixelRatio || 1)
    const cols = Math.round(width * scale),
      rows = Math.round(height * scale)
    if (c.width !== cols) c.width = cols
    if (c.height !== rows) c.height = rows
    x.setTransform(cols / width, 0, 0, rows / height, 0, 0)
    const sea = x.createRadialGradient(width / 2, height / 2, 12, width / 2, height / 2, r * 1.16)
    sea.addColorStop(0, '#107d8b')
    sea.addColorStop(0.58, '#12647b')
    sea.addColorStop(1, '#0f485f')
    x.fillStyle = sea
    x.fillRect(0, 0, width, height)
    const wash = (a, b, z, color) => {
      const f = x.createRadialGradient(a, b, 2, a, b, z)
      f.addColorStop(0, color)
      f.addColorStop(1, 'transparent')
      x.fillStyle = f
      x.fillRect(a - z, b - z, z * 2, z * 2)
    }
    for (let i = 0; i < 25; i++)
      wash(rand() * width, rand() * height, 90 + rand() * 190, i % 3 ? '#138d913b' : '#1336503a')
    x.lineCap = 'round'
    for (let i = 0; i < (width * height) / 420; i++) {
      const a = rand() * width,
        b = rand() * height,
        z = rand() * 9 + 1
      x.beginPath()
      x.moveTo(a, b)
      x.quadraticCurveTo(a + z * 0.65, b + 2, a + z * 1.4, b - 0.25)
      x.strokeStyle = i % 9 === 0 ? '#dcfce859' : '#adf2db29'
      x.lineWidth = rand() * 1.15 + 0.6
      x.stroke()
    }
    for (let m = 0; m < 16; m++) {
      const a = (m * turn) / 16
      x.strokeStyle = m % 2 ? '#c2f2e928' : '#cbfae544'
      x.lineWidth = 1
      x.beginPath()
      x.moveTo(width / 2, height / 2)
      x.lineTo(width / 2 + Math.cos(a) * d, height / 2 + Math.sin(a) * d)
      x.stroke()
    }
    for (const z of [80, 175, 295, 433]) {
      x.setLineDash([2, 6])
      x.beginPath()
      x.arc(width / 2, height / 2, z, 0, turn)
      x.lineWidth = 1.2
      x.strokeStyle = '#c3fddd60'
      x.stroke()
      x.setLineDash([])
    }
    function island(a, b, i, sz) {
      const angle = rand() * turn
      x.save()
      x.translate(a, b)
      x.scale(sz, sz)
      const outline = (delta, offset, color, stroke, width = 1) => {
        x.beginPath()
        for (let m = 0; m <= 80; m++) {
          const f = (m * turn) / 80,
            q =
              1 +
              0.068 * Math.sin(3 * f + angle) +
              0.045 * Math.cos(8 * f + 2 * angle) +
              0.03 * Math.cos(13 * f + angle)
          const px = (47 + delta) * q * Math.cos(f),
            py = (30 + delta * 0.73) * q * Math.sin(f) + offset
          if (m) x.lineTo(px, py)
          else x.moveTo(px, py)
        }
        x.closePath()
        if (color) {
          x.fillStyle = color
          x.fill()
        }
        if (stroke) {
          x.lineWidth = width
          x.strokeStyle = stroke
          x.stroke()
        }
      }
      outline(27, 1, '#0db7bd3f')
      outline(17, 4, '#2fc5bd55')
      outline(10, 5, '#5dd6bc7d', '#93e6d238', 2)
      outline(4, 4, '#238a86', '#c0f8ddc9', 1.8)
      outline(1, 3, '#b5824b')
      outline(0, 0, '#ffe5a0')
      outline(-4, -2, ['#e1bc75', '#beb793', '#add368', '#65b58a'][i % 4])
      outline(-6, -4, ['#fae1a1', '#d3ccae', '#cee887', '#90d194'][i % 4])
      for (let k = 0; k < 12; k++) {
        const a = rand() * turn,
          z = rand() * 0.32 + 0.72,
          px = 36 * z * Math.cos(a),
          py = 23 * z * Math.sin(a) - 2
        x.fillStyle = k % 3 ? '#434e3025' : '#ffffdc90'
        x.beginPath()
        x.ellipse(px, py, rand() * 1.6 + 0.6, 1.1, 0, 0, turn)
        x.fill()
      }
      const model = i % 4 === 1 ? 'woods6' : i % 4 === 2 ? 'trades4' : i % 4 === 3 ? 'woods0' : 'woods2'
      Optics.badge(x, model, i % 2 ? -56 : 12, -33, 44, 44)
      x.restore()
    }
    const nodes = new Map(points.map((p) => [p.id, p]))
    const edges = points
      .flatMap((b) =>
        b.parents.map((key) => {
          const a = nodes.get(key)
          return { a, b, active: a.focus || b.path }
        })
      )
      .sort((a, b) => Number(a.active) - Number(b.active))
    for (const { a, b, active } of edges) {
      // Draw direct links plus the selected path. Long connections run
      // between the islands, so they never obscure the text on the way.
      const dy = b.y - a.y
      if (!active && Math.abs(dy) > (height / Math.ceil(points.length / 4)) * 1.5) continue
      const detour = Math.abs(dy) > a.size * 2.9
      x.beginPath()
      x.moveTo(a.x, a.y)
      if (detour) {
        const lane = a.x + ((b.x < a.x || a.x > width * 0.75 ? -1 : 1) * width) / 8
        x.bezierCurveTo(lane, a.y, lane, a.y, lane, a.y + dy * 0.18)
        x.lineTo(lane, b.y - dy * 0.18)
        x.bezierCurveTo(lane, b.y, b.x, b.y - dy * 0.1, b.x, b.y)
      } else {
        const mid = (a.y + b.y) / 2
        x.bezierCurveTo(a.x, mid, b.x, mid, b.x, b.y)
      }
      x.lineWidth = active ? 6 : 4
      x.strokeStyle = '#07384982'
      x.stroke()
      x.setLineDash(b.done || active ? [] : [3, 5])
      x.lineWidth = active ? 3 : 2
      x.strokeStyle = active ? '#ffd561' : b.done ? '#8cebd4' : '#d2fbebae'
      x.stroke()
      x.setLineDash([])
    }
    for (const p of points) island(p.x, p.y, p.group, p.size / 100)
    return c
  }
  return { chart }
})()

export { AtlasSea }
