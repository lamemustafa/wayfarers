import { Optics } from './optics.mjs'

import Sea from '../../server/app/world.cjs'

/* The discovery sea. Render once per map size, with the same miniatures as the coast. */
const AtlasSea = (() => {
  let cache
  function chart(d, points) {
    if (cache?.width === d * 1.5) return cache
    const c = document.createElement('canvas')
    cache = c
    c.width = c.height = d * 1.5
    const x = c.getContext('2d'),
      r = d / 2,
      rand = Sea.rng(14915),
      turn = Math.PI * 2
    x.scale(1.5, 1.5)
    const sea = x.createRadialGradient(r, r, 12, r, r, r * 1.25)
    sea.addColorStop(0, '#107d8b')
    sea.addColorStop(0.58, '#12647b')
    sea.addColorStop(1, '#0f485f')
    x.fillStyle = sea
    x.fillRect(0, 0, d, d)
    const wash = (a, b, z, color) => {
      const f = x.createRadialGradient(a, b, 2, a, b, z)
      f.addColorStop(0, color)
      f.addColorStop(1, 'transparent')
      x.fillStyle = f
      x.fillRect(a - z, b - z, z * 2, z * 2)
    }
    for (let i = 0; i < 128; i++)
      wash(rand() * d, rand() * d, 90 + rand() * 190, i % 3 ? '#138d913b' : '#1336503a')
    x.lineCap = 'round'
    for (let i = 0; i < 5000; i++) {
      const a = rand() * d,
        b = rand() * d,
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
      x.moveTo(r, r)
      x.lineTo(r + Math.cos(a) * d, r + Math.sin(a) * d)
      x.stroke()
    }
    for (const z of [61, 207, 368, 540, 704]) {
      x.setLineDash([2, 6])
      x.beginPath()
      x.arc(r, r, z, 0, turn)
      x.lineWidth = 1.2
      x.strokeStyle = '#c3fddd60'
      x.stroke()
      x.setLineDash([])
    }
    function island(a, b, i) {
      const angle = rand() * turn,
        sz = i > 3 ? 1 : 1.13
      x.save()
      x.translate(a, b + 8)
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
    points.forEach(([a, b], i) => island(a, b, i))
    x.save()
    x.translate(r, r)
    const circ = (n, col, fill, lw) => {
      x.beginPath()
      x.arc(0, 0, n, 0, turn)
      x.fillStyle = fill
      x.fill()
      x.strokeStyle = col
      x.lineWidth = lw
      x.stroke()
    }
    circ(42, '#ecde9f', '#083f4b', 1.4)
    circ(35, '#e7bb68', '#13535e', 0.8)
    for (let k = 0; k < 32; k++) {
      x.fillStyle = '#f3d589'
      x.fillRect(-0.65, -40, 1.3, k % 4 ? 2 : 4)
      x.rotate(turn / 32)
    }
    for (let k = 0; k < 8; k++) {
      let z = k % 2 ? 18 : 32
      for (const sign of [-1, 1]) {
        x.fillStyle = sign === 1 ? '#fff1be' : '#e79438'
        x.beginPath()
        x.moveTo(0, 0)
        x.lineTo(0, -z)
        x.lineTo(6 * sign, -6)
        x.closePath()
        x.fill()
      }
      x.rotate(turn / 8)
    }
    circ(5, '#f8d38e', '#19545b', 2)
    x.restore()
    return c
  }
  return { chart }
})()

export { AtlasSea }
