import { Score } from './music.mjs'

/* A short, dry mixed percussion kit, separate from the original string air. */
const Sound = (() => {
  let take = 0
  let mood = 'sea',
    transition
  let ctx,
    bus,
    playing,
    fx = false,
    resume = true,
    armed = false
  const pref = 'starwake.score.v1'
  try {
    const x = JSON.parse(localStorage.getItem(pref))
    fx = !!x?.fx
    if (typeof x?.music === 'boolean') resume = x.music
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(pref, JSON.stringify({ music: resume, fx }))
    } catch {}
  }
  function start() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      bus = ctx.createGain()
      bus.connect(ctx.destination)
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    armed = true
    return ctx
  }
  const stop = () => {
    clearTimeout(transition)
    playing?.()
    playing = null
  }
  function scene(next) {
    if (next === mood) return
    mood = next
    clearTimeout(transition)
    if (playing)
      transition = setTimeout(
        () => {
          if (!playing || document.hidden) return
          playing(0.55)
          playing = Score.begin(ctx, mood)
        },
        next === 'return' ? 100 : 710
      )
  }
  function change(k) {
    if (k === 'music') {
      if (playing) {
        stop()
        resume = false
      } else {
        playing = Score.begin(start(), mood)
        resume = true
      }
    }
    if (k === 'mute') {
      stop()
      resume = fx = false
    }
    if (k === 'fx') {
      fx = !fx
      if (fx) start()
    }
    if (bus) bus.gain.setTargetAtTime(fx ? 0.84 : 0, ctx.currentTime, 0.008)
    if (k === 'fx' && fx) play('study')
    save()
  }
  function play(k) {
    if (!fx || !armed || document.hidden) return
    const note = (from, to, duration, delay, volume, wave = 'sine') => {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime + 0.005 + delay
      o.type = wave
      o.frequency.setValueAtTime(from, t)
      o.frequency.exponentialRampToValueAtTime(to, t + duration)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(volume, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      o.connect(g)
      g.connect(bus)
      o.start(t)
      o.stop(t + duration + 0.015)
    }
    const dust = (freq, last, volume, delay = 0) => {
      const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * last), ctx.sampleRate),
        a = b.getChannelData(0)
      for (let j = 0; j < a.length; j++)
        a[j] = (Math.random() * 2 - 1) * volume * Math.pow(1 - j / a.length, 3)
      const o = ctx.createBufferSource(),
        f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = freq
      o.buffer = b
      o.connect(f)
      f.connect(bus)
      o.start(ctx.currentTime + delay)
    }
    const bend = [1, 1.059, 0.943, 1.025][take++ % 4]
    const impact = (when, root, vol) => {
      dust(580, 0.22, 0.35, when)
      note(root * bend, root * 0.28, 0.36, when, vol)
      note(root * 1.9, root * 0.52, 0.18, when + 0.029, vol * 0.37, 'triangle')
    }
    if (k === 'release') {
      note(746, 1750, 0.091, 0, 0.027, 'triangle')
      dust(3900, 0.12, 0.22, 0.034)
    } else if (k === 'winch') {
      for (let j = 0; j < 4; j++) note(115 + j * 50, 287 + j * 41, 0.075, j * 0.039, 0.041, 'triangle')
      dust(620, 0.24, 0.31, 0.102)
    } else if (k === 'fuse') {
      dust(1040, 0.23, 0.24)
      note(108, 67, 0.13, 0.09, 0.075)
      dust(490, 0.18, 0.38, 0.108)
    } else if (k === 'gallop') {
      for (let j of [0, 0.072, 0.113]) {
        note(189, 62, 0.08, j, 0.097)
        dust(620, 0.08, 0.32, j)
      }
    } else if (k === 'shaft' || k === 'draw' || k === 'dash') {
      dust(k === 'shaft' ? 970 : 2480, 0.14, 0.21)
      note(k === 'draw' ? 680 : 420, 117, 0.13, 0.052, 0.034, 'triangle')
    } else if (k === 'point') {
      impact(0.012, 260, 0.095)
      note(1625, 1120, 0.34, 0, 0.037, 'triangle')
    } else if (k === 'knife') {
      for (const j of [0, 0.081]) {
        dust(3760, 0.123, 0.29, j)
        note(1712 * bend, 951, 0.146, j, 0.028, 'triangle')
      }
    } else if (k === 'bow') {
      dust(3400, 0.16, 0.19)
      note(1183 * bend, 163, 0.19, 0, 0.055, 'triangle')
      note(690, 435, 0.13, 0.02, 0.025)
      impact(0.177, 198, 0.139)
      dust(1320, 0.11, 0.29, 0.193)
    } else if (k === 'sword') {
      dust(2600, 0.108, 0.24)
      dust(5800, 0.23, 0.39, 0.079)
      impact(0.092, 201, 0.16)
      for (const [j, hz] of [718, 1091, 1787, 2390].entries())
        note(hz * bend, hz * bend * 0.98, 0.54 - j * 0.08, 0.081 + j * 0.005, 0.034 - j * 0.005)
    } else if (k === 'siege') {
      dust(1350, 0.177, 0.39)
      note(413, 78, 0.19, 0, 0.064, 'triangle')
      impact(0.145, 149, 0.25)
      dust(705, 0.53, 0.49, 0.16)
      dust(2800, 0.26, 0.21, 0.29)
      for (let i = 0; i < 3; i++) note(167 + i * 52, 42, 0.27, 0.31 + 0.065 * i, 0.076, 'triangle')
    } else if (k === 'ship') {
      impact(0.013, 132, 0.208)
      dust(328, 0.53, 0.36, 0.04)
      impact(0.163, 106, 0.159)
      dust(2511, 0.412, 0.21, 0.26)
      for (let i = 0; i < 3; i++) note(254 + 93 * i, 150 + 125 * i, 0.31, 0.296 + i * 0.068, 0.049)
    } else if (k === 'water') {
      dust(2150, 0.33, 0.14)
      ;[402, 553, 451, 806].forEach((f, j) => note(f, f * 1.42, 0.18, j * 0.059, 0.048))
    } else if (k === 'go') {
      note(171, 68, 0.12, 0, 0.082, 'triangle')
      note(122, 51, 0.11, 0.109, 0.076, 'triangle')
    } else {
      const chord = {
        lift: [246, 329, 494, 740],
        chimes: [523, 784, 988, 1046],
        win: [294, 370, 440, 587, 740],
        loss: [330, 294, 220, 165],
        study: [440, 659, 880],
        work: [392, 494],
        up: [330, 415, 494, 660],
        port: [293, 370, 440],
        turn: [293, 440],
        train: [196, 294],
      }[k] || [294, 370, 494]
      chord.forEach((f, j) => note(f, f, 0.37, j * 0.098, 0.069))
    }
  }
  const park = () => {
    armed = false
    stop()
    ctx?.suspend().catch(() => {})
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) park()
  })
  window.addEventListener('pagehide', park)
  return {
    scene,
    change,
    play,
    state: () => ({ scene: mood, fx, resume, music: !!playing }),
    arm: () => {
      if (document.hidden || (!fx && !resume)) return
      try {
        if (!armed || ctx?.state === 'suspended') start()
        if (resume && !playing) playing = Score.begin(ctx, mood)
      } catch {
        // A browser may deny audio until the next user gesture.
        armed = false
      }
    },
  }
})()

export { Sound }
