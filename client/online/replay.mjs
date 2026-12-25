import { Sound } from '../audio/effects.mjs'
import { $, G, P } from '../runtime/core.mjs'
import { Stands } from './spectator.mjs'

import { PlanDesk } from './review.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { over } from '../runtime/selectors.mjs'
import { paint, rect } from '../map/camera.mjs'
import { close } from '../ui/dialogs.mjs'
import { watching } from '../runtime/mode.mjs'
import { score } from '../objectives/score.mjs'

/** @type {typeof import("../table.mjs").Table} */
let Table
export function bindOnlineReplay(ports) {
  ;({ Table } = ports)
}

// Reuse the game painter and the actor's real path. The movie never executes
// an order or borrows a hidden unit from the final board.
const Film = (() => {
  let dialog,
    report,
    view,
    scene,
    index,
    playing = false,
    speed = 1,
    chosenRate = false,
    progress,
    changed,
    last,
    automatic = false,
    frameId
  function construct() {
    dialog = document.createElement('dialog')
    dialog.id = 'roundFilm'
    dialog.setAttribute('aria-label', 'Visible moves from the last round')
    dialog.innerHTML = `<div class="filmTop"><b id="filmRound"></b><span id="filmTimer"></span><button data-film="exit">Skip</button></div>
   <div id="filmHalo" aria-hidden="true"></div>
   <div id="filmDesk"><progress id="filmTrack" aria-label="Round progress"></progress>
   <small id="filmStep"></small><strong id="filmLabel" aria-live="polite"></strong>
   <div class="filmKeys"><button data-film="back" aria-label="Previous event">‹</button><button data-film="play" class="main"></button><button data-film="next" aria-label="Next event">›</button><button data-film="rate">1×</button></div></div>`
    document.body.append(dialog)
    dialog.oncancel = (e) => {
      e.preventDefault()
      stop(true)
    }
    dialog.onclick = (e) => {
      const key = e.target.closest('button')?.dataset.film
      if (!key) return
      e.stopPropagation()
      if (key === 'exit') return stop(true)
      if (key === 'rate') {
        chosenRate = true
        speed = speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 0.5 : 1
        showRate()
        return
      }
      if (key === 'play') {
        if (playing) {
          playing = false
          cancelAnimationFrame(frameId)
          render()
          return
        }
        if (index === report.events.length - 1 && changed) seek(0, false)
        playing = true
        last = performance.now()
        render()
        frameId = requestAnimationFrame(run)
        return
      }
      cancelAnimationFrame(frameId)
      playing = false
      seek(index + (key === 'next' ? 1 : -1), true)
    }
  }
  function showRate() {
    const btn = keyEl('rate')
    btn.textContent = speed + '×'
    btn.setAttribute('aria-label', 'Playback speed ' + speed + '×. Tap to change speed.')
  }
  const keyEl = (k) => dialog.querySelector('[data-film="' + k + '"]')
  function apply(d) {
    for (const key of ['towns', 'units', 'works', 'taken'])
      if (d[key]) {
        for (const [i, value] of Object.entries(d[key]))
          if (value === null) delete view[key][i]
          else view[key][i] = value
      }
    for (const key of ['met', 'learned', 'extra']) if (d[key] != null) view[key] = d[key]
    if (d.mask) view.seen = d.mask
    if (d.add) view.seen.push(...d.add)
  }
  function prepare() {
    const seen = []
    for (const i of view.seen) seen[i] = 1
    const h = {
      ...session.game.sides[session.player],
      seen,
      met: view.met,
      reports: view.towns,
      learned: view.learned,
      extra: view.extra,
      dead: false,
    }
    const past = session.game.chart
      ? {
          chart: {
            ...session.game.chart,
            player: null,
            options: null,
            terrain: session.game.chart.terrain.map((tile, i) => (seen[i] ? tile : null)),
            homes: session.game.chart.homes.map((i) => (seen[i] ? i : -1)),
          },
        }
      : {}
    const boardState = {
      ...session.game,
      ...past,
      ...(report.neutral ? { broadcastMask: view.seen } : {}),
      winner: null,
      round: report.round,
      turn: session.player,
      units: Object.values(view.units),
      towns: Object.values(view.towns),
      sides: session.game.sides.map((b, i) => (i === session.player ? h : b)),
      works: view.works,
      taken: view.taken,
      volleys: [],
      fires: {},
    }
    const event = report.events[index],
      a = session.world.C[event.from ?? event.at],
      b = session.world.C[event.at]
    const z = Math.max(
      0.48,
      Math.min(1.18, v.width / (Math.abs(a.X - b.X) + 165), v.height / (Math.abs(a.Y - b.Y) + 190))
    )
    scene = {
      ...v,
      s: boardState,
      cam: { x: (a.X + b.X) / 2, y: (a.Y + b.Y) / 2 - 14, z },
      sel: event.at,
      opts: [],
      mode: 'land',
      busy: true,
      aim: null,
      fx: null,
      study: null,
      target: null,
      motion: null,
      cursor: null,
      arrival: null,
    }
    P.prepare(boardState, session.player, false)
    const actor = G.unit(boardState, event.from)
    if (!changed && !v.still && actor && (event.k === 'hit' || event.path?.length)) {
      const m = P.actor(boardState, event.from, actor),
        targetUnit = G.unit(boardState, event.at),
        dest = targetUnit && P.actor(boardState, event.at, targetUnit)
      const goal = dest ? { x: dest.x, y: dest.y - 29 * dest.k } : { x: b.X, y: b.Y - 17 }
      const hit = event.k === 'hit',
        role = G.kind(boardState, actor)
      scene.motion = {
        id: actor.id,
        key: m.key,
        k: m.k,
        path: hit
          ? [m, goal]
          : [m, ...event.path.map((i) => ({ x: session.world.C[i].X, y: session.world.C[i].Y + 26 }))],
        fight: hit ? { source: m, target: goal, role, fire: event.fire } : null,
        duration: 550,
        time: performance.now(),
        clan: hit ? null : G.clan(boardState, actor.p),
        mount: role === 0,
        wet: G.isShip(boardState, actor),
      }
      if (playing && hit)
        Sound.play(
          ['gallop', 'draw', 'release', 'fuse', 'draw', 'shaft', 'winch', 'dash', 'shaft', 'fuse'][role]
        )
    }
  }
  function draw() {
    if (!dialog?.open || !scene) return
    if (scene.width !== v.width || scene.height !== v.height || scene.dpr !== v.dpr) prepare()
    const t = performance.now()
    if (scene.motion) scene.motion.time = t - progress
    P.draw(scene)
    const b = session.world.C[report.events[index].at],
      r = rect(),
      cam = scene.cam
    const halo = $('filmHalo')
    halo.style.left = r.x + v.width / 2 + (b.X - cam.x) * cam.z + 'px'
    halo.style.top = r.y + v.height / 2 + (b.Y - cam.y) * cam.z + 'px'
    halo.style.width = halo.style.height = Math.round(89 * cam.z) + 'px'
    $('filmDesk').style.minHeight = Math.max(128, innerHeight - (r.y + v.height)) + 'px'
  }
  function render() {
    const n = report.events.length,
      e = report.events[index]
    $('filmRound').textContent = 'Round ' + report.round + (report.neutral ? ' · Delayed' : ' replay')
    $('filmLabel').textContent = e.text
    $('filmStep').textContent = 'Visible move ' + (index + 1) + ' of ' + n
    $('filmTrack').max = n
    $('filmTrack').value = index + 1
    keyEl('back').disabled = index === 0
    keyEl('next').disabled = index === n - 1
    keyEl('play').textContent = playing ? 'Pause' : index === n - 1 && changed ? 'Replay' : 'Play'
    keyEl('exit').textContent = Stands.active
      ? 'Back'
      : automatic && !Stands.active && !over()
        ? 'Results'
        : playing
          ? 'Skip'
          : 'Done'
    dialog.dataset.event = e.k
    dialog.dataset.motion = scene.motion ? 'on' : 'off'
    draw()
  }
  function seek(i, after) {
    index = Math.min(report.events.length - 1, Math.max(0, i))
    changed = after
    view = structuredClone(report.opening)
    for (let j = 0; j < index + Number(after); j++) apply(report.events[j].diff)
    progress = after ? 560 : 0
    prepare()
    render()
  }
  function run(now) {
    if (!playing || !dialog.open) return
    if (!document.hidden) progress += Math.min(80, Math.max(0, now - last)) * speed
    last = now
    if (progress >= 550 && !changed) {
      apply(report.events[index].diff)
      changed = true
      prepare()
      render()
    } else if (progress >= 1100) {
      if (index === report.events.length - 1) {
        if (Stands.active && Stands.hasNext) {
          stop(false)
          return Stands.advance()
        }
        if (automatic) return stop(true)
        playing = false
        render()
        return
      }
      index++
      progress = 0
      changed = false
      prepare()
      render()
    } else if (scene.motion) draw()
    frameId = requestAnimationFrame(run)
  }
  function start(auto = false, jump = null) {
    if (!session.room?.report?.events?.length || !session.room.report.opening || v.busy) return
    if (!dialog) construct()
    close()
    $('toast').hidden = true
    report = session.room.report
    automatic = auto || jump !== null
    playing = jump === null && !v.still
    if (!chosenRate) {
      speed = auto && report.events.length > 12 ? 2 : 1
      showRate()
    }
    document.body.classList.add('watchRound')
    dialog.showModal()
    seek(jump ?? 0, !playing)
    last = performance.now()
    Table.draw()
    if (playing) frameId = requestAnimationFrame(run)
  }
  function stop(result) {
    if (!dialog?.open) return
    playing = false
    cancelAnimationFrame(frameId)
    dialog.close()
    document.body.classList.remove('watchRound')
    scene = view = report = null
    if (Stands.active) {
      if (result) Stands.hub()
      return
    }
    P.prepare(session.game, session.player, watching())
    paint()
    Table.draw()
    if (result && automatic) {
      if (over()) score()
      else PlanDesk.result()
    }
  }
  return {
    get active() {
      return !!dialog?.open
    },
    draw,
    start,
    stop,
  }
})()

export { Film }
