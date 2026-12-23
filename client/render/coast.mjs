import Sea from '../../server/app/world.cjs'

/* Landfall · Build a single relief from the actual playable hexes.
   Keep water, cliff toe, lip and surface in register at any display scale.
   No town, seat, visibility, climate of a hidden home, or turn data enters here. */
const Coast = (() => {
  const records = new WeakMap(),
    tau = 2 * Math.PI
  const deep = ['#0c81a3', '#176d96', '#047e98', '#117f9a', '#157f95']
  const point = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  function poly(c, p, fill, sw = 0) {
    c.beginPath()
    c.moveTo(...p[0])
    for (let j = 1; j < p.length; j++) c.lineTo(...p[j])
    c.closePath()
    c.fillStyle = fill
    c.fill()
    if (sw) {
      c.strokeStyle = fill
      c.lineWidth = sw
      c.stroke()
    }
  }
  function wash(c, x, y, w, h, col, zero) {
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, col)
    g.addColorStop(1, zero || col.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function compose(w) {
    // Pair the half edges in integer grid coordinates. The surviving cycles
    // enclose islands and lakes with opposite winding, even for a one-cell strait.
    const D = [
        [0, -2],
        [1, -1],
        [1, 1],
        [0, 2],
        [-1, 1],
        [-1, -1],
      ],
      edges = new Map()
    for (const c of w.C) {
      if (Sea.water(w.map[c.i])) continue
      let ring = D.map(([u, v]) => (c.y * 3 + 2 + v) * 256 + c.x * 2 + 1 + (c.y % 2) + u)
      for (let k = 0; k < 6; k++) {
        let a = ring[k],
          b = ring[(k + 1) % 6]
        if (!edges.delete(b * 65536 + a)) edges.set(a * 65536 + b, [a, b])
      }
    }
    const next = new Map(edges.values()),
      path = new Path2D(),
      facets = [],
      shelves = []
    const R = Sea.rng(1991 * w.seed + 559),
      V = (id) => [(id % 256) * 50, (Math.floor(id / 256) * 76) / 3 - 1.2333]
    const sample = (pts, p) => pts[(p + pts.length) % pts.length]
    while (next.size) {
      let id = next.keys().next().value,
        a = id,
        ring = []
      do {
        ring.push(V(a))
        let k = next.get(a)
        next.delete(a)
        a = k
      } while (a !== id)
      const surf = []
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i],
          u = sample(ring, i - 1),
          v = sample(ring, i + 1)
        // Rounded headland with a few long, uneven planes rather than a tiled outline.
        let t = 0.22 + 0.16 * R(),
          A = point(p, u, t),
          B = point(p, v, 0.23 + 0.125 * R()),
          C = point(p, point(A, B, 0.5), 0.4 + 0.26 * R())
        let bank = R()
        for (const [x, y] of [A, C, B]) {
          let height = 14.3 + 5.6 * bank + Math.sin(x * 0.026 + y * 0.013) * 2.8 + R() * 1.7
          let ox = x + R() * 3.8 - 1.9,
            oy = y - 6.6 + R() * 3.2 - 1.6
          surf.push({ a: [ox, oy], h: height })
        }
      }
      path.moveTo(...surf[0].a)
      for (let j = 1; j < surf.length; j++) path.lineTo(...surf[j].a)
      path.closePath()
      for (let j = 0; j < surf.length; j++) {
        // Project the outward bevel and refracted silhouette using the local normal.
        let o = surf[j],
          p = sample(surf, j - 1).a,
          q = sample(surf, j + 1).a
        let len = Math.hypot(q[0] - p[0], q[1] - p[1])
        o.u = (q[1] - p[1]) / len
        o.v = (p[0] - q[0]) / len
        o.b = [o.a[0] + o.u * 3.2, o.a[1] + o.h + o.v * 2.05]
        o.mid = [o.a[0] + o.u * 1.1, o.a[1] + 4.5 + o.h * 0.14]
        o.rim = [o.a[0] + o.u * 0.5, o.a[1] + 2.13 + o.h * 0.05]
      }
      for (let j = 0; j < surf.length; j++) {
        const a = surf[j],
          b = sample(surf, j + 1),
          dx = b.a[0] - a.a[0],
          dy = b.a[1] - a.a[1],
          l = Math.hypot(dx, dy)
        const key = R(),
          sun = Math.min(1, Math.max(0, 0.62 - (0.57 * dy) / l + (0.063 * dx) / l + 0.25 * (R() - 0.5)))
        if (dx < 0.4) {
          facets.push({ a, b, sun, key, x: a.a[0], y: a.a[1] })
          if (R() < 0.41) shelves.push([a.b[0] + a.u * 3, a.b[1] + 2.7 * R(), 3.6 + R() * 5.8, R()])
        } else if (R() < 0.18) shelves.push([a.a[0] + a.u * 2, a.a[1] + a.v * 5, 2.1 + 3.4 * R(), R()])
      }
    }
    facets.sort((a, b) => a.y - b.y)
    return { path, facets, shelves }
  }
  function edge(c, f, ice) {
    const { a, b, sun, key } = f
    const k = Math.min(6, Math.floor(7 * sun)),
      v = point(a.b, b.b, 0.78 + 0.185 * key)
    const wall = ['#73635c', '#8a7561', '#a28768', '#b49c7b', '#ceaf84', '#e1c797', '#f3d9aa']
    const lip = ['#9b8065', '#af9471', '#c8a57c', '#e0bd8d', '#f0cf9c', '#f8daa8', '#ffe6bc']
    const soil = ['#4d572d', '#56642b', '#667427', '#7a8b29', '#98a634', '#afb840', '#bfd352']
    // The bedrock joint tapers into the next face, under a continuous turf lip.
    poly(c, [a.a, b.a, b.b, a.b], wall[k], 0.64)
    poly(c, [a.rim, b.rim, b.mid, a.mid], lip[k], 0.58)
    if (key > 0.33)
      poly(c, [b.rim, b.b, v, point(a.mid, b.mid, 0.74)], key > 0.61 ? '#463e4630' : '#fff0bd47')
    poly(c, [a.a, b.a, b.rim, a.rim], ice ? ['#91a7a6', '#bacfc9', '#d7e6d9'][k % 3] : soil[k], 0.48)
    poly(c, [a.b, b.b, point(b.b, b.mid, 0.22), point(a.b, a.mid, 0.12)], '#2656543f')
  }
  function reef(c, x, y, h, t) {
    wash(c, x + h * 0.26, y + h * 0.15, h * 1.88, h * 0.68, '#09454f9c')
    const a = [x - h, y],
      b = [x - 0.67 * h, y - 0.74 * h],
      d = [x + 0.31 * h, y - h * (0.72 + t * 0.48)],
      e = [x + h * 0.83, y - 0.33 * h],
      j = [x + h, y + 0.18 * h],
      k = [x - h * 0.18, y + 0.35 * h],
      m = [x + h * 0.06, y - 0.46 * h]
    poly(c, [a, b, d, e, j, k], '#647368')
    poly(c, [a, b, d, m, k], t > 0.63 ? '#c6b88d' : '#9c9e82')
    poly(c, [b, d, e, m], t > 0.63 ? '#ffe3b5' : '#e1d3ad')
    poly(c, [a, k, j, [x + h * 0.38, y + h * 0.43]], '#92e4c984')
  }
  // Precompute a tiny blurred coverage field for underwater light only.
  // The hard rock/grass profile stays vector sharp. All zoom levels sample
  // the same water colour, so panning cannot move the reef or its caustics.
  function tide(w, m) {
    const a = document.createElement('canvas'),
      k = 0.31
    const width = (a.width = Math.ceil(w.width * k)),
      height = (a.height = Math.ceil(w.height * k))
    const c = a.getContext('2d', { willReadFrequently: true })
    c.scale(width / w.width, height / w.height)
    c.translate(0, 7)
    c.fillStyle = '#fff'
    c.fill(m.path)
    const im = c.getImageData(0, 0, width, height),
      f = im.data
    // A separable pass needs just one line of temporary output. Each vertical
    // pass reads the horizontal pass at its original Float32 precision.
    const g = new Float32Array(width * height),
      h = new Float32Array(Math.max(width, height))
    for (let j = 0; j < g.length; j++) g[j] = f[j * 4 + 3] / 255
    const row = (i, o, n, m, step, line, r) => {
      for (let a = 0; a < m; a++) {
        let total = 0,
          offset = a * line
        for (let j = 0; j < r; j++) total += i[offset + j * step]
        for (let j = 0; j < n; j++) {
          if (j + r < n) total += i[offset + (j + r) * step]
          if (j > r) total -= i[offset + (j - r - 1) * step]
          o[j] = total / (r + r + 1)
        }
        for (let j = 0; j < n; j++) i[offset + j * step] = o[j]
      }
    }
    for (const r of [6, 5, 5]) {
      row(g, h, width, height, 1, width, r)
      row(g, h, height, width, width, 1, r)
    }
    for (let j = 0; j < g.length; j++) {
      const u = Math.sqrt(Math.max(0, g[j])),
        v = Math.min(1, Math.max(0, (u - 0.36) * 3.4))
      f[j * 4] = 11 + 130 * v
      f[j * 4 + 1] = 217 + 37 * v
      f[j * 4 + 2] = 193 + 32 * v
      f[j * 4 + 3] = Math.min(255, u * 415)
    }
    c.putImageData(im, 0, 0)
    // The backing store now owns a copy. Release large throw-away buffers promptly.
    g.buffer.transfer?.(0)
    f.buffer.transfer?.(0)
    return a
  }

  function finish(task) {
    while (!task.next().done) {}
  }
  function surface(...args) {
    finish(paintGround(...args))
  }
  // The direct and speculative painters share every operation, in order.
  function* paintGround(w, m, c, box, zoom) {
    const { path, facets, shelves } = m,
      alpine = w.land === 1,
      isle = w.land === 2
    const [x0, y0, width, height] = box
    const local = (x, y, p = 88) => x >= x0 - p && y >= y0 - p && x <= x0 + width + p && y <= y0 + height + p
    const cells = w.C.filter((i) => local(i.X, i.Y, 142))
    c.lineCap = c.lineJoin = 'round'
    c.fillStyle = deep[w.land]
    c.fillRect(x0, y0, width, height)
    const outline = (size, color, x = 0, y = 0, fill = false) => {
      c.save()
      c.translate(x, y)
      c.lineWidth = size
      c.strokeStyle = color
      c.stroke(path)
      if (fill) {
        c.fillStyle = color
        c.fill(path)
      }
      c.restore()
    }
    for (const { X: x, Y: y, i, fl } of cells)
      if (Sea.water(w.map[i])) {
        const r = Sea.rng(fl + 13)
        wash(c, x, y, 130, 84, w.map[i] === 5 ? '#24d9b5ab' : fl % 3 ? '#013c8047' : '#13bcb156')
        for (let j = 0; j < 13; j++) {
          const u = x + r() * 100 - 50,
            v = y + r() * 76 - 38,
            d = r() * 7 + 2
          c.beginPath()
          c.moveTo(u - d, v)
          c.lineTo(u + d * 0.14, v - 0.3 - r())
          c.lineTo(u + d, v)
          c.strokeStyle = j % 4 ? '#035e814f' : '#bcf7e487'
          c.lineWidth = 0.7 + 0.85 * r()
          c.stroke()
        }
      }
    // Submerged shelf, pale sand, shallows and foam pass under every bluff.
    yield
    c.drawImage(m.tide, 0, 0, w.width, w.height)
    yield
    outline(21, '#c1f6d88f', 0, 10)
    outline(16, '#ffe9b3', 0, 10)
    outline(13, '#f3d08c', 0, 10)
    c.setLineDash([2, 4, 13, 6, 4, 1, 7, 26])
    outline(1.15, '#faffdeeb', 0, 21)
    c.setLineDash([])
    yield
    outline(9.9, '#0f68644c', 6, 13, true)
    outline(4.4, '#6b745b', 0, 12.4, true)
    outline(4, '#a68b69', 0, 9, true)
    outline(2, '#778235', 0, 2.2, true)
    for (const f of facets) if (local(f.x, f.y)) edge(c, f, alpine)
    yield
    c.save()
    c.clip(path)
    c.fillStyle = ['#b6ce4c', '#b9cbb1', '#a6cb48', '#cfc153', '#98c458'][w.land]
    c.fillRect(...box)
    let batch = 0
    for (const { X: x, Y: y, i, fl } of cells) {
      if (++batch % 9 === 0) yield
      let k = w.map[i]
      if (Sea.water(k)) continue
      let r = Sea.rng(617 * fl + 107),
        dark = k === 1 || k === 2 || k === 7
      // Broad, directional colour masses establish an inclined meadow. Shade
      // is a property of ground cover, never a hint about hidden infrastructure.
      wash(c, x + 18, y + 5, 86, 66, dark ? '#3a712dbb' : k === 3 ? '#698a21ac' : '#678b243f')
      wash(c, x - 14, y - 17, 65, 49, k === 2 ? '#a7ad757a' : fl % 4 ? '#ffec5795' : '#d3f251a6')
      if (alpine) wash(c, x - 2, y, 102, 85, k === 2 || k === 1 ? '#f0faf8ff' : '#eef3e2ed')
      const grass = alpine ? ['#f8fffead', '#5a91913b', '#ffffffcc'] : ['#6891247a', '#daee5eb2', '#f8f58ca1']
      for (let j = 0; j < 6; j++) {
        const a = x + r() * 90 - 45,
          b = y + r() * 71 - 33,
          u = r() * 22 + 5
        poly(
          c,
          [
            [a - u, b],
            [a - u * 0.29, b - u * 0.26],
            [a + u * 0.81, b - u * 0.33],
            [a + u, b - u * 0.16],
            [a, b + u * 0.09],
          ],
          j % 2 ? '#faff9f16' : '#436c2414'
        )
      }
      if (zoom > 0.7)
        for (let j = 0; j < 8; j++) {
          const a = x + 86 * r() - 43,
            b = y + 66 * r() - 34,
            h = 1.6 + 3.6 * r()
          poly(
            c,
            [
              [a, b],
              [a + h * 1.6, b + 0.56 * h],
              [a + h * 0.47, b - 0.09 * h],
            ],
            '#375b243e'
          )
          for (let k = 0; k < 3; k++) {
            let d = k - 1
            poly(
              c,
              [
                [a + d * 0.34 * h, b],
                [a + d * h * 0.76, b - h * (k === 1 ? 1 : 0.65)],
                [a + (d + 0.33) * h * 0.34, b],
              ],
              grass[k]
            )
          }
        }
    }
    yield
    outline(14, '#51632126')
    outline(5, '#dfeb633c')
    outline(1.85, alpine ? '#ffffeea9' : '#edf679ad')
    c.restore()
    for (const [x, y, h, t] of shelves) if (local(x, y, 22)) reef(c, x, y, h, t)
  }
  // Cache a window of the original raster. All offsets stay on its pixel grid.
  // Drawing near an edge or zooming out widens the window before any pixels show.
  function frame(w, v, sw, sh, old, slide = false) {
    const sx = sw / w.width,
      sy = sh / w.height
    let x0 = 0,
      y0 = 0,
      x1 = sw,
      y1 = sh
    if (v && w.size >= 2) {
      const { x, y, z } = v.cam,
        dx = v.width / (2 * z),
        dy = v.height / (2 * z)
      const bottom = y - dy + v.ctx.canvas.height / (v.dpr * z)
      x0 = Math.max(0, Math.floor((x - dx) * sx) - 6)
      y0 = Math.max(0, Math.floor((y - dy) * sy) - 6)
      x1 = Math.min(sw, Math.ceil((x + dx) * sx) + 6)
      y1 = Math.min(sh, Math.ceil(bottom * sy) + 6)
      if (x1 <= x0 || y1 <= y0) return null
    }
    const pad = 148,
      box = (x, y, r, b) => ({ x, y, r, b, l: x / sx, t: y / sy, w: (r - x) / sx, h: (b - y) / sy })
    // A subpixel pan can change ceil(right) - floor(left) by one. Reserve
    // that pixel and both six-pixel sampling gutters, so a pan never
    // resizes the backing store. At world edges keep the margin in bounds.
    const fixed = slide && v && w.size >= 2
    const extent = (pixels, limit) => Math.min(limit, Math.ceil(pixels / v.cam.z) + 13 + 2 * pad)
    const width = fixed ? extent(v.width * sx, sw) : 0
    const height = fixed ? extent((v.ctx.canvas.height * sy) / v.dpr, sh) : 0
    if (old && old.x <= x0 && old.y <= y0 && old.r >= x1 && old.b >= y1) {
      const ow = old.r - old.x,
        oh = old.b - old.y
      // A clipped corner can be smaller than half a viewport. Repainting
      // the same window every frame there would never shrink it.
      if (
        (ow === width && oh === height) ||
        // Keep a covering window through an active wheel or pinch. Cropping
        // it at every intermediate scale forces a full rebuild on return.
        // Never extend the lifetime of an oversized overview this way.
        (fixed && (v.rolling || v.panning) && ow * oh <= 2000000) ||
        ow * oh <= Math.max(1350000, 2 * (x1 - x0 + 2 * pad) * (y1 - y0 + 2 * pad))
      )
        return old
    }
    if (fixed) {
      // Leave the still-covered axis alone. Spend more of the same
      // margin ahead of a drag while preserving space to reverse.
      const axis = (lo, hi, end, length, prev, next) => {
        if (v.panning && prev <= lo && next >= hi && next - prev === length) return prev
        let start = lo - pad
        if (v.panning && old) {
          if (lo < prev && hi <= next) start -= 63
          if (hi > next && lo >= prev) start += 63
        }
        return Math.max(0, Math.min(start, end - length))
      }
      const x = axis(x0, x1, sw, width, old?.x, old?.r)
      const y = axis(y0, y1, sh, height, old?.y, old?.b)
      return box(x, y, x + width, y + height)
    }
    return box(Math.max(0, x0 - pad), Math.max(0, y0 - pad), Math.min(sw, x1 + pad), Math.min(sh, y1 + pad))
  }
  // These surfaces are painted, then composited onto the map. Asking for a
  // read-optimized context makes WebKit stall on each new camera window.
  // Only the separate tide mask above actually needs CPU pixel access.
  // Only immutable ground moves with the cached pixels. The viewport
  // always repaints fog, settlements, units and orders from current state.
  function slideGround(d, w, t, f, dx, dy, sx, sy) {
    const a = d.canvas,
      { width, height } = a
    d.save()
    d.resetTransform()
    // Canvas self-copy snapshots its source before writing the overlap.
    // Both offsets are integer pixels on the original raster.
    d.drawImage(a, dx, dy)
    const strip = (x, y, cols, rows) => {
      d.save()
      d.beginPath()
      d.rect(x, y, cols, rows)
      d.clip()
      d.setTransform(sx, 0, 0, sy, -f.x, -f.y)
      // Overdraw the fill across the integer clip to avoid a hairline
      // from converting the edge to world coordinates and back.
      surface(w, t.m, d, [(x + f.x - 2) / sx, (y + f.y - 2) / sy, (cols + 4) / sx, (rows + 4) / sy], t.z)
      d.restore()
    }
    if (dx) strip(dx < 0 ? width + dx : 0, 0, Math.abs(dx), height)
    if (dy) strip(Math.max(0, dx), dy < 0 ? height + dy : 0, width - Math.abs(dx), Math.abs(dy))
    d.restore()
  }
  function base(a, w, v) {
    const t = records.get(a),
      old = t.box,
      f = frame(w, v, t.sw, t.sh, old, !batched || v?.panning)
    if (f && old !== f) {
      const width = f.r - f.x,
        height = f.b - f.y
      const sx = t.sw / w.width,
        sy = t.sh / w.height
      const d = a.getContext('2d', { alpha: false })
      const dx = old && old.x - f.x,
        dy = old && old.y - f.y
      if (
        old &&
        v?.panning &&
        width === a.width &&
        height === a.height &&
        Math.abs(dx) < width &&
        Math.abs(dy) < height
      ) {
        slideGround(d, w, t, f, dx, dy, sx, sy)
      } else {
        if (a.width !== width) a.width = width
        if (a.height !== height) a.height = height
        d.reset()
        d.setTransform(sx, 0, 0, sy, -f.x, -f.y)
        surface(w, t.m, d, [f.l, f.t, f.w, f.h], t.z)
      }
      t.box = f
    }
    return f
  }
  function chart(a, w) {
    // A replay needs the full coast. Keep it separate from subsequent live camera paints.
    const t = records.get(a)
    if (!t || (a.width === t.sw && a.height === t.sh)) return a
    const out = document.createElement('canvas')
    out.width = t.sw
    out.height = t.sh
    const d = out.getContext('2d', { alpha: false })
    d.scale(t.sw / w.width, t.sh / w.height)
    surface(w, t.m, d, [0, 0, w.width, w.height], t.z)
    return out
  }
  function make(w) {
    const m = compose(w),
      a = document.createElement('canvas'),
      z = Math.min(1.85, Math.sqrt(6900000 / (w.width * w.height)))
    m.tide = tide(w, m)
    records.set(a, { m, slot: null, box: null, z, sw: Math.ceil(w.width * z), sh: Math.ceil(w.height * z) })
    return a
  }
  // A speculative plate is useful only if it has the exact integer grid,
  // visible region, and district state required by the incoming frame.
  function bounds(c, v, places, cam) {
    const { z, x, y } = cam
    const width = v.width / z,
      height = c.canvas.height / (z * v.dpr),
      left = x - width * 0.5,
      top = y - v.height / (2 * z)
    const full = c.canvas.id === 'land' && v.sourceRows ? v.sourceRows / (z * v.dpr) : height
    const zoom = Math.min(4.35, Math.sqrt(4400000 / ((width + 198) * (full + 198))))
    const code = places.map((o) => o.p.i + '-' + o.clan + '-' + o.age).join('/')
    return { code, zoom, left, top, width, height, full, z }
  }
  function spec(v, g) {
    const { code, zoom, left, top, width, height, full, z } = g
    // Keep the old sample density. Only the overscan changes, never the view.
    // Include the whole near-threshold view on the way back out.
    const pad =
      v.width >= 760
        ? z < 2.1 && v.rolling
          ? Math.min(98, Math.max(14, Math.ceil(Math.max(v.width, v.height) * (1 / 1.45 - 1 / z) * 0.5) + 3))
          : 68
        : 98
    // Remove whole rows and columns of invisible overscan only. Retain the
    // previous sample grid, origin and transforms even on non-integral DPR.
    const ox = Math.floor(left - 98),
      oy = Math.floor(top - 98),
      ow = Math.ceil(width + 198),
      oh = Math.ceil(full + 198)
    const sx = Math.ceil(ow * zoom) / ow,
      sy = Math.ceil(oh * zoom) / oh
    const bx = Math.max(0, Math.floor((98 - pad) * sx)),
      by = Math.max(0, Math.floor((98 - pad) * sy))
    const tw = Math.ceil(ow * zoom) - bx * 2,
      th = Math.ceil(oh * zoom) - by * 2 - Math.max(0, Math.floor((full - height) * sy))
    const dx = ox + bx / sx,
      dy = oy + by / sy,
      dw = tw / sx,
      dh = th / sy
    const signature = [code, zoom > 0.7, ox, oy, ow, oh, sx, sy, bx, by, tw, th].join(':')
    return {
      signature,
      code,
      ox,
      oy,
      ow,
      oh,
      sx,
      sy,
      bx,
      by,
      tw,
      th,
      dx,
      dy,
      dw,
      dh,
      zoom,
      left,
      top,
      width,
      height,
    }
  }
  // Where prioritized tasks are available, rasterize the speculative close-up
  // in small readback batches. On the timer fallback keep the plate on the
  // compositor: a readback there stalls both input and the next paint.
  const batched = typeof globalThis.scheduler?.postTask === 'function'
  function beginPlate(a, t, w, places, g, reuse) {
    const { signature, code, ox, oy, ow, oh, sx, sy, bx, by, tw, th, dx, dy, dw, dh, zoom } = g
    const tile = reuse || (t.brush ??= document.createElement('canvas'))
    if (tile.width !== tw) tile.width = tw
    if (tile.height !== th) tile.height = th
    const d = tile.getContext('2d', { alpha: false, willReadFrequently: batched })
    d.reset()
    d.setTransform(sx, 0, 0, sy, -ox * sx - bx, -oy * sy - by)
    function* draw() {
      yield* paintGround(w, t.m, d, [ox, oy, ow, oh], zoom)
      yield
      yield* paintRegions(d, a, w, places, {
        cam: { x: ox + ow / 2, y: oy + oh / 2, z: 1 },
        width: ow,
        height: oh,
      })
    }
    return { signature, task: draw(), d, slot: { tile, code, x: dx, y: dy, w: dw, h: dh, z: zoom } }
  }
  function cancel(t) {
    const job = t.job
    if (!job) return
    stop(job)
    t.job = null
    if (job.slot) job.slot.tile.width = job.slot.tile.height = 1
  }
  function stop(job) {
    clearTimeout(job.timer)
    clearTimeout(job.expiry)
  }
  function stage(a, t, w, places, g) {
    if (t.job?.signature === g.signature) return
    cancel(t)
    // At most one pending surface per board. On very large displays or
    // hidden pages keep using the synchronous, full-resolution painter.
    if (t.slot || document.hidden || g.tw * g.th > 4450000) return
    const job = (t.job = { signature: g.signature })
    // A partial image is never displayed. Bound the residency of an unused guess.
    job.expiry = setTimeout(() => {
      if (t.job === job) cancel(t)
    }, 750)
    const step = () => {
      if (t.job !== job) return
      if (document.hidden) {
        cancel(t)
        return
      }
      try {
        if (!job.task) Object.assign(job, beginPlate(a, t, w, places, g))
        const until = performance.now() + 7
        do {
          let done = false
          // Never present an unfinished plate.
          for (let n = 0; n < 3 && !done; n++) done = job.task.next().done
          if (batched) job.d.getImageData(0, 0, 1, 1).data.buffer.transfer?.(0)
          if (done) return
        } while (performance.now() < until)
        schedule()
      } catch {
        cancel(t)
      }
    }
    function schedule() {
      if (batched) globalThis.scheduler.postTask(step, { priority: 'user-visible' })
      else job.timer = setTimeout(step, 0)
    }
    schedule()
  }
  function covers(b, g) {
    return (
      b &&
      b.code === g.code &&
      b.z >= g.zoom * 0.77 &&
      g.left >= b.x &&
      g.top >= b.y &&
      g.left + g.width <= b.x + b.w &&
      g.top + g.height <= b.y + b.h
    )
  }
  function predict(c, a, t, w, v, places) {
    if (!t || c.canvas.id !== 'land') return
    const { x, y, z } = v.cam,
      last = t.last
    if (last && x === last.x && y === last.y && z === last.z) return
    t.last = { x, y, z }
    if (last && (v.rolling || v.panning) && z > last.z + 0.001 && z > 1.07) {
      // Repeated wheel ratios about a fixed anchor give a geometric sequence.
      // On changing speed the precise sample-grid check discards a wrong guess.
      const r = z / last.z
      let X = x,
        Y = y,
        Z = z,
        k = 1
      for (let i = 0; i < 3; i++) {
        k /= r
        X += (x - last.x) * k
        Y += (y - last.y) * k
        Z *= r
        if (Z >= 1.45) {
          stage(a, t, w, places, spec(v, bounds(c, v, places, { x: X, y: Y, z: Z })))
          return
        }
      }
    }
    cancel(t)
  }
  function paint(c, a, w, v, places = []) {
    const { z } = v.cam,
      t = records.get(a)
    if (z < 1.45 || !t) {
      if (t?.slot) {
        t.slot.tile.width = t.slot.tile.height = 1
        t.slot = null
      }
      const f = t ? base(a, w, v) : null
      if (f) c.drawImage(a, f.l, f.t, f.w, f.h)
      else if (!t) c.drawImage(a, 0, 0, w.width, w.height)
      homelands(c, a, w, places, v)
      predict(c, a, t, w, v, places)
      return
    }
    const area = bounds(c, v, places, v.cam)
    let b = t.slot
    if (!covers(b, area)) {
      const g = spec(v, area)
      let job = t.job
      // Only adopt a matching entry plate. A live detailed view reuses its canvas.
      if (!b && job?.task && job.signature === g.signature) {
        stop(job)
        t.job = null
      } else {
        cancel(t)
        job = beginPlate(a, t, w, places, g, b?.tile)
      }
      finish(job.task)
      b = t.slot = job.slot
      b.z = g.zoom
    }
    c.save()
    c.beginPath()
    c.rect(0, 0, w.width, w.height)
    c.clip()
    c.drawImage(b.tile, b.x, b.y, b.w, b.h)
    c.restore()
    if (c.canvas.id === 'land') t.last = null
  }
  function homelands(...args) {
    finish(paintRegions(...args))
  }
  function* paintRegions(c, a, world, lands, v) {
    const m = records.get(a)?.m
    if (!m || !lands.length) return
    c.save()
    c.clip(m.path)
    for (const { p, clan, age = 0 } of lands) {
      if (
        Math.abs(v.cam.x - p.X) > v.width / (2 * v.cam.z) + 336 ||
        Math.abs(v.cam.y - p.Y) > v.height / v.cam.z + 303
      )
        continue
      const R = Sea.rng(p.fl + 1942)
      const hues = [
        ['#fff0aacb', '#f2ca71ce', '#7baa7f94'],
        ['#e5f3f5fc', '#cbdfe7fd', '#eff9fade'],
        ['#edc059a6', '#ffdf8c90', '#b8832a4c'],
        ['#398968ab', '#53ab47ae', '#148068bc'],
      ][clan]
      wash(c, p.X, p.Y, 329, 250, hues[0])
      yield
      wash(c, p.X, p.Y, 264, 207, hues[1])
      yield
      for (let k = 0; k < 39; k++) {
        if (k % 6 === 5) yield
        const phi = k * 2.4,
          r = 189 * Math.sqrt(R()),
          x = p.X + Math.cos(phi) * r,
          y = p.Y + Math.sin(phi) * r * 0.778
        wash(c, x, y, 49 + R() * 59, 34 + R() * 43, hues[(k + (r > 111 ? 2 : 0)) % 3])
      }
      // Silicate ripples, wind-carved snow, terraced clay or fern shadows.
      // Keep the relief clipped to dry land and away from road-scale line weights.
      const drift = Sea.rng(p.fl + 702)
      for (let j = 0; j < 38; j++) {
        const theta = drift() * tau,
          dist = (0.31 + 0.69 * drift()) * (182 + age * 8)
        const dx = p.X + Math.cos(theta) * dist,
          dy = p.Y + Math.sin(theta) * dist * 0.777
        c.save()
        c.translate(dx, dy)
        c.rotate([-0.36, 0.31, -0.21, theta][clan] + (drift() - 0.5) * 0.45)
        c.globalAlpha = 0.36 + drift() * 0.35
        if (!clan) {
          for (let n = 0; n < 2 + (age > 0); n++) {
            c.beginPath()
            c.moveTo(-22, 2 + n * 5)
            c.quadraticCurveTo(-4, -7 + n * 5, 21 - 4 * n, -2 + n * 5)
            c.strokeStyle = n ? '#fffbcb84' : '#c1944567'
            c.lineWidth = n ? 1.24 : 2
            c.stroke()
          }
        } else if (clan === 1) {
          poly(
            c,
            [
              [-33, 5],
              [-12, -5],
              [12, -6],
              [32, -3],
              [7, 2],
            ],
            '#a4c6db75'
          )
          poly(
            c,
            [
              [-26, 3],
              [-5, -5],
              [29, -3],
              [5, -1],
            ],
            '#fffdf8ba'
          )
          if (j % 3 === 1)
            for (let n = 0; n < 4; n++)
              poly(
                c,
                [
                  [n * 5 - 11, 8],
                  [n * 5 - 8, 6],
                  [n * 5 - 6, 7],
                ],
                '#87a7bb98'
              )
        } else if (clan === 2) {
          for (let n = 0; n < 2; n++)
            poly(
              c,
              [
                [-29, n * 4 + 6],
                [-12, n * 4 - 2],
                [24, n * 4 - 4],
                [7, n * 4 + 1],
              ],
              n ? '#ffe49890' : '#c36a3259'
            )
          if (j % 2 === 1)
            for (let n = 0; n < 4; n++)
              poly(
                c,
                [
                  [2 + 3 * n, 6 + n],
                  [6 + 3 * n, 6 + n],
                  [4 + 3 * n, 9 + n],
                ],
                '#cc542778'
              )
        } else {
          for (let n = 0; n < 6; n++) {
            const dx = n * 5 - 15,
              s = n % 2 ? 1 : -1
            poly(
              c,
              [
                [dx, 0],
                [dx + 7, 9 * s],
                [dx + 14, 12 * s],
                [dx + 8, 3 * s],
              ],
              n % 3 ? '#09725169' : '#98c74273'
            )
          }
        }
        c.restore()
      }

      for (let k = 0; k < 32; k++) {
        const t = R() * tau,
          r = Math.sqrt(R()) * 190,
          dx = p.X + r * Math.cos(t),
          dy = p.Y + r * 0.78 * Math.sin(t)
        const s = 4 + R() * 16
        poly(
          c,
          [
            [dx - s, dy],
            [dx, dy - s * 0.25],
            [dx + s, dy - s * 0.36],
            [dx + s * 0.34, dy + 0.1 * s],
          ],
          clan === 1 ? '#f8fffe95' : clan === 3 ? '#ccff601a' : '#f8fb9c3c'
        )
      }
    }
    c.restore()
  }

  function dispose(canvas) {
    const t = records.get(canvas)
    if (!t) return
    cancel(t)
    if (t.slot) t.slot.tile.width = t.slot.tile.height = 1
    t.m.tide.width = t.m.tide.height = 1
    canvas.width = canvas.height = 1
    records.delete(canvas)
  }
  return { dispose, make, paint, deep, homelands, frame, chart }
})()

export { Coast }
