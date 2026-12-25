import { hostLink } from './persistence/keys.mjs'
import { $, G, panel, planning, put } from './runtime/core.mjs'
import { Stands } from './online/spectator.mjs'
import { Tactics } from './combat/tactics.mjs'
import { Table } from './table.mjs'
import { Film } from './online/replay.mjs'
import { FirstPlay } from './guide/first-round.mjs'
import { Guide } from './guide/coach.mjs'
import { PlanDesk } from './online/review.mjs'
import { CatchUp, seenChanges } from './online/catch-up.mjs'
import { openingSignal } from './online/spacing.mjs'
import { session } from './runtime/session.mjs'
import { v } from './runtime/preferences.mjs'
import { btn, folk } from './ui/components.mjs'
import { active, army, over, ready } from './runtime/selectors.mjs'
import { add, toast } from './ui/notifications.mjs'
import { center, home } from './map/camera.mjs'
import { pointers } from './map/pointers.mjs'
import { close, show } from './ui/dialogs.mjs'
import { lookInfo, turnReport, waitCrews, waitStatus, waitTowns } from './online/waiting.mjs'
import { looking, viewUnit } from './online/access.mjs'
import { bell } from './online/bell.mjs'
import { clearLesson } from './guide/unlocks.mjs'
import { choose, sync } from './runtime/selection.mjs'
import { finish } from './runtime/turns.mjs'
import { incomeToast } from './economy/income.mjs'
import { canAct, watching } from './runtime/mode.mjs'
import { stopStage } from './spectate/playback.mjs'

import { unitInfo } from './units/details.mjs'
import { research } from './research/tree.mjs'
import { sendTable, watchTable } from './online/request.mjs'

/** @type {typeof import("./harbour.mjs").Harbour} */
let Harbour
export function bindTransport(ports) {
  ;({ Harbour } = ports)
}

function useTable(data) {
  if (data.watching) return Stands.arrive(data, session.room.code, session.room.ticket)
  Tactics.dismiss()
  if (Film.active) Film.stop(false)
  if (data.stage && !data.s) return Harbour.receive(data)
  session.checkStep = false
  const handoff = session.room.version != null && data.s.turn === data.seat && !session.room.sending
  const prior = session.room.received ? session.game : null,
    wasLooking = prior && looking(),
    arrived = !!(wasLooking && handoff && data.s.winner === null)
  const savedCam = { ...v.cam },
    wasMode = v.mode,
    wasSel = v.sel,
    selected = wasLooking && wasMode === 'unit' && active()?.p === session.player ? active().id : null
  if (wasLooking) {
    clearTimeout(session.pressTimer)
    if (pointers.size) session.dragged = true
  }
  CatchUp.reset()
  if (planning) session.room.feed = data.report?.events || []
  else if (wasLooking && prior && prior.seed === data.s.seed) {
    const rows = seenChanges(G, prior, data.s, session.player)
    session.room.feed = (session.room.feed || []).concat(rows).slice(-100)
  } else session.room.feed = []
  if (planning)
    Object.assign(session.room, {
      secure: !!data.secure,
      locked: data.locked,
      sealed: data.sealed,
      total: data.total,
      report: data.report,
    })
  const nextRound = session.game?.round !== data.s.round
  // A room may advance many times between visits to the lobby.
  if (planning && (!prior || nextRound || data.s.winner != null)) Harbour.rememberRoom(data)
  session.game = data.s
  session.room.received = true
  session.room.lost = false
  session.room.announce = arrived
  session.room.version = data.version
  session.room.seat = data.seat
  session.room.sending = false
  session.world = G.W(session.game)
  session.player = session.room.seat < 0 ? session.game.turn : session.room.seat
  session.history = []
  session.notes = []
  session.parked = []
  session.pins = {}
  session.routes = {}
  session.rejected = null
  clearLesson()
  v.aim = v.target = v.motion = v.fx = null
  v.busy = false
  if (watching()) {
    v.mode = 'land'
    v.sel = session.world.homes[session.game.turn]
    v.cam = { fit: true }
    if (nextRound) v.arrival = performance.now()
  } else if (looking()) {
    const own = army(),
      same = own.find((u) => u.id === selected),
      first = same || own[0],
      town = G.mine(session.game, session.player)[0]
    if (wasLooking && session.world.C[wasSel] && wasMode !== 'unit') {
      v.sel = wasSel
      v.mode = wasMode === 'town' && G.town(session.game, wasSel)?.p === session.player ? 'town' : 'land'
      v.cam = savedCam
    } else {
      v.sel = first?.at ?? town?.at ?? session.world.homes[session.player]
      v.mode = first ? 'unit' : town ? 'town' : 'land'
      if (wasLooking) v.cam = savedCam
      else {
        home(false)
        if (session.world.dist(v.sel, session.world.homes[session.player]) > 2) {
          v.cam.x = session.world.C[v.sel].X
          v.cam.y = session.world.C[v.sel].Y
        }
      }
    }
  } else {
    v.mode = 'unit'
    v.sel = session.world.spawns[session.player]
    if (canAct()) choose()
    home(!session.room.shared)
    if (arrived) {
      const focus = army().find((u) => u.id === session.room.first)
      if (focus) {
        v.sel = focus.at
        v.mode = 'unit'
        v.cam.x = session.world.C[focus.at].X
        v.cam.y = session.world.C[focus.at].Y
      }
      session.room.first = null
    }
  }
  if (planning) {
    Table.setup(data)
    FirstPlay.restore()
    FirstPlay.record()
  }
  const restored = Harbour.restoreDraft(data)
  if (planning && restored > 0) Harbour.remember()
  if (restored > 0 && session.world.C[v.sel]) {
    v.cam.x = session.world.C[v.sel].X
    v.cam.y = session.world.C[v.sel].Y
  }
  sync()
  if (planning && nextRound && canAct() && v.mode === 'unit' && session.world.C[v.sel]) center(v.sel)
  if (over()) {
    finish()
    if (planning && session.room.feed.length && prior) Film.start(true)
    return
  }
  if (!watching())
    $('menu').setAttribute(
      'aria-label',
      (session.room.shared ? 'Save, room link and menu · Player ' : 'Room links and menu · Player ') +
        (session.player + 1)
    )
  if (planning) {
    if (panel.open) close()
    if (!canAct()) pollRoom()
    if (restored) toast(restored > 0 ? 'Your orders were restored.' : 'Could not restore this plan.', 2600)
    PlanDesk.receive(data, prior, restored)
    return
  }
  if (session.room.shared && !prior) openingSignal()
  if (arrived && !over()) {
    const change = turnReport(prior, session.game, session.player)
    const msg =
      'Your turn · ' + folk(session.player)[0] + (change ? ' · ' + change : ' · Round ' + session.game.round)
    if (change) add(change)
    if (panel.open) close()
    toast(msg, change ? 4400 : 2350)
    bell.ring()
    return
  }
  if (!canAct()) {
    if (
      wasLooking &&
      panel.open &&
      !['sound', 'guide', 'sharedRoom', 'invite'].includes(panel.dataset.kind)
    ) {
      const kind = panel.dataset.kind
      if (kind === 'tree') research(session.focusTech)
      else if (kind === 'unit' && viewUnit(active())) unitInfo()
      else if (kind === 'crews') waitCrews()
      else if (kind === 'towns') waitTowns()
      else if (kind === 'ground' || kind === 'lookTown') lookInfo()
      else close()
    }

    pollRoom()
  } else {
    if (panel.open && !['invite', 'guide', 'sound'].includes(panel.dataset.kind)) close()
    if (restored)
      toast(
        restored > 0
          ? 'Saved orders restored · Orders are final.'
          : 'Couldn’t restore these orders. Check the map before playing.',
        3600
      )
    else if (!session.room.shared || session.game.round !== 1) incomeToast()
    if (handoff && !panel.open && $('toast').hidden)
      toast('Your turn · Player ' + (session.player + 1) + ' · ' + folk(session.player)[0], 2450)
  }
}
// Read only committed snapshots from the room server. One request at
// a time per device. Poll promptly on returning to a sleeping tab.
function pollRoom(now = false) {
  const r = session.room
  if (!r || r.reading || !session.game || over() || canAct() || Stands.active) return
  clearTimeout(session.roomWait)
  const interval = r.lost
    ? Math.min(8000, 800 * 2 ** Math.min(r.failures, 4))
    : document.hidden
      ? bell.on()
        ? 1200
        : 3800
      : looking()
        ? 440
        : 1200
  session.roomWait = setTimeout(
    async () => {
      if (!session.game || r !== session.room || r.reading || over() || canAct()) return
      const version = r.version
      r.reading = true
      try {
        const d = await watchTable(
          { op: 'read', code: r.code, ticket: r.ticket, version, locked: r.locked },
          6500
        )
        r.reading = false
        if (r !== session.room || version !== r.version) return
        if (r.lost) {
          r.lost = false
          r.failures = 0
          waitStatus()
          toast('Connected to the room')
        }
        if (d.watching) return Stands.arrive(d, r.code, r.ticket)
        if (planning && d.same) {
          Table.update(d, r, version)
          waitStatus()
        }
        if (!d.s && !d.stage) pollRoom()
        else useTable(d)
      } catch {
        r.reading = false
        if (r !== session.room) return
        r.failures = (r.failures || 0) + 1
        if (!r.lost) {
          r.lost = true
          waitStatus()
          toast('Reconnecting · Showing the last saved turn', 3300)
        }
        pollRoom()
      }
    },
    now ? 0 : interval
  )
}
for (const e of ['online', 'focus', 'pageshow']) window.addEventListener(e, () => pollRoom(true))
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) pollRoom(true)
})
function acknowledgeTurn(e) {
  if (session.room?.announce) {
    session.room.announce = false
    $('activation').classList.remove('turnArrived')
    if (planning && canAct()) return PlanDesk.hud()
    if (!session.game || !canAct()) return
    const count = () =>
      canAct() && put('activation', 'P' + (session.player + 1) + ' · ' + ready().length + ' ready')
    // The notice itself was pressed. Let its click land before changing the words.
    if (e.type === 'pointerdown' && $('activation').contains(e.target))
      $('activation').addEventListener('click', count, { once: true })
    else count()
  }
}
document.addEventListener('pointerdown', acknowledgeTurn, true)
document.addEventListener('keydown', acknowledgeTurn, true)

async function createRoom() {
  const url = new URL(hostLink(location), location.href)
  if (url.href === location.href) location.reload()
  else location.href = url.href
}
async function joinRoom(code, ticket) {
  try {
    const d = await sendTable({ op: 'read', code, ticket })
    stopStage()
    document.body.classList.remove('covered')
    close()
    session.room = { code, ticket, links: d.seat === 0 ? d.links : null }
    useTable(d)
  } catch {
    show(
      'guide',
      'Room unavailable',
      '<p>Check the address or ask the host for a new seat link.</p>' +
        btn('new', 'Play locally', 'wide main')
    )
  }
}
// A lost acknowledgement is ambiguous. Read the committed version before
// resending, and never submit orders from one round to a later one.
async function lockPlan(r, moves) {
  const id = { code: r.code, ticket: r.ticket },
    version = r.version
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await sendTable({ ...id, op: 'end', version, moves }, 9000)
    } catch (err) {
      if (r !== session.room || r.version !== version) throw err
      const d = await sendTable({ ...id, op: 'read' }, 6500)
      if (d.watching || d.version !== version || d.locked) return d
      if (!d.draft?.flat().every((a, i) => moves[i] && G.same(a, moves[i]))) {
        d.conflictingDevice = true
        return d
      }
      if (attempt === 2) throw err
      await new Promise((done) => setTimeout(done, 450 + attempt * 600))
    }
  }
}
async function submitTurn() {
  if (!session.room || session.room.sending || watching()) return
  Guide.submitting()
  Guide.finish()
  const r = session.room
  r.sending = true
  close()
  sync()
  try {
    const moves = session.history.flatMap((h) => h.orders || [h.order])
    const d = await lockPlan(r, moves)
    if (r === session.room) {
      useTable(d)
      if (d.conflictingDevice)
        toast(
          d.locked
            ? 'You already locked other orders in another tab. Those will be played.'
            : 'Another tab saved different orders. Check the saved plan before locking.',
          5000
        )
    }
  } catch (err) {
    if (r !== session.room) return
    if (!planning && err.message === 'conflict') {
      try {
        const fresh = await sendTable({ op: 'read', code: r.code, ticket: r.ticket })
        if (r !== session.room) return
        if (fresh.watching || fresh.version !== r.version || fresh.locked || fresh.draft) {
          useTable(fresh)
          if (fresh.s && !over())
            toast(
              fresh.locked
                ? 'Already locked. Showing the latest map.'
                : 'Restored the host’s accepted orders.',
              3400
            )
          return
        }
      } catch {}
    }
    if (r !== session.room) return
    r.sending = false
    sync()
    if (planning) {
      Table.follow(true)
      Harbour.remember()
    }
    show(
      'retry',
      'Lock not confirmed',
      (r.shared
        ? '<p>Keep this tab open. Check your connection, then retry.</p>'
        : '<p>Keep this page open and retry after reconnecting. Reloading will discard unsubmitted orders.</p>') +
        btn('retry', 'Retry turn', 'wide main') +
        btn('recover', 'Reload table', 'wide')
    )
  }
}

export { createRoom, submitTurn, useTable }
