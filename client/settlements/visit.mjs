import { Plates, assetRoot } from '../assets/images.mjs'

/* Pearward. The illustration reads growth from a visible town snapshot.
   It has no access to orders, saves, rewards or the world outside the view. */
const Pearward = (() => {
  const views = {
      0: 'source/orchard/scene0.webp',
      1: 'source/orchard/scene1.webp',
      12: 'source/orchard/scene12.webp',
      '12a': 'source/orchard/scene12a.webp',
      '12ad': 'source/orchard/scene12ad.webp',
      '12c': 'source/orchard/scene12c.webp',
      '12cd': 'source/orchard/scene12cd.webp',
      '12d': 'source/orchard/scene12d.webp',
      2: 'source/orchard/scene2.webp',
      3: 'source/orchard/scene3.webp',
      4: 'source/orchard/scene4.webp',
      5: 'source/orchard/scene5.webp',
      6: 'source/orchard/scene6.webp',
      7: 'source/orchard/scene7.webp',
      '7a': 'source/orchard/scene7a.webp',
      '7c': 'source/orchard/scene7c.webp',
    },
    steps = [0, 1, 2, 3, 4, 5, 6, 7, 12],
    stops = [0, 2, 3, 5, 7],
    names = ['Village', 'Farms', 'Town', 'Market', 'City']
  const plate = (n = 0, p = 0) =>
    String(n >= 12 ? 12 : Math.max(0, Math.min(7, n))) + (n >= 7 ? ['', 'c', 'a'][p || 0] : '')
  const isHome = (s, t) => t && t.p >= 0 && t.home === t.p && s.sides[t.p].clan === 2
  const sprite = (s, t) => (isHome(s, t) ? 'pear' + plate(t.grow ?? [0, 3, 7, 12][t.lvl], t.perk) : null)
  const crop = (s, p, k, l) =>
    p >= 0 && s.sides[p].clan === 2 && (k === 0 || k === 3) ? 'plot' + ((k === 0 ? 0 : 2) + l) : null
  const chapters = [
    [
      'The first cutting',
      'Ena’s first job is to mind the tree grown from Dara’s cutting. Her second is to keep her foal from eating it.',
      'Earthen tracks · Stepping stones',
      0,
    ],
    [
      'A way across',
      'Ena leads the foal over the first plank bridge. Rain has softened the west bank enough to sow a second field.',
      'Timber bridge · New furrows',
      1,
    ],
    [
      'Up from the river',
      'Ena takes a basket across the river. The wheel lifts water to the high bank, where the first crop stands in sheaves.',
      'Waterwheel · A longer pier',
      0,
    ],
    [
      'A hall for everyone',
      'The growers raise a hall to weigh the fruit. Ena brings the first load by pack saddle, along the new stone path.',
      'Public hall · Terrace wall',
      2,
    ],
    [
      'A mason’s bargain',
      'A mason trades the growers a stone bridge for a winter of pears. The old well gives way to a paved square.',
      'Masonry · Market stalls',
      1,
    ],
    [
      'The pear bell',
      'One peal means the market is open. Two mean a sail on the horizon. Ena and her donkey bring the last crates down the hill.',
      'Bell tower · Trading quay',
      0,
    ],
    [
      'Night watch',
      'Scaffolds climb the belfry. Ena lights the way from the bridge to the new gate so the crews can unload after dusk.',
      'Harbour gate · Street lamps',
      2,
    ],
    [
      'The city of pears',
      'Ena keeps the gate lantern now. From here she can see the old tree, the lights of the watch and two sails in the bay.',
      'Twin watchtowers · Paved avenues',
      0,
    ],
    [
      'A light to steer by',
      'At dusk Ena lights the beacon. Out on the bay, each boat answers with a lantern of its own.',
      'Beacon festival · Visiting fleet',
      2,
    ],
  ]
  const details = [
    ['Region', 'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5'],
    ['Ena', 'M4 21v-2c0-6 16-6 16 0v2M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0M5 8h14'],
    [
      'Fields',
      'M12 22V9m0 10c-6 0-9-4-9-7 5 0 9 3 9 7Zm0-4c6 0 9-4 9-7-5 0-9 3-9 7Zm0-5c5-5 0-9 0-9s-5 4 0 9ZM8 9 4 6',
    ],
    ['Harbour', 'M12 3v13M12 4 4 15h8M14 7l6 8h-6M2 18q10 7 20 0H2Z'],
    ['Hilltop', 'M5 21V9h14v12H5Zm-1-12L12 2l8 7m-11 12v-6q3-6 6 0v6'],
  ]
  const sky = ['By chapter', 'Sunshine', 'Rain', 'Dusk']
  const icons = {
    sky: 'M7 18a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 0 1 0 7H7ZM4 4l1 1m7-4v2M2 9H1',
    sun: 'M7 12a5 5 0 1 0 10 0 5 5 0 0 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
    rain: 'M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 0 1 1 7M9 12l-3 7m9-6-3 7m7-3-2 4',
    dusk: 'M2 15h20M5 19h14M10 22h4M6 15a6 6 0 1 1 12 0M12 2v2M4 7 3 6m17 1 1-1',
    close: 'M6 6 18 18M18 6 6 18',
    next: 'm9 5 7 7-7 7',
    prev: 'm15 5-7 7 7 7',
    play: 'M7 4 20 12 7 20Z',
    pause: 'M8 5v14m8-14v14',
    repeat: 'M4 4v6h6M4 10a8 8 0 1 1 1 7',
    home: 'M4 10 12 3l8 7v11H4V10Zm6 11v-7h4v7',
    back: 'M20 12H4m7 7-7-7 7-7',
    left: 'M2 12h20M8 6l-6 6 6 6M16 6l6 6-6 6',
  }
  const ico = (d, n = 20) =>
    `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="${icons[d] || d}"/></svg>`
  const crest = `<svg width="48" height="57" viewBox="0 0 48 57" aria-hidden="true"><path d="M22 16Q18 7 24 2" fill="none" stroke="#704627" stroke-width="3"/><path d="M23 11Q26 0 43 5 35 16 23 11" fill="#287158"/><path d="M21 14C12 14 14 25 8 31S2 52 22 52 44 39 36 29 31 14 21 14Z" fill="#eda82a" stroke="#9d5623" stroke-width="1.6"/><path d="M19 20Q19 28 12 35" stroke="#ffdf79" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M18 47q11 2 14-7" stroke="#c5701b" fill="none" stroke-linecap="round" stroke-width="3"/></svg>`
  const face = (op, label, body, cls = '') =>
    `<button type="button" data-pear="${op}" class="${cls}" aria-label="${label}" title="${label}">${body}</button>`
  function perkEffect(style, p) {
    if (p === 1) return style === 'dominion' ? '+5 wall · +2 beds' : '+5 wall · +1 slot'
    return style === 'dominion' ? '+2 insight · +1 bed' : '+2 insight'
  }
  function open(live = null, single = false, style = 'dominion') {
    if (document.getElementById('pear')) return
    const root = document.createElement('dialog')
    root.id = 'pear'
    root.setAttribute('aria-label', 'Pearward, an Orra settlement')
    root.setAttribute('lang', 'en')
    if (live) root.dataset.story = 'yes'
    const current = live ? steps.indexOf(live.grow >= 12 ? 12 : Math.min(live.grow, 7)) : 0
    let step = current,
      perk = live ? live.perk : 0,
      weather = 0,
      focus = 0,
      run = false,
      tm = 0,
      serial = 0
    const $ = (s) => root.querySelector(s),
      all = (s) => [...root.querySelectorAll(s)]
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const closeBtn = single
      ? '<a class="pwExit" href="game.html#map=809.1.0.2.2.0.1.0.0.2.30.0" aria-label="Open Wayfarers with Orra">' +
        ico('back', 18) +
        ' Wayfarers</a>'
      : face('exit', 'Return to Wayfarers', ico('close', 22), 'pwExit')
    root.innerHTML = `<div class="pwLayout">
   <div class="pwWorld">
    <canvas tabindex="0" aria-label="Pearward. Drag to explore, pinch or scroll to zoom. Use arrow keys to change the scene."></canvas>
    <div class="pwOver">${closeBtn}${face('cycle', 'Change weather', '', 'pwCycle')}<div class="pwWeather"  role="group" aria-label="Weather">${sky.map((t, i) => face('w' + i, t, ico(['sky', 'sun', 'rain', 'dusk'][i]))).join('')}</div></div>
    <div class="pwLook" role="group" aria-label="Look closer">${details.map(([t, d], i) => face('f' + i, t, ico(d, 19) + '<span>' + t + '</span>')).join('')}</div>
    <div class="pwWait" role="status">Opening the coast…</div>
   </div>
   <div class="pwLeaf">
    <div class="pwMast">${crest}<div><div class="pwKicker">ORRA &nbsp; / &nbsp; ${live ? 'ILLUSTRATED STORY' : 'THE ORCHARD COAST'}</div><h2>Pearward</h2></div></div>
    <div class="pwBook">
     <div class="pwStops" role="group" aria-label="Five stages">${stops.map((i, k) => face('s' + i, names[k] + ' · growth ' + i, `<span><img alt="" src="${Plates['pear' + i]}"></span>${names[k]}`)).join('')}</div>
     <div class="pwCopy" aria-live="polite" aria-atomic="true"><div class="pwGrowth"></div><h3></h3><p></p><div class="pwNote"></div></div>
     <div class="pwFork" role="group" aria-label="Compare city skylines. Preview only">${['City', 'Citadel', 'Academy'].map((t, i) => face('p' + i, 'Preview ' + t, t)).join('')}</div>
    </div>
    <div class="pwFoot">
     <div class="pwActions">${face('prev', 'Previous scene', ico('prev', 22))}${face('play', 'Play all scenes', ico('play') + ' Watch it grow', 'pwPlay')}${face('next', 'Next scene', ico('next', 22))}</div>
     <div class="pwFine">${live ? face('now', 'Your current growth', ico('home', 16) + ' Now · ' + live.grow + ' growth', 'pwNow') + '<span>Illustration</span>' : '<span>Pearward · An Orra story</span>'}${face('end', 'View the Beacon', 'Beacon ' + ico('next', 14), 'pwEnd')}</div>
    </div>
   </div>
  </div>`
    document.body.appendChild(root)
    root.showModal()
    const area = $('.pwWorld'),
      cv = $('canvas'),
      ctx = cv.getContext('2d', { alpha: false })
    const cache = new Map(),
      points = new Map()
    let raf = 0,
      start = 0,
      W = 1,
      H = 1,
      x = 0.5,
      y = 0.5,
      z = 1,
      wx = 0.5,
      wy = 0.5,
      wz = 1,
      scene = null,
      prior = null,
      last = 0,
      skyMode = 0,
      back = null,
      origin = null,
      custom = false
    const clamp = (q, l, h) => Math.max(l, Math.min(q, h)),
      mix = (a, b, t) => a + (b - a) * t
    const ena = [
      [0.438, 0.58],
      [0.296, 0.532],
      [0.251, 0.584],
      [0.489, 0.575],
      [0.524, 0.624],
      [0.501, 0.557],
      [0.533, 0.499],
      [0.518, 0.517],
      [0.515, 0.546],
    ]
    function base() {
      return Math.max(W, 1.5 * H)
    }
    function minimum() {
      return Math.min(W, 1.5 * H) / base()
    }
    function look(i, snap = false) {
      focus = i
      custom = false
      const e = ena[step],
        targets = [
          [0.5, 0.5, 1],
          [e[0], e[1], 2.78],
          [0.256, 0.623, 2.31],
          [0.556, 0.871, 2.08],
          [0.519, 0.262, 1.99],
        ]
      ;[wx, wy, wz] = targets[i]
      if (i === 0 && W / H < 1.24) wx = 0.504
      if (i === 0 && W / H > 1.64) wz = minimum()
      if (i > 0) wz *= Math.min(1, (1.7 * W) / H)
      if (snap || calm) {
        x = wx
        y = wy
        z = wz
      }
      focusBtns()
      drawSoon()
    }
    function focusBtns() {
      all('.pwLook button').forEach((b, i) => b.setAttribute('aria-pressed', i === focus && !custom))
    }
    function resize() {
      const r = area.getBoundingClientRect(),
        d = Math.min(devicePixelRatio || 1, 2, 2400 / Math.max(1, r.width))
      W = r.width
      H = r.height
      cv.width = Math.round(W * d)
      cv.height = Math.round(H * d)
      ctx.setTransform(d, 0, 0, d, 0, 0)
      back = null
      if (!custom) look(focus, true)
      else drawSoon()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(area)
    function load(id) {
      if (!cache.has(id)) {
        const im = new Image()
        if (assetRoot) im.crossOrigin = 'anonymous'
        im.src = assetRoot + views[id]
        cache.set(
          id,
          im.decode().then(() => im)
        )
        while (cache.size > 3) cache.delete(cache.keys().next().value)
      }
      return cache.get(id)
    }
    const tier = (i) => (i < 3 ? 'Hamlet' : i < 7 ? 'Town' : i === 7 ? 'City' : 'Beacon')
    function press(prefix, n) {
      all('[data-pear^="' + prefix + '"]')
        .filter((b) => /^.[0-9]$/.test(b.dataset.pear))
        .forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.pear.slice(1)) === n))
    }
    function update() {
      const [title, copy, note, light] = chapters[step],
        stage = stops.filter((n) => n <= step).pop()
      const home = live && step === current && (step < 7 || perk === live.perk)
      skyMode = weather ? weather - 1 : light
      $('.pwGrowth').textContent = live
        ? home
          ? 'Now · ' + tier(step) + ' · ' + live.grow + ' growth'
          : 'Preview · ' + tier(step) + ' at ' + steps[step] + ' growth'
        : tier(step) + ' · Growth ' + steps[step] + ' / ' + ['Sun', 'Rain', 'Dusk'][skyMode]
      $('.pwCopy h3').textContent =
        step === 7 && perk ? ['', 'The watch on the hill', 'The sun in a pear'][perk] : title
      $('.pwCopy p').textContent =
        step === 7 && perk
          ? [
              '',
              'Two towers flank the bell. From their parapets Ena can spot a sail before it reaches the strait.',
              'The smiths hang a pear inside two brass rings. At noon its shadow falls across the bell.',
            ][perk]
          : copy
      $('.pwNote').textContent =
        step >= 7 && perk ? ['', 'Citadel', 'Academy'][perk] + ' · ' + perkEffect(style, perk) : note
      $('.pwFork').hidden = step < 7
      $('.pwCycle').innerHTML =
        ico(['sky', 'sun', 'rain', 'dusk'][weather], 19) + ' ' + ['Auto', 'Sun', 'Rain', 'Dusk'][weather]
      $('.pwCycle').setAttribute(
        'aria-label',
        'Weather · ' + sky[weather] + '. Switch to ' + sky[(weather + 1) % 4]
      )
      press('p', perk)
      press('s', stage)
      press('w', weather)
      root.dataset.step = step
      root.dataset.scene = plate(steps[step], perk)
      root.dataset.weather = skyMode
      $('.pwEnd').innerHTML = step === 8 ? 'Village ' + ico('next', 14) : 'Beacon ' + ico('next', 14)
      $('.pwEnd').setAttribute('aria-label', step === 8 ? 'Return to the village' : 'View the Beacon')
      $('[data-pear=prev]').disabled = step === 0
      $('[data-pear=next]').disabled = step === 8
      $('.pwPlay').innerHTML = run
        ? ico('pause') + ' Pause'
        : step === 8
          ? ico('repeat') + ' Watch again'
          : ico('play') + ' Watch it grow'
      $('.pwPlay').setAttribute(
        'aria-label',
        run ? 'Pause journey' : step === 8 ? 'Watch again' : 'Play journey'
      )
    }
    function stop() {
      run = false
      clearTimeout(tm)
      update()
    }
    async function go(i) {
      clearTimeout(tm)
      step = clamp(i, 0, 8)
      const j = ++serial,
        key = plate(steps[step], perk)
      update()
      if (!custom && focus === 1) look(focus)
      const badge = $('.pwWait')
      try {
        const imageKey = key + (step === 8 && skyMode === 2 ? 'd' : '')
        const next = await load(imageKey)
        if (!root.open || j !== serial) return
        if (scene !== next) {
          prior = scene
          scene = next
          start = performance.now()
          back = null
        }
        badge.hidden = true
        root.dataset.lighting = imageKey
        root.dataset.ready = key
        drawSoon()
      } catch {
        if (j === serial && root.open) {
          stop()
          badge.hidden = false
          badge.textContent = 'This illustration could not load. Choose another stage.'
        }
        return
      }
      if (run)
        tm = setTimeout(
          () => {
            if (step === 8) stop()
            else go(step + 1)
          },
          step === 8 ? 1500 : 3650
        )
    }
    function view() {
      const width = base() * z,
        height = width / 1.5
      const offset = (s, d, q) => (d >= s ? clamp(s * 0.5 - d * q, s - d, 0) : (s - d) * 0.5)
      return { l: offset(W, width, x), t: offset(H, height, y), w: width, h: height }
    }
    function drawSoon() {
      if (root.open && !raf) raf = requestAnimationFrame(draw)
    }
    const fract = (v) => v - Math.floor(v),
      noise = (i) => fract(Math.sin(i * 111.41 + 4726) * 34867.321)
    function effects(t, r) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(r.l, r.t, r.w, r.h)
      ctx.clip()
      const X = (a) => r.l + a * r.w,
        Y = (a) => r.t + a * r.h
      function circle(x, y, s, c) {
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.arc(x, y, s, 0, Math.PI * 2)
        ctx.fill()
      }
      function wash(a, b, rr, c1, c2) {
        const g = ctx.createRadialGradient(a, b, 0, a, b, rr)
        g.addColorStop(0, c1)
        g.addColorStop(1, c2)
        ctx.fillStyle = g
        ctx.fillRect(a - rr, b - rr, rr * 2, rr * 2)
      }
      // Spray stays within the falls. Spindrift and distant birds run at different speeds.
      for (let i = 0; i < 23; i++) {
        const x = X(0.318 + 0.047 * noise(i)),
          d = fract(t * 0.81 + noise(100 + i)),
          y = Y(0.137 + 0.201 * d)
        ctx.fillStyle = 'rgba(235,255,255,' + 0.28 * Math.sin(d * Math.PI) + ')'
        ctx.fillRect(x, y, 0.0014 * r.w, 0.039 * r.h)
        const q = fract(t * 0.56 + noise(201 + i))
        circle(
          X(0.32 + noise(39 + i) * 0.041 + 0.004 * Math.sin(6 * q)),
          Y(0.347 - q * 0.044),
          0.0033 * r.w * q,
          'rgba(240,255,255,' + 0.77 * (1 - q) + ')'
        )
      }
      ctx.lineCap = 'round'
      for (let i = 0; i < 54; i++) {
        const v = fract(0.24 * t + noise(i * 57)),
          xx = X(noise(i * 23) + 0.012 * v),
          yy = Y(0.912 + 0.086 * noise(i * 3))
        ctx.strokeStyle = 'rgba(228,255,252,' + 0.82 * Math.sin(v * Math.PI) + ')'
        ctx.lineWidth = Math.max(0.7, r.w * 0.0011)
        ctx.beginPath()
        ctx.moveTo(xx, yy)
        ctx.lineTo(xx + 0.014 * r.w * Math.sin(v * Math.PI), yy - 0.001 * r.h)
        ctx.stroke()
      }
      if (skyMode === 1) {
        ctx.fillStyle = '#16446748'
        ctx.fillRect(0, 0, W, H)
        wash(W * 0.12, H * 0.3, W * 0.66, '#b5f2f944', '#83aeba00')
        ctx.lineWidth = Math.max(1, W * 0.00121)
        for (let i = 0; i < Math.min(280, W * 0.3); i++) {
          const v = fract(t * (0.82 + 0.54 * noise(i * 4)) + noise(i * 7)),
            x = W * noise(i * 13) - v * 121 + 60,
            y = v * H
          ctx.strokeStyle = 'rgba(209,239,255,' + (0.25 + 0.46 * noise(i)) + ')'
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x - 2.67, y + H * 0.025)
          ctx.stroke()
        }
        for (let i = 0; i < 44; i++) {
          const a = fract(t * 0.98 + noise(i)),
            px = X(noise(i * 4)),
            py = Y(0.913 + 0.086 * noise(i * 5))
          ctx.strokeStyle = 'rgba(214,255,255,' + 0.91 * (1 - a) + ')'
          ctx.beginPath()
          ctx.ellipse(px, py, a * 0.011 * r.w, a * 0.00345 * r.w, 0, 0, 2 * Math.PI)
          ctx.stroke()
        }
      } else {
        const dusk = skyMode === 2
        if (dusk && step !== 8) {
          const g = ctx.createLinearGradient(0, 0, W, H)
          g.addColorStop(0, '#e3723640')
          g.addColorStop(0.53, '#61215852')
          g.addColorStop(1, '#10245299')
          ctx.fillStyle = g
          ctx.fillRect(0, 0, W, H)
        }
        if (!dusk || step !== 8)
          wash(X(0.111), Y(0.017), r.w * 0.44, dusk ? '#ffda6087' : '#fff3b32e', '#ffdb7300')
        if (dusk) {
          const dots = [
            [0.437, 0.357],
            [0.596, 0.456],
            [0.313, 0.449],
            [0.686, 0.4],
            [0.49, 0.701],
            [0.453, 0.564],
            [0.8, 0.476],
            [0.522, 0.326],
            [0.728, 0.562],
          ]
          if (step >= 5)
            dots.push(
              [0.522, 0.236],
              [0.37, 0.465],
              [0.276, 0.469],
              [0.559, 0.462],
              [0.449, 0.541],
              [0.536, 0.582]
            )
          if (step === 8) {
            dots.splice(
              0,
              dots.length,
              [0.52, perk === 2 ? 0.119 : 0.162],
              [0.521, 0.269],
              [0.567, 0.482],
              [0.467, 0.702],
              [0.278, 0.477],
              [0.61, 0.734],
              [0.683, 0.741],
              [0.433, 0.364],
              [0.735, 0.617]
            )
            // A line of bobbing festival lanterns runs across the dark water.
            for (let i = 0; i < 22; i++) {
              const a = X(0.044 + fract(noise(i + 7) * 0.935 + 0.008 * t) * 0.91),
                b = Y(0.925 + noise(i + 235) * 0.062 + Math.sin(t * 2 + i) * 0.0027)
              wash(a, b, r.w * 0.014, '#ffb5248f', '#eb630000')
              ctx.fillStyle = '#743721'
              ctx.fillRect(a - r.w * 0.004, b, r.w * 0.008, r.w * 0.0023)
              circle(a, b - r.w * 0.002, r.w * 0.00276, '#fff594')
            }
          }
          for (let i = 0; i < dots.length; i++) {
            if (i > 1 && step < 4 && i < 7) continue
            const [a, b] = dots[i],
              u = X(a),
              v = Y(b)
            wash(u, v, (0.023 + 0.003 * Math.sin(3 * t + i)) * r.w, '#ffce48a9', '#ff812000')
          }
        }
        for (let i = 0; i < 15; i++) {
          const v = fract(t * 0.086 + noise(i * 211)),
            a = X(0.092 + noise(i * 7) * 0.63 + v * 0.112 + 0.008 * Math.sin(v * 13 + i)),
            b = Y(0.306 + noise(i * 17) * 0.134 + v * 0.361)
          ctx.save()
          ctx.translate(a, b)
          ctx.rotate(v * 9)
          ctx.fillStyle = i % 2 ? '#ffebc5cc' : '#ffcc52e3'
          ctx.beginPath()
          ctx.ellipse(0, 0, 0.003 * r.w, 0.0015 * r.w, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
      }
      if (skyMode !== 1 && step !== 8)
        for (let i = 0; i < 3; i++) {
          const d = fract(t * 0.039 + 0.061 + 0.016 * i),
            x = X(d * 1.16 - 0.08),
            y = Y(0.111 + i * 0.023 + 0.046 * Math.sin(7 * d)),
            m = 0.008 * r.w,
            dy = m * (0.46 + 0.41 * Math.sin(t * 4.2 + i))
          ctx.lineWidth = 1 + r.w * 0.001
          ctx.strokeStyle = '#fffce7e6'
          ctx.beginPath()
          ctx.moveTo(x - m, y - dy)
          ctx.quadraticCurveTo(x - m * 0.4, y - dy, x, y)
          ctx.quadraticCurveTo(x + m * 0.44, y - dy, x + m, y - dy)
          ctx.stroke()
        }
      ctx.restore()
    }
    function draw(time) {
      raf = 0
      if (!root.open || !scene || document.hidden || !W || !H) return
      if (!calm && time - last < 32) {
        drawSoon()
        return
      }
      last = time
      const k = calm ? 1 : 0.235
      x = mix(x, wx, k)
      y = mix(y, wy, k)
      z = mix(z, wz, k)
      const r = view(),
        t = calm ? 1.6 : time / 1000
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      if (r.w < W - 0.1 || r.h < H - 0.1) {
        if (!back) {
          const b = document.createElement('canvas')
          b.width = Math.max(8, W / 36)
          b.height = Math.max(8, H / 36)
          const bg = b.getContext('2d')
          bg.drawImage(scene, 0, 0, b.width, b.height)
          bg.fillStyle = '#052f3b9e'
          bg.fillRect(0, 0, b.width, b.height)
          back = b
        }
        ctx.drawImage(back, 0, 0, W, H)
      }
      if (prior && !calm && time - start < 470) {
        ctx.drawImage(prior, r.l, r.t, r.w, r.h)
        ctx.globalAlpha = clamp((time - start) / 470, 0, 1)
      } else prior = null
      ctx.drawImage(scene, r.l, r.t, r.w, r.h)
      ctx.globalAlpha = 1
      effects(t, r)
      if (!calm) drawSoon()
    }
    function anchor(c, d, px, py) {
      const r = view(),
        zz = clamp(z * c, minimum(), 4.55)
      const a = (px - r.l) / r.w,
        b = (py - r.t) / r.h
      const ww = base() * zz,
        hh = ww / 1.5
      function edge(center, fraction) {
        return fraction > 0.5 ? 0.5 : clamp(center, fraction, 1 - fraction)
      }
      z = wz = zz
      x = wx = edge(a - (px + d.x - W * 0.5) / ww, (W * 0.5) / ww)
      y = wy = edge(b - (py + d.y - H * 0.5) / hh, (H * 0.5) / hh)
      custom = true
      focusBtns()
      drawSoon()
    }
    const metrics = () => {
      const [a, b] = [...points.values()]
      return b
        ? { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, d: Math.max(6, Math.hypot(a.x - b.x, a.y - b.y)) }
        : { ...a, d: 1 }
    }
    const position = (e) => {
      const r = cv.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    cv.onpointerdown = (e) => {
      if (points.size >= 2) return
      cv.setPointerCapture(e.pointerId)
      points.set(e.pointerId, position(e))
      origin = metrics()
      if (run) stop()
    }
    cv.onpointermove = (e) => {
      if (!points.has(e.pointerId)) return
      points.set(e.pointerId, position(e))
      const next = metrics()
      anchor(next.d / origin.d, { x: next.x - origin.x, y: next.y - origin.y }, origin.x, origin.y)
      origin = next
    }
    cv.onpointerup =
      cv.onpointercancel =
      cv.onlostpointercapture =
        (e) => {
          points.delete(e.pointerId)
          origin = points.size ? metrics() : null
        }
    cv.ondblclick = (e) => {
      if (z > 1.14) look(0)
      else {
        const a = position(e)
        anchor(2.18, { x: W / 2 - a.x, y: H / 2 - a.y }, a.x, a.y)
      }
    }
    cv.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        const a = position(e)
        anchor(
          Math.exp(-clamp(e.deltaY * (e.ctrlKey ? 0.016 : 0.00197), -0.36, 0.36)),
          { x: 0, y: 0 },
          a.x,
          a.y
        )
      },
      { passive: false }
    )
    function click(k) {
      if (k === 'exit') {
        root.close()
        return
      }
      if (k === 'play') {
        if (run) {
          stop()
          return
        }
        run = true
        go(step === 8 ? 0 : step)
        return
      }
      if (k === 'cycle') {
        weather = (weather + 1) % 4
        go(step)
        return
      }
      const j = +k.slice(1)
      if (k[0] === 'w') {
        weather = j
        go(step)
        return
      }
      if (/^f[0-4]$/.test(k)) {
        const fit = j === 0 && focus === 0 && !custom && wz > minimum() + 0.05
        look(j)
        if (fit) {
          wz = minimum()
          if (calm) z = wz
          drawSoon()
        }
        return
      }
      stop()
      if (k === 'now') {
        perk = live.perk
        go(current)
        look(0)
        return
      }
      if (k === 'end') {
        go(step === 8 ? 0 : 8)
        return
      }
      if (k === 'next' || k === 'prev') {
        go(step + (k === 'next' ? 1 : -1))
        return
      }
      if (/^s[0-7]$/.test(k)) {
        go(j)
        return
      }
      if (/^p[0-2]$/.test(k)) {
        perk = j
        go(step)
        return
      }
    }
    root.onclick = (e) => {
      e.stopPropagation()
      const b = e.target.closest('[data-pear]')
      if (b) click(b.dataset.pear)
    }
    root.onkeydown = (e) => {
      e.stopPropagation()
      if (e.key === 'Escape' && single) {
        e.preventDefault()
        stop()
        look(0)
        return
      }
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        click(e.key === 'ArrowLeft' ? 'prev' : 'next')
        return
      }
      if (e.target !== cv) return
      if (e.key === ' ') {
        e.preventDefault()
        click('play')
      }
      if (e.key === 'Home') {
        e.preventDefault()
        look(0)
      }
      if (['+', '=', '-'].includes(e.key)) {
        e.preventDefault()
        anchor(e.key === '-' ? 0.82 : 1.22, { x: 0, y: 0 }, W / 2, H / 2)
      }
    }
    const visibility = () => {
      if (document.hidden) {
        if (run) stop()
      } else drawSoon()
    }
    document.addEventListener('visibilitychange', visibility)
    root.oncancel = (e) => {
      if (single) {
        e.preventDefault()
        stop()
        look(0)
      }
    }
    root.onclose = () => {
      ++serial
      clearTimeout(tm)
      cancelAnimationFrame(raf)
      observer.disconnect()
      cache.clear()
      scene = prior = back = null
      document.removeEventListener('visibilitychange', visibility)
      root.remove()
    }
    resize()
    go(step)
    cv.focus({ preventScroll: true })
  }
  return { open, sprite, isHome, plate, crop, perkEffect }
})()

export { Pearward }
