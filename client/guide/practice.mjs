import { questions } from '../research/effects.mjs'
import { Sound } from '../audio/effects.mjs'
import { Scouting } from '../setup/scouting.mjs'
import { $, G, panel } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn } from '../ui/components.mjs'
import { paint, rect } from '../map/camera.mjs'
import { close } from '../ui/dialogs.mjs'
import { clearLesson } from './unlocks.mjs'
import { sync } from '../runtime/selection.mjs'
import { tap } from '../map/tap.mjs'
import { lobby } from '../setup/options.mjs'
import { canAct, watching } from '../runtime/mode.mjs'
import { op } from '../runtime/dispatch.mjs'

// A lesson uses real orders, saved as a short legal replay. Keep the player's
// campaign in memory, including undo and camera. Practice never calls save.

const voyageOrders = [
  ['go', 106, 107, 0],
  ['build', 107, 107, 1],
  ['gather', 88, 88, 0],
  ['train', 105, 105, 1],
  ['study', -1, -1, 3],
  [],
  ['gather', 131, 131, 0],
  ['gather', 114, 114, 0],
  ['train', 115, 115, 1],
  [],
  ['study', -1, -1, 0],
  ['build', 88, 88, 1],
  ['go', 107, 110, 0],
  ['go', 105, 104, 0],
  ['gather', 104, 104, 0],
  [],
  ['study', -1, -1, 5],
  ['build', 131, 131, 1],
  ['go', 114, 112, 0],
  ['go', 115, 81, 0],
  [],
  ['go', 88, 72, 0],
  ['gather', 72, 72, 0],
  ['go', 110, 90, 0],
  ['port', 104, 104, 0],
  [],
  ['study', -1, -1, 0],
  ['go', 131, 132, 0],
  ['go', 112, 110, 0],
  ['go', 81, 62, 0],
  [],
  ['study', -1, -1, 18],
  ['go', 72, 55, 0],
  ['gather', 55, 55, 0],
  ['go', 90, 126, 0],
  ['go', 104, 68, 0],
  [],
  ['study', -1, -1, 17],
  ['go', 132, 116, 0],
  ['gather', 116, 116, 0],
  ['hit', 110, 126, 0],
  ['go', 62, 60, 0],
  [],
  ['go', 55, 38, 0],
  ['gather', 38, 38, 0],
  ['hit', 126, 110, 0],
  ['promote', 126, 126, 2],
  ['go', 68, 17, 0],
  ['train', 105, 105, 4],
  [],
  ['promote', 110, 110, 2],
  ['hit', 110, 126, 0],
  ['go', 60, 93, 0],
  ['train', 115, 115, 1],
  [],
  ['study', -1, -1, 6],
  ['go', 38, 54, 0],
  ['gather', 54, 54, 0],
  ['perk', 105, 105, 2],
  ['hit', 126, 110, 0],
  ['promote', 126, 126, 1],
  ['go', 17, 3, 0],
  ['train', 105, 104, 3],
  [],
  ['study', -1, -1, 25],
  ['promote', 110, 110, 2],
  ['hit', 110, 126, 0],
  ['go', 93, 111, 0],
  ['promote', 115, 115, 2],
  ['perk', 115, 115, 1],
  [],
  ['study', -1, -1, 26],
]
function portOfCall(n) {
  const z = Scouting.configure(G.start(44, 0, 0, 2, 2, 0, { mode: 'solo', style: 'dominion', rival: 1 }))
  for (const [k, i, j, v] of voyageOrders.slice(0, n)) {
    if (!k) {
      G.end(z)
      continue
    }
    const order = G.legal(z, { k, i, j, v })
    if (!order || !G.execute(z, order)) throw Error('Lesson replay no longer legal')
  }
  return z
}
const lessons = [
  // Target, instruction, rationale, optional position or resulting order.
  [106, 'Pick the Rider', 'Tap the mounted figure in the ring. The marks around it show where it can move.'],
  [
    107,
    'Move one tile',
    'Tap the marked meadow. A footprint keeps an action. A longer numbered move usually uses it.',
    0,
    'go',
  ],
  [
    'act:build:1',
    'Build a farm',
    'Pay 2 Logs now. Get 1 Food at the start of each turn. Take gives food just once.',
    0,
    'build',
  ],
  [88, 'Pick the Steward', 'Your farm will keep paying. Select the other crew in the orchard.'],
  [
    'act:gather:0',
    'Take 7 Food',
    'The Steward can take food now. Gathering here adds 2 growth to Pearward.',
    0,
    'gather',
  ],
  [105, 'Open Pearward', 'Your village just grew into a town. Tap its buildings to train a soldier.'],
  [
    'train',
    'Choose Train',
    'Soldiers come from towns. Food feeds them, Logs equip them and Ore makes armour.',
  ],
  [
    'hire:1',
    'Train a Guard',
    'Spend 4 Food, 2 Logs and 1 Ore. The new Guard can move next round.',
    0,
    'train',
  ],
  ['research', 'Open Research', 'Your crews have acted. Spend your 3 Insight before ending the turn.'],
  [
    'exploreGoal',
    'Choose Explore',
    'You want your Rider to travel farther. Look for a way through the trees.',
  ],
  ['node:3', 'Find Trails', 'Choose Trails to see how far your Rider can travel and what it costs.'],
  [
    'study:3',
    'Learn Trails',
    'Spend 3 Insight. Your Rider can now cross groves and move up to 3 tiles.',
    0,
    'study',
  ],
  [
    'end',
    'Now end your turn',
    'The bot waits for you. End turn lets it play. Then your Guard wakes up and the farm pays you.',
  ],
  [107, 'Round 2  ·  Pick the Rider', 'The farm delivered 1 Food. Select your Rider to test its new reach.'],
  [
    110,
    'Ride three tiles',
    'This longer ride uses the whole turn. You won’t be able to strike when you arrive.',
    0,
    'go',
  ],
  [
    'advanceLesson',
    'The Rider has stopped',
    'Next, try a shorter move near a rival. We’ll jump ahead to round 3.',
    21,
  ],
  [110, 'Select your Rider', 'Your rival is two tiles away. Move one tile to get within striking distance.'],
  [
    111,
    'Move next to the rival',
    'One step keeps your attack. Moving close won’t start a fight on its own.',
    0,
    'go',
  ],
  [
    112,
    'Tap the rival to aim',
    'Check both health totals before you strike. Tapping a target only previews the fight.',
  ],
  [
    'strike',
    'Strike once',
    'The rival loses 2 health. You lose 1 to retaliation. This spends your action.',
    0,
    'hit',
  ],
  [
    'advanceLesson',
    'The rival fought back',
    'Your Rider can attack again next turn. Now try founding a settlement in round 7.',
    71,
  ],
  [54, 'Select the Steward', 'An unclaimed village is one step away. Bring a crew onto it to settle.'],
  [53, 'Enter Wrenstead', 'Tap the village. One step leaves the Steward ready to settle here.', 0, 'go'],
  [
    'act:settle:0',
    'Settle Wrenstead',
    'Pay 2 Food and 1 Log. Seedkeepers gives you a Town. Expanding raises research costs.',
    0,
    'settle',
  ],
  [
    'advanceLesson',
    'Wrenstead is yours',
    'Try another use for that last Log. Replay the same round with research in place.',
    72,
  ],
  [
    126,
    'Select the Rider',
    'This Rider is in friendly territory with a free action and the research it needs.',
  ],
  ['guild:0', 'Open Evolve', 'The number counts upgrades you can afford now. Choose one permanent path.'],
  [
    'act:evolve:40',
    'Evolve into a Pack rider',
    'Pay 4 Food and 1 Log. This Rider heals at turn end and can settle for less Food.',
    0,
    'evolve',
  ],
  [
    'leaveLesson',
    'Your next move is yours',
    'Take the last rival capital to win Domination. Tap Next for a ready crew. End turn when you’re done.',
  ],
]
function learnStart() {
  if (session.room || v.busy || session.tutorial || panel.dataset.kind === 'veil') return
  const lobbyOpen = panel.open && panel.dataset.kind === 'lobby'
  const prev = {
    s: session.game,
    w: session.world,
    me: session.player,
    history: session.history,
    notes: session.notes,
    parked: session.parked,
    routes: session.routes,
    pins: session.pins,
    swift: session.swift,
    previewMoves: session.previewMoves,
    focusTech: session.focusTech,
    lessonView: session.lessonView,
    lessonDismissed: session.lessonDismissed,
    observed: session.observed,
    hasGame: session.hasGame,
    previewCam: session.previewCam,
    view: { ...v, cam: { ...v.cam } },
    lobbyOpen,
  }
  if (!lobbyOpen && (!canAct() || watching() || session.game.mode !== 'solo')) return
  session.tutorial = { step: 0, prev, locked: false }
  document.body.classList.add('learning')
  const guide = document.createElement('section')
  guide.id = 'practiceGuide'
  guide.setAttribute('aria-live', 'polite')
  const ring = document.createElement('button')
  ring.id = 'practiceTarget'
  ring.dataset.op = 'practiceTarget'
  document.body.append(guide, ring)
  learnAt(0)
}
function learnAt(n) {
  close()
  clearLesson()
  v.aim = v.target = v.fx = v.motion = v.arrival = v.cursor = null
  session.game = portOfCall(n)
  session.player = 0
  session.world = G.W(session.game)
  session.history = []
  session.notes = []
  session.parked = []
  session.routes = {}
  session.pins = {}
  session.swift = session.previewMoves = false
  v.mode = 'town'
  v.sel = session.world.homes[0]
  v.cam = { x: session.world.C[v.sel].X, y: session.world.C[v.sel].Y, z: 1 }
  v.busy = false
  sync()
  learnShow()
}
function learnExit() {
  if (!session.tutorial || session.tutorial.locked) return
  const t = session.tutorial.prev
  if (location.hash === '#learn') {
    try {
      window.history.replaceState(null, '', '#local')
    } catch {}
  }
  close()
  $('practiceGuide').remove()
  $('practiceTarget').remove()
  document.querySelectorAll('.teachThis').forEach((b) => b.classList.remove('teachThis'))
  document.body.classList.remove('learning')
  ;({
    s: session.game,
    w: session.world,
    me: session.player,
    history: session.history,
    notes: session.notes,
    parked: session.parked,
    routes: session.routes,
    pins: session.pins,
    swift: session.swift,
    previewMoves: session.previewMoves,
    focusTech: session.focusTech,
    lessonView: session.lessonView,
    lessonDismissed: session.lessonDismissed,
    observed: session.observed,
    hasGame: session.hasGame,
    previewCam: session.previewCam,
  } = t)
  Object.assign(v, t.view)
  session.tutorial = null
  $('toast').hidden = true
  sync()
  if (t.lobbyOpen) lobby(session.draft)
}
function learnLocate() {
  if (!session.tutorial) return
  const ring = $('practiceTarget'),
    i = lessons[session.tutorial.step][0]
  if (typeof i !== 'number' || ring.hidden) return
  const c = session.world.C[i],
    r = rect()
  ring.style.left = r.left + v.width * 0.5 + (c.X - v.cam.x) * v.cam.z + 'px'
  ring.style.top = r.top + v.height * 0.5 + (c.Y - v.cam.y) * v.cam.z + 'px'
}
function learnFrame(i) {
  // Hold the camera across a choice so the piece and destination have
  // distinct positions. The lesson moves to a new district only between tasks.
  const n = session.tutorial.step,
    anchor =
      n < 13 ? [450, 480] : n < 16 ? [700, 505] : n < 20 ? [950, 505] : n < 25 ? [350, 277] : [800, 581]
  const c = { X: anchor[0], Y: anchor[1] },
    r = rect(),
    top = $('practiceGuide').getBoundingClientRect().bottom + 12
  const bottom = v.wide ? r.bottom : Math.min($('deck').getBoundingClientRect().top, r.bottom)
  const z = Math.min(1.03, v.width / (n === 13 || n === 14 ? 421 : 379), Math.max(0.7, (bottom - top) / 245))
  const mid = r.left + (v.wide ? Math.max(195, (v.width - 360) / 2) : v.width / 2)
  const cy = top + (bottom - top) * 0.55
  v.cam = { x: c.X - (mid - r.left - v.width / 2) / z, y: c.Y - (cy - r.top - v.height / 2) / z, z }
  paint()
}
function learnShow() {
  const [key, what, why] = lessons[session.tutorial.step]
  const guide = $('practiceGuide'),
    ring = $('practiceTarget'),
    num = session.tutorial.step
  const page = num < 6 ? 1 : num < 13 ? 2 : num < 21 ? 3 : num < 25 ? 4 : 5
  const manual = key === 'advanceLesson' || key === 'leaveLesson',
    boardStep = typeof key === 'number'
  const chapter = ['', 'Move & work', 'Train & research', 'Movement & combat', 'Settle', 'Evolve'][page]
  document.querySelectorAll('.teachThis').forEach((b) => b.classList.remove('teachThis'))
  $('toast').hidden = true
  guide.dataset.step = num
  guide.innerHTML =
    '<div><small>' +
    page +
    '/5 · ' +
    chapter +
    '</small><strong>' +
    what +
    '</strong><p>' +
    why +
    '</p></div><div class="teachControls">' +
    (key !== 'leaveLesson' ? btn('leaveLesson', 'Skip', 'leave') : '') +
    (manual
      ? btn(
          key,
          key === 'advanceLesson' ? 'Try it' : session.tutorial.prev.lobbyOpen ? 'Setup' : 'Return',
          'forward'
        )
      : '') +
    '</div>'
  ring.hidden = !boardStep
  if (key === 'exploreGoal') {
    panel.querySelector('[data-op="findTech"]')?.setAttribute('data-op', key)
  }
  const target = boardStep
    ? ring
    : manual
      ? guide.querySelector('.forward')
      : panel.open
        ? panel.querySelector('[data-op="' + key + '"]')
        : $('deck').querySelector('[data-op="' + key + '"]') || $(key)
  if (panel.open) {
    panel.querySelector('.band').append(guide)
  } else {
    document.body.append(guide)
    if (boardStep) {
      ring.setAttribute('aria-label', what)
      learnFrame(key)
    }
  }
  if (!target) {
    guide.querySelector('p').textContent = 'This control is unavailable. Skip to return to your game.'
    return
  }
  target.classList.add('teachThis')
  if (panel.open) {
    const bring = () => {
      if (session.tutorial && session.tutorial.step === num && target.isConnected)
        target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    }
    bring()
    requestAnimationFrame(bring)
  }
  target.focus({ preventScroll: true })
}
async function learnDo(key) {
  if (!session.tutorial || session.tutorial.locked) return
  if (key === 'leaveLesson') {
    learnExit()
    return
  }
  const [target, , , jump, kind] = lessons[session.tutorial.step]
  if (key === 'practiceTarget' && typeof target === 'number') key = target
  if (key !== target) {
    if (key === 'end')
      $('practiceGuide').querySelector('p').textContent =
        'Ending now skips your remaining orders. Follow the ring or the highlighted button.'
    if (typeof target === 'number') learnFrame(target)
    const node = document.querySelector('.teachThis')
    if (panel.open) node?.scrollIntoView({ block: 'center' })
    node?.focus({ preventScroll: true })
    return
  }
  const t = session.tutorial
  t.locked = true
  const n = session.history.length
  try {
    if (key === 'advanceLesson') {
      t.step++
      learnAt(jump)
      return
    }
    if (key === 'end') {
      // Let the scripted opponent reply to the actual opening. Its moves are
      // replayed only after comparing every turn-one order with the lesson.
      if (JSON.stringify(session.game) !== JSON.stringify(portOfCall(5))) throw Error('Opening differed')
      G.end(session.game)
      for (const [k, i, j, v] of voyageOrders.slice(6, 9))
        if (!G.execute(session.game, G.legal(session.game, { k, i, j, v }))) throw Error('Illegal reply')
      G.end(session.game)
      session.history = []
      v.sel = 105
      v.mode = 'town'
      sync()
    } else if (key === 'exploreGoal') {
      op('findTech')
      const index = questions.findIndex(([topic]) => topic === 'Explore')
      panel.querySelector('[data-want="' + index + '"]')?.onclick()
    }
    else if (typeof key === 'number') await tap(key)
    else await op(key)
    if (kind && !(session.history.length === n + 1 && session.history.at(-1).order.k === kind))
      throw Error('Order did not complete')
    t.step++
    learnShow()
  } catch (err) {
    console.warn(err)
    $('practiceGuide').querySelector('p').textContent =
      'The step couldn’t finish. Skip to return to your game.'
  } finally {
    t.locked = false
  }
}
document.addEventListener(
  'click',
  (e) => {
    if (!session.tutorial) return
    const b = e.target.closest('button')
    if (!b || b.disabled) {
      if (!e.target.closest('#panAtlas')) e.stopImmediatePropagation()
      return
    }
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.isTrusted) Sound.arm()
    learnDo(b.dataset.op || b.id)
  },
  true
)
document.addEventListener(
  'keydown',
  (e) => {
    if (!session.tutorial) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopImmediatePropagation()
      learnExit()
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      e.stopImmediatePropagation()
      const a = [document.querySelector('.teachThis'), $('practiceGuide').querySelector('.leave')].filter(
        Boolean
      )
      a[(a.indexOf(document.activeElement) + 1) % a.length]?.focus({ preventScroll: true })
      return
    }
    if (!['Enter', ' ', 'Shift'].includes(e.key)) e.stopImmediatePropagation()
  },
  true
)

export { learnDo, learnExit, learnLocate, learnStart }
