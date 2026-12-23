/* "Willow Crossing" · an original 32-bar air in 6/8.
   A plucked answer to a reed call over bowed fifths. Each row gives the
   bass, broken chord and melody in eighths. A dash extends, a dot rests.
   The second half moves the answer down to the wood voice. */
const Score = (() => {
  const bpm = 59,
    beat = 60 / bpm / 3
  const chart = [
    ['D3', 'A3 D4 F#4 A4', 'F#4 - A4 B4 - -'],
    ['A2', 'E3 A3 C#4 E4', '- - . E4 F#4 E4'],
    ['B2', 'F#3 B3 D4 F#4', 'D4 - - . . .'],
    ['G2', 'D3 G3 B3 E4', '. . B3 D4 - E4'],
    ['D3', 'A3 D4 F#4 A4', 'F#4 - - A4 - F#4'],
    ['E3', 'B3 D4 G4 B4', 'E4 - - D4 - .'],
    ['G2', 'D3 B3 D4 A4', 'B3 - D4 E4 - -'],
    ['A2', 'E3 A3 D4 E4', 'C#4 - - . . .'],
    ['D3', 'A3 D4 F#4 B4', '. A4 B4 D5 - -'],
    ['C#3', 'A3 C#4 E4 A4', 'C#5 - A4 E4 - .'],
    ['B2', 'F#3 A3 D4 F#4', 'F#4 - - - . A4'],
    ['F#2', 'A3 C#4 E4 F#4', 'C#4 - E4 F#4 - -'],
    ['G2', 'D3 B3 D4 G4', '. . D4 G4 - F#4'],
    ['D3', 'A3 D4 F#4 A4', 'E4 - D4 A3 - .'],
    ['A2', 'E3 A3 C#4 E4', 'B3 - C#4 E4 - -'],
    ['D3', 'A3 D4 F#4 A4', 'D4 - - - . .'],
    ['B2', 'F#3 D4 F#4 A4', 'B3 - D4 F#4 - -'],
    ['A2', 'E3 A3 C#4 E4', '. . A3 C#4 - E4'],
    ['G2', 'D3 B3 D4 G4', 'D4 - - B3 - -'],
    ['D3', 'A3 D4 E4 F#4', 'A3 - - . . .'],
    ['E3', 'B3 E4 G4 B4', 'B3 E4 - G4 - -'],
    ['B2', 'F#3 A3 D4 F#4', 'F#4 - D4 B3 - .'],
    ['G2', 'D3 G3 B3 E4', 'D4 - - E4 - G4'],
    ['A2', 'E3 A3 C#4 F#4', 'A4 - - - . .'],
    ['D3', 'A3 D4 F#4 A4', 'F#4 - A4 B4 - D5'],
    ['A2', 'E3 A3 C#4 E4', 'C#5 - - A4 - .'],
    ['B2', 'F#3 A3 D4 F#4', '. D4 F#4 A4 - F#4'],
    ['G2', 'D3 B3 E4 G4', 'E4 - - D4 - .'],
    ['E3', 'B3 D4 G4 B4', 'B3 - D4 E4 G4 -'],
    ['A2', 'E3 A3 C#4 E4', 'E4 - C#4 B3 - A3'],
    ['D3', 'A3 D4 F#4 A4', 'D4 - - - . .'],
    ['A2', 'E3 A3 D4 E4', '. . . . . .'],
  ]
  const patterns = [
    [0, 1, null, 2, 1, null],
    [0, null, 2, 3, null, 1],
    [0, 1, 2, null, 3, null],
    [0, null, 1, 2, null, null],
  ]
  function pitch(note) {
    const m = note.match(/^([A-G])(#?)(\d)$/),
      n = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + Number(!!m[2]) + 12 * (Number(m[3]) + 1)
    return 440 * Math.pow(2, (n - 69) / 12)
  }
  const events = [],
    period = chart.length * 6 * beat
  function note(instrument, p, start, length, level, pan) {
    events.push({ instrument, hz: pitch(p), at: start * beat, len: length * beat, level, pan })
  }
  chart.forEach(([bass, chord, air], bar) => {
    const offset = bar * 6,
      c = chord.split(' '),
      tune = air.split(' '),
      section = Math.floor(bar / 8)
    if (bar !== 31) note('bow', bass, offset, 5.4, 0.045, -0.11)
    if (bar % 4 !== 3) note('bow', c[0], offset + 0.14, 4.8, 0.015, 0.17)
    const pick = patterns[(bar + section) % 4]
    for (let j = 0; j < 6; j++) {
      if (pick[j] === null || (bar === 31 && j !== 2) || (bar === 15 && j > 2)) continue
      note(
        'harp',
        c[pick[j]],
        offset + j + (j === 1 ? 0.042 : j === 4 ? 0.033 : 0),
        j % 3 === 0 ? 4.5 : 3.1,
        (j === 0 ? 0.049 : j === 3 ? 0.041 : 0.029) * (section === 2 ? 0.73 : 1),
        j % 3 === 0 ? -0.29 : 0.23
      )
    }
    for (let j = 0; j < tune.length; j++) {
      const n = tune[j]
      if (n === '.' || n === '-') continue
      let count = 1
      while (tune[j + count] === '-') count++
      if (j + count === 6 && chart[bar + 1]?.[2].startsWith('- -')) count += 2
      note(
        section === 2 ? 'wood' : 'reed',
        n,
        offset + j + 0.045,
        count * 0.96,
        count > 1 ? 0.041 : 0.033,
        0.12
      )
    }
    if ([9, 11, 13, 17, 19, 21, 25, 27, 29].includes(bar)) {
      note('harp', c[3], offset + 4.56, 4.25, 0.023, -0.38)
      note('wood', c[1], offset + 0.35, 2.5, 0.019, -0.28)
    }
  })
  // A second player answers the reed in the gaps. The last phrase thins to a single harp.
  for (const [n, run] of [
    [3, ['A4', 'E4', 'C#4']],
    [7, ['E4', 'A4', 'C#5']],
    [11, ['F#4', 'D4', 'A3']],
    [19, ['B3', 'E4', 'G4']],
    [27, ['A4', 'F#4', 'D4']],
  ])
    run.forEach((p, i) => note('harp', p, n * 6 + 3.25 + i * 0.76, 2.2, 0.03, -0.44))
  events.sort((a, b) => a.at - b.at)
  // A small room made of two quiet early reflections. No recorded material.
  function rack(ctx, output) {
    const dry = ctx.createGain()
    dry.gain.value = 0.68
    dry.connect(output)
    for (const [delay, pan, level] of [
      [0.173, -0.6, 0.15],
      [0.327, 0.48, 0.11],
      [0.559, -0.2, 0.055],
    ]) {
      const echo = ctx.createDelay(),
        color = ctx.createBiquadFilter(),
        g = ctx.createGain(),
        side = ctx.createStereoPanner()
      echo.delayTime.value = delay
      g.gain.value = level
      color.frequency.value = 1400
      side.pan.value = pan
      dry.connect(echo)
      echo.connect(color)
      color.connect(g)
      g.connect(side)
      side.connect(output)
    }
    const waves = {}
    for (const [k, h] of Object.entries({
      horn: [1, 0.65, 0.42, 0.19, 0.11, 0.09, 0.07, 0.045, 0.017],
      bow: [1, 0.25, 0.19, 0.048, 0.033, 0.014],
      harp: [1, 0.34, 0.21, 0.15, 0.045, 0.037, 0.01, 0.009],
      reed: [1, 0.042, 0.083, 0.012, 0.009],
      wood: [1, 0.28, 0.15, 0.09, 0.031],
    })) {
      waves[k] = ctx.createPeriodicWave(new Float32Array(h.length + 1), Float32Array.from([0, ...h]))
    }
    function emit(e, t) {
      const { hz, len, level, instrument: k } = e,
        o = ctx.createOscillator(),
        env = ctx.createGain(),
        pan = ctx.createStereoPanner()
      pan.pan.value = e.pan
      if (k === 'drum') {
        o.type = 'sine'
        o.frequency.setValueAtTime(hz * 2.6, t)
        o.frequency.exponentialRampToValueAtTime(hz, t + 0.065)
        env.gain.setValueAtTime(0.00001, t)
        env.gain.exponentialRampToValueAtTime(level, t + 0.009)
        env.gain.exponentialRampToValueAtTime(0.00001, t + len)
        o.connect(env)
        env.connect(pan)
        pan.connect(dry)
        o.start(t)
        o.stop(t + len + 0.03)
        return
      }
      o.setPeriodicWave(waves[k])
      const pluck = k === 'harp',
        low = k === 'bow',
        rise = pluck ? 0.013 : low ? 0.32 : Math.min(len * 0.4, 0.107),
        tail = pluck ? 0.38 : low ? 0.53 : 0.23
      o.frequency.setValueAtTime(hz * (pluck ? 1.003 : 0.998), t)
      o.frequency.exponentialRampToValueAtTime(hz, t + rise)
      if (!pluck) o.frequency.linearRampToValueAtTime(hz * (low ? 1.0007 : 0.9987), t + len)
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(level, t + rise)
      if (pluck) env.gain.exponentialRampToValueAtTime(level * 0.035, t + len)
      else env.gain.linearRampToValueAtTime(level * 0.72, t + len * 0.89)
      env.gain.exponentialRampToValueAtTime(0.00003, t + len + tail)
      env.gain.linearRampToValueAtTime(0, t + len + tail + 0.03)
      o.connect(env)
      env.connect(pan)
      pan.connect(dry)
      o.start(t)
      o.stop(t + len + tail + 0.04)
    }
    return emit
  }
  // New cues share timbres and a tonic, but have independent melodies and meters.
  const titles = {
    sea: 'Willow Crossing',
    harbor: 'The Bell Market',
    battle: 'The Oars Strike Twice',
    return: 'Home Fires',
  }
  const cues = { sea: { events, period } }
  function write(scene, step, bars) {
    const notes = [],
      pulse = scene === 'battle',
      close = scene === 'return'
    for (let variation = 0; variation < 2; variation++)
      bars.forEach(([bass, chord, tune], i) => {
        const t = (variation * bars.length + i) * 8,
          h = chord.split(' ')
        function add(instrument, p, n, l, level, pan) {
          notes.push({ instrument, hz: pitch(p), at: (t + n) * step, len: l * step, level, pan })
        }
        add('bow', bass, 0, close ? 7 : 3.7, 0.044, -0.19)
        if (!close) add('bow', pulse ? bass : h[0], 4, 3.5, 0.032, 0.15)
        for (const [m, j] of pulse
          ? [
              [0, 0],
              [1, 0],
              [3, 1],
              [4, 0],
              [6, 2],
              [7, 0],
            ]
          : close
            ? [
                [0, 0],
                [1, 1],
                [2, 2],
                [4, 3],
              ]
            : [
                [0, 0],
                [1.5, 1],
                [2, 2],
                [3.5, 3],
                [5, 1],
                [6, 2],
              ]) {
          if (variation && m === 3.5) continue
          add(
            pulse && m % 4 === 0 ? 'wood' : 'harp',
            h[j],
            m,
            pulse ? 1.45 : 3.2,
            pulse ? 0.036 : 0.032,
            j % 2 ? 0.3 : -0.3
          )
        }
        if (pulse) {
          for (const [j, n, l] of [
            [0, 'B1', 0.104],
            [1.5, 'F#2', 0.038],
            [3, 'D2', 0.061],
            [4, 'B1', 0.096],
            [6.5, 'F#2', 0.036],
          ])
            add('drum', n, j, 1.22, l, j > 3 ? 0.16 : -0.18)
          if (i % 2 === 0)
            for (const [ix, n] of [h[1], h[3], h[2]].entries())
              add('horn', n, ix * 1.5 + 0.09, ix === 2 ? 3 : 1.32, 0.029, -0.22)
          if (variation && i % 2)
            for (let k = 0; k < 3; k++) add('drum', 'A2', 6.8 + k * 0.38, 0.67, 0.025 + 0.011 * k, 0.25)
        } else if (!close && i % 2 === 1)
          for (let k = 0; k < 3; k++) add('harp', h[3 - k], 4.4 + k * 0.78, 2.1, 0.024, -0.43)
        const air = tune.split(' ')
        air.forEach((n, j) => {
          if (n === '.' || n === '-') return
          let count = 1
          while (air[j + count] === '-') count++
          add(pulse || variation ? 'wood' : 'reed', n, j + 0.05, count * 0.94, 0.036, 0.05)
        })
        if (variation && i % 2 === 0) add('reed', h[2], 4.04, 2.45, 0.016, -0.27)
      })
    cues[scene] = { events: notes.sort((a, b) => a.at - b.at), period: bars.length * 16 * step }
  }
  write('harbor', 0.32, [
    ['G2', 'D3 G3 B3 D4', 'B3 - D4 . G4 - A4 B4'],
    ['D3', 'A3 D4 F#4 A4', 'A4 - - . F#4 E4 D4 -'],
    ['E3', 'B3 E4 G4 B4', 'G4 - E4 - . D4 B3 -'],
    ['A2', 'E3 A3 C#4 E4', 'C#4 - . E4 F#4 - E4 -'],
    ['B2', 'F#3 B3 D4 F#4', 'D4 F#4 A4 - B4 - - .'],
    ['G2', 'G3 B3 D4 G4', 'G4 - D4 E4 B3 - - .'],
    ['A2', 'A3 C#4 E4 G4', 'E4 - A4 - G4 E4 C#4 -'],
    ['D3', 'A3 D4 F#4 A4', 'D4 - - - . . . .'],
  ])
  write('battle', 0.206, [
    ['B2', 'B2 F#3 B3 D4', 'B3 - . B3 D4 - C#4 .'],
    ['B2', 'B2 D3 F#3 B3', 'B3 - - F#3 . . B3 .'],
    ['G2', 'G2 D3 B3 D4', 'D4 - B3 . G3 - D4 .'],
    ['A2', 'A2 E3 A3 C#4', 'C#4 . . A3 E4 - - .'],
    ['B2', 'B2 F#3 B3 D4', 'F#4 - . D4 B3 - D4 .'],
    ['E3', 'E3 B3 D4 G4', 'G4 - F#4 . E4 - B3 .'],
    ['G2', 'G2 D3 B3 D4', 'D4 E4 F#4 - G4 - D4 .'],
    ['F#2', 'F#2 C#3 F#3 A3', 'C#4 . C#4 . F#3 - . .'],
  ])
  write('return', 0.467, [
    ['D3', 'A3 D4 F#4 A4', 'F#4 - - . E4 - D4 -'],
    ['B2', 'F#3 B3 D4 F#4', 'B3 - - - . . D4 -'],
    ['G2', 'D3 G3 B3 D4', 'G4 - - F#4 E4 - B3 -'],
    ['D3', 'A3 D4 F#4 A4', 'D4 - - - - . . .'],
  ])
  function begin(ctx, key = 'sea') {
    const { events, period } = cues[key]
    const out = ctx.createGain(),
      emit = rack(ctx, out),
      start = ctx.currentTime + 0.04
    out.connect(ctx.destination)
    out.gain.setValueAtTime(0, ctx.currentTime)
    out.gain.linearRampToValueAtTime(1, start + 0.54)
    let barStart = start,
      index = 0,
      timer,
      stopped = false
    function queue() {
      if (stopped) return
      const now = ctx.currentTime
      if (barStart + period < now) barStart += Math.floor((now - barStart) / period) * period
      while (barStart + events[index].at < now + 1.4) {
        const e = events[index++],
          time = barStart + e.at
        if (time >= now - 0.015) emit(e, time)
        if (index === events.length) {
          index = 0
          barStart += period
        }
      }
      timer = setTimeout(queue, 350)
    }
    queue()
    return (fade = 0.14) => {
      if (stopped) return
      stopped = true
      clearTimeout(timer)
      const now = ctx.currentTime,
        level = out.gain.value
      out.gain.cancelScheduledValues(now)
      out.gain.setValueAtTime(level, now)
      out.gain.linearRampToValueAtTime(0, now + fade)
      setTimeout(() => out.disconnect(), fade * 1000 + 50)
    }
  }
  return { begin, rack, events, period, beat, cues, titles }
})()

export { Score }
