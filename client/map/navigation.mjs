import { $, G, ic, planning, put } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { active, over } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { paint } from './camera.mjs'
import { disrupt, hotSide, steer } from '../objectives/lights.mjs'
import { select } from '../runtime/selection.mjs'
import { canGroup, voyageSearch } from './scout.mjs'
import { canAct } from '../runtime/mode.mjs'
import { defences } from '../settlements/defence.mjs'

let bearing = null
function navigation() {
  if (!session.game || !session.world) return
  const z = v.cam.z,
    home = session.world.C[v.sel] || session.world.C[session.world.homes[session.player]],
    b = $('bearing')
  const overview = z < 0.48
  const key = overview
    ? 'overview'
    : v.aim
      ? 'aim'
      : planning && session.room?.shared && canAct()
        ? 'learn'
        : session.previewMoves && !(planning && session.room && session.game.round <= 3)
          ? 'check'
          : session.game.round <= 3 && canAct()
            ? 'learn'
            : canGroup()
              ? 'orders'
              : 'map'
  if ($('legend').dataset.state !== key) {
    $('legend').dataset.state = key
    $('legend').setAttribute(
      'aria-label',
      key === 'orders'
        ? 'Field orders and map key'
        : key === 'learn'
          ? 'Plan turn, movement previews and map key'
          : session.previewMoves
            ? planning && session.room
              ? 'Map key and move previews'
              : 'Turn off move previews'
            : 'Map key and route previews'
    )
    put(
      'legend',
      ic(overview ? 'center' : key === 'orders' ? 'map' : 'foot', 18) +
        '<span>' +
        (overview
          ? 'Tap to focus'
          : key === 'learn'
            ? 'Plan turn'
            : key === 'orders'
              ? 'Orders'
              : session.previewMoves
                ? 'Previews on'
                : 'Map key') +
        '</span>'
    )
  }
  const ids = (G.wake(session.game) ? [] : session.world.stones)
    .slice()
    .sort((a, b) => session.world.dist(home.i, a) - session.world.dist(home.i, b))
  const i = session.signal?.i ?? ids.find((j) => G.unit(session.game, j)?.p !== session.player) ?? ids[0]
  if (i == null || v.busy || v.aim || over() || (overview && !session.signal)) {
    b.hidden = true
    return
  }
  bearing = i
  const c = session.world.C[i],
    d = session.world.dist(home.i, i),
    theta = Math.atan2(c.Y - home.Y, c.X - home.X)
  const kind = session.signal?.kind || 'stone',
    name = session.signal?.name || 'Sunstone'
  const stamp = kind + '/' + name + '/' + i + '/' + d + '/' + theta.toFixed(2)
  b.hidden = false
  if (b.dataset.state !== stamp) {
    b.dataset.state = stamp
    b.dataset.kind = kind
    const range =
      session.signal?.alarm && d === 0 ? 'Review' : d === 0 ? 'Here' : d + (d === 1 ? ' tile' : ' tiles')
    b.title = 'Show ' + name + ' · ' + range + (d ? ' from the selected tile' : '')
    if (session.signal?.alarm) b.title = 'Inspect your posts · ' + session.signal.desc
    b.setAttribute('aria-label', b.title)
    put(
      'bearing',
      ic(kind, 17) +
        '<b><small>' +
        name +
        '</small>' +
        range +
        '</b>' +
        (d ? '<span style="transform:rotate(' + theta + 'rad)">➤</span>' : ic('center', 15))
    )
  }
}
function locate() {
  if (G.wake(session.game) && canAct()) {
    if (hotSide() != null) return disrupt()
    if (
      active()?.p === session.player &&
      v.mode === 'unit' &&
      v.opts.some((a) => a.k === 'go') &&
      session.signal?.kind === 'star'
    )
      return steer()
  }
  if (bearing == null) return
  if (session.signal?.alarm && canAct()) return defences()
  const i = bearing,
    note = session.signal?.desc
  if (session.signal?.scout && canAct()) return voyageSearch()
  if (session.signal?.kind === 'anchor' && canAct())
    select(i, G.unit(session.game, i)?.p === session.player ? 'unit' : 'land', null, true)
  else {
    v.cam = { x: session.world.C[i].X, y: session.world.C[i].Y, z: Math.max(0.82, Math.min(1.15, v.cam.z)) }
    paint()
    save()
  }
  toast(
    note ||
      (session.game.style === 'dominion'
        ? 'Sunstone · support a siege from round ' + G.fireAt(session.game)
        : 'Sunstone · hold for 3 renown'),
    2300
  )
}

export { locate, navigation }
