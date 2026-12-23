import { board, ic, planning } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn } from '../ui/components.mjs'
import { over } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { center, paint } from '../map/camera.mjs'
import { close, show } from '../ui/dialogs.mjs'

// The original host commits only whole turns. Compare two legal viewpoints,
// never invent intermediate steps, a hidden enemy's route or the cause of a loss.
function seenChanges(G, before, after, p) {
  const a = G.sight(before, p),
    b = G.sight(after, p),
    rows = []
  const add = (at, text) => rows.push({ at, text })
  const old = new Map(before.units.filter((u) => u.p === p || a.has(u.at)).map((u) => [u.id, u]))
  const now = new Map(after.units.filter((u) => u.p === p || b.has(u.at)).map((u) => [u.id, u]))
  for (const t of G.mine(before, p)) {
    const u = G.town(after, t.at)
    if (!u || u.p !== p) add(t.at, t.name + ' fell')
    else if (u.wall < t.wall) add(t.at, t.name + ' wall · ' + t.wall + ' → ' + u.wall)
  }
  for (const u of old.values())
    if (u.p === p && u.patrol == null) {
      const v = now.get(u.id)
      if (!v) add(u.at, G.title(before, u) + ' lost here')
      else if (v.hp < u.hp) add(v.at, 'Your ' + G.title(after, v) + ' · ' + u.hp + ' → ' + v.hp + ' HP')
    }
  for (const u of now.values())
    if (u.p !== p) {
      const prior = old.get(u.id),
        name = G.title(after, u)
      if (!prior) add(u.at, 'Rival ' + name + ' came into view')
      else if (prior.at !== u.at) add(u.at, 'Rival ' + name + ' moved here')
      else if (prior.hp !== u.hp) add(u.at, 'Rival ' + name + ' · ' + prior.hp + ' → ' + u.hp + ' HP')
    }
  for (const u of old.values())
    if (u.p !== p && !now.has(u.id)) add(u.at, G.title(before, u) + ' last seen here')
  return rows
}
const CatchUp = (() => {
  let chip, ring, id
  function reset() {
    clearTimeout(id)
    ring?.remove()
    if (chip) chip.hidden = true
  }
  function hud() {
    if (
      planning ||
      !session.room?.feed?.length ||
      v.aim ||
      v.busy ||
      session.history.length ||
      over() ||
      session.room.sending
    ) {
      reset()
      return
    }
    if (!chip) {
      chip = document.createElement('button')
      chip.id = 'reviewChanges'
      chip.dataset.op = 'turnEvents'
      document.querySelector('main').append(chip)
    }
    chip.textContent = 'Changes · ' + session.room.feed.length
    chip.setAttribute('aria-label', 'Review ' + session.room.feed.length + ' changes on the map')
    chip.hidden = false
  }
  function list() {
    if (!session.room?.feed?.length || v.busy) return
    show(
      'turnEvents',
      'What changed',
      `<p class="caption">${planning ? 'Visible events in resolution order.' : 'Before and after the handoff. Only places you saw are listed.'} Tap to find a place on the current map.</p>` +
        session.room.feed
          .map((r, i) => btn('seeChange:' + i, '<b>' + r.text + '</b>' + ic('next', 18), 'wide eventRow'))
          .join('') +
        btn('close', 'Back to map', 'wide main')
    )
  }
  function locate(i, intended) {
    const row = intended || session.room?.feed?.[i]
    if (!row || !session.world.C[row.at] || v.busy) return
    close()
    reset()
    hud()
    center(row.at, true, 1.04)
    ring = document.createElement('div')
    ring.className = 'recapRing'
    ring.setAttribute('aria-hidden', 'true')
    board.append(ring)
    paint()
    toast(row.text, 2900)
    const pos = session.world.C[row.at],
      map = session.game
    function track() {
      if (!ring?.isConnected || session.game !== map) return
      ring.style.left = (pos.X - v.cam.x) * v.cam.z + v.width / 2 + 'px'
      ring.style.top = (pos.Y - v.cam.y) * v.cam.z + v.height / 2 + 'px'
    }
    track()
    board.addEventListener('pointerdown', () => ring?.remove(), { once: true })
    board.addEventListener('wheel', () => ring?.remove(), { once: true })
    id = setTimeout(() => ring?.remove(), 3000)
  }
  return { reset, hud, list, locate }
})()

export { CatchUp, seenChanges }
