import {
  Badges,
  CloseArt,
  Folio,
  Marks,
  Overview,
  StripURL,
  assetRoot,
  integrity,
} from '../assets/images.mjs'

/* The board and the moving layer share keys, camera and projection. An opaque
   coastal tile never determines residency. Only pieces the painter drew can ask
   for frames. file:// loads same-folder strips, without canvas origin taint. */
const Optics = (() => {
  const mb = 1048576,
    limit = 80 * mb,
    frames = CloseArt
  const cache = new Map(),
    labels = new WeakMap(),
    bad = new Set(),
    jobs = new Map(),
    deliveries = new Map()
  const cost = (k, q) => {
    const f = frames[k]
    return q === 2 ? 4 * f[3] * f[4] : 4 * f[5] * f[6]
  }
  let overview,
    marks,
    view,
    want,
    side = new Map(),
    board = new Map(),
    targets = new Map(),
    queue = []
  let allowance = 32 * mb,
    current = 0,
    peak = 0,
    hits = 0,
    misses = 0,
    decodes = 0,
    mid = 0,
    discarded = 0,
    frame = 0,
    epoch = 0
  let refresh,
    inspect,
    extra,
    drop,
    dirty = false,
    hidden = false
  function stats() {
    const list = [...cache.values()],
      high = list.filter((v) => v.q === 2)
    return {
      cached: high.map((v) => v.k),
      bytes: high.reduce((n, v) => n + v.bytes, 0),
      residentBytes: current,
      peak,
      limit,
      allowance,
      packedSize,
      overviewBytes: overview ? 4 * (overview.width * overview.height + marks.width * marks.height) : 0,
      decodes,
      mid,
      discarded,
      errors: [...bad],
      pending: jobs.size,
      waiting: queue.length,
      frame,
      hits,
      misses,
      shortfall: [...board].filter(([k, v]) => v.visible && (cache.get(k)?.q || 0) < v.need).map((e) => e[0]),
    }
  }
  const packed = new Map()
  let packedSize = 0
  function unpack(b64) {
    let u
    if (Uint8Array.fromBase64) u = Uint8Array.fromBase64(b64)
    else {
      const raw = atob(b64)
      u = new Uint8Array(raw.length)
      for (let i = 0; i < u.length; i++) u[i] = raw.charCodeAt(i)
    }
    const blob = new Blob([u], { type: 'image/webp' })
    u.buffer.transfer?.(0)
    return blob
  }
  const bitmap = (b64) => createImageBitmap(unpack(b64))
  function remember(k, values) {
    // A small compressed cache prevents repeatedly parsing the same script on a zoom reversal.
    const blobs = values.map(unpack)
    blobs.cost = blobs[0].size + blobs[1].size
    packed.set(k, blobs)
    packedSize += blobs.cost
    while (packedSize > 6 * mb) {
      const first = packed.keys().next().value
      packedSize -= packed.get(first).cost
      packed.delete(first)
    }
    return blobs
  }
  async function ready() {
    ;[overview, marks] = await Promise.all([Overview, Marks].map((s) => bitmap(s.slice(s.indexOf(',') + 1))))
  }
  function badge(x, k, ...dst) {
    const i = Badges.indexOf(k)
    if (i >= 0) x.drawImage(marks, (i % 5) * 160, Math.floor(i / 5) * 160, 160, 160, ...dst)
  }
  function receive(k, values) {
    deliveries.get(k)?.(values)
  }
  function load(k, q) {
    if (Folio) return bitmap(Folio[k][q - 1])
    const pair = packed.get(k)
    if (pair) {
      packed.delete(k)
      packed.set(k, pair)
      return createImageBitmap(pair[q - 1])
    }
    return new Promise((resolve, reject) => {
      const sent = epoch,
        el = document.createElement('script')
      const clean = () => {
        el.onload = el.onerror = null
        el.remove()
        deliveries.delete(k)
      }
      el.async = true
      el.onload = el.onerror = () => {
        clean()
        reject(Error('Missing optical strip ' + k))
      }
      deliveries.set(k, (values) => {
        clean()
        // A script already in flight can arrive after pagehide or a camera reversal.
        // Never start a Blob decode for a page that can no longer display it.
        if (sent !== epoch || hidden || !targets.has(k)) {
          resolve(null)
          return
        }
        try {
          const pair = remember(k, values)
          resolve(targets.get(k) === q ? createImageBitmap(pair[q - 1]) : null)
        } catch (e) {
          reject(e)
        }
      })
      if (assetRoot) {
        el.crossOrigin = 'anonymous'
        el.integrity = integrity[k]
      }
      el.src = StripURL + k + '.js'
      document.head.append(el)
    })
  }
  let priorZoom = 0,
    retreat = false
  function begin(v) {
    if (v.ctx.canvas.id === 'land') {
      if (v.rolling || v.panning) {
        if (v.cam.z !== priorZoom) retreat = v.cam.z < priorZoom
      }
      priorZoom = v.cam.z
      if (!v.rolling && !v.panning) retreat = false
    }
    frame++
    view = v
    want = new Map()
  }
  function use(k, x, left, top, span) {
    const f = frames[k]
    if (!f || !Array.isArray(f)) {
      bad.add(k)
      return
    }
    const n = span / f[0],
      a = left + f[1] * n,
      b = top + f[2] * n,
      w = f[3] * n,
      h = f[4] * n
    const m = x.getTransform(),
      u = m.a * (a + w * 0.5) + m.c * (b + h * 0.5) + m.e,
      v = m.b * (a + w * 0.5) + m.d * (b + h * 0.5) + m.f
    const rx = (Math.abs(m.a) * w + Math.abs(m.c) * h) / 2,
      ry = (Math.abs(m.b) * w + Math.abs(m.d) * h) / 2
    const W = x.canvas.width,
      H = x.canvas.height,
      d = span * Math.hypot(m.a, m.b)
    const edge = Math.max(-u - rx, u - rx - W, -v - ry, v - ry - H)
    if (edge > Math.min(190, d * 0.26)) return
    const q = d > 418 ? 2 : d > 88 ? 1 : 0
    if (want && q) {
      const visible = edge <= 0
      const ahead = view.rolling && !retreat && d > 344 ? 2 : q
      const score = (visible ? 10000 : 0) + d - Math.hypot(u - W / 2, v - H / 2) * 0.32
      const old = want.get(k)
      if (!old || ahead > old.q || score > old.score)
        want.set(k, {
          k,
          q: Math.max(ahead, old?.q || 0),
          need: Math.max(q, old?.need || 0),
          visible: visible || old?.visible,
          score: Math.max(score, old?.score || 0),
        })
    }
    if (edge > 0) return
    const o = cache.get(k)
    if (o && q) {
      x.drawImage(o.img, a, b, w, h)
      if (o.q >= q) hits++
      else misses++
    } else {
      if (q) misses++
      x.drawImage(overview, f[7], f[8], f[9], f[10], a, b, w, h)
    }
  }
  function retire(k) {
    const old = cache.get(k)
    if (old) {
      cache.delete(k)
      current -= old.bytes
      old.img.close()
      discarded++
    }
  }
  function trim() {
    for (const [k, v] of cache)
      if (!targets.has(k) || (targets.get(k) !== v.q && jobs.get(k) !== targets.get(k))) retire(k)
  }
  function changed() {
    if (dirty) return
    dirty = true
    requestAnimationFrame(() => {
      dirty = false
      if (hidden) return
      refresh?.()
      if (extra?.isConnected && extra.closest('dialog')?.open) inspect?.()
    })
  }
  function pump() {
    while (queue.length && jobs.size < 3) {
      const { k, q } = queue.shift()
      if (jobs.has(k) || bad.has(k) || targets.get(k) !== q || cache.get(k)?.q === q) continue
      jobs.set(k, q)
      const stamp = epoch
      load(k, q)
        .then((img) => {
          if (!img) return
          const bytes = 4 * img.width * img.height
          if (bytes !== cost(k, q)) {
            img.close()
            throw Error('Optical dimensions ' + k)
          }
          if (stamp !== epoch || targets.get(k) !== q || hidden) {
            img.close()
            return
          }
          retire(k)
          if (current + bytes > allowance) {
            for (const [id, item] of cache)
              if (targets.get(id) !== item.q) {
                retire(id)
                if (current + bytes <= allowance) break
              }
          }
          if (current + bytes > allowance) {
            img.close()
            throw Error('Optical budget ' + k)
          }
          cache.set(k, { k, q, img, bytes })
          labels.set(img, k)
          current += bytes
          peak = Math.max(peak, current)
          if (q === 2) decodes++
          else mid++
          changed()
        })
        .catch(() => {
          if (stamp === epoch && !hidden) bad.add(k)
        })
        .finally(() => {
          jobs.delete(k)
          const next = targets.get(k)
          if (next && !bad.has(k) && cache.get(k)?.q !== next) queue.push({ k, q: next })
          pump()
        })
    }
  }
  function plan() {
    const set = new Map(board)
    for (const [k, v] of side) if (!set.has(k) || set.get(k).q < v.q) set.set(k, v)
    const sorted = [...set.values()].sort(
      (a, b) => Number(b.visible) - Number(a.visible) || b.score - a.score
    )
    targets = new Map()
    queue = []
    // Visible pixels always get priority. Warm a small leading edge during a pan.
    const demand = sorted.reduce((n, e) => n + (e.visible ? cost(e.k, e.q) : 0), 0)
    allowance = Math.min(limit, Math.max(32 * mb, demand))
    let left = allowance
    const edge = retreat || priorZoom <= 1.4 ? 0 : Math.min(2 * mb, limit - allowance)
    let extra = edge
    for (const { k, q } of sorted) {
      if (bad.has(k)) continue
      let tier = q
      if (!set.get(k).visible) {
        if (retreat) continue
        const over = cost(k, q) - left
        if (over > extra) continue
        if (over > 0) {
          extra -= over
          left += over
          allowance += over
        }
      }
      if (left < cost(k, q)) tier = 1
      if (left < cost(k, tier)) continue
      left -= cost(k, tier)
      targets.set(k, tier)
      if (!jobs.has(k) && cache.get(k)?.q !== tier) queue.push({ k, q: tier })
    }
    // Keep a visible high-resolution bitmap until its lower tier is decoded.
    // For an invisible key there is no on-screen transition to protect.
    if (current > allowance || retreat) for (const [k, v] of cache) if (!targets.has(k)) retire(k)
    clearTimeout(drop)
    drop = setTimeout(
      () => {
        for (const [k, v] of set) if (!v.visible) targets.delete(k)
        trim()
      },
      priorZoom > 1.4 ? 1150 : 450
    )
    pump()
  }
  function finish(v) {
    if (!want) return
    if (v.motion && frames[v.motion.key]) {
      const { key: k, k: size } = v.motion
      const span =
        170.21 * size * v.cam.z * v.dpr * (/^(roots|journeys|guilds|honours)\d+$/.test(k) ? 400 / 352 : 1)
      const need = span > 418 ? 2 : span > 88 ? 1 : 0
      if (need) want.set(k, { k, q: need, need, visible: true, score: 40000 })
    }
    if (v.ctx.canvas.id === 'land') {
      board = want
      refresh = v.redraw
      if (extra && !extra.isConnected) {
        extra = null
        inspect = null
        side.clear()
      }
    } else if (v.refreshArt) {
      side = want
      inspect = v.refreshArt
      extra = v.ctx.canvas
    }
    view = want = null
    if (!hidden) plan()
  }
  // Mark a restored board ready only once its first view is painted.
  // Controls and animations are live throughout. Bound the wait on slow storage.
  async function firstView() {
    const until = performance.now() + 1200
    do {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    } while (!hidden && (jobs.size || queue.length || dirty) && performance.now() < until)
  }
  function pause() {
    hidden = true
    packed.clear()
    packedSize = 0
    epoch++
    targets.clear()
    queue = []
    trim()
  }
  function resume() {
    if (!document.hidden) {
      hidden = false
      refresh?.()
    }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()))
  window.addEventListener('pagehide', pause)
  window.addEventListener('pageshow', resume)
  document.addEventListener(
    'close',
    () => {
      if (!extra || (extra.isConnected && extra.closest('dialog')?.open)) return
      extra = null
      inspect = null
      side.clear()
      if (!hidden) plan()
    },
    true
  )
  return { firstView, begin, use, finish, stats, label: (b) => labels.get(b), ready, badge, receive }
})()

// Existing art packs call this single registration hook.
globalThis.Optics = { receive: Optics.receive }

export { Optics }
