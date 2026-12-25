import { $, planning } from '../runtime/core.mjs'
import { FirstPlay } from '../guide/first-round.mjs'
import { session } from '../runtime/session.mjs'
import { pin } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { center } from '../map/camera.mjs'
import { close } from '../ui/dialogs.mjs'
import { portHelp } from '../navy/ports.mjs'
import { locate } from '../map/navigation.mjs'
import { battleInfo, legend } from '../map/legend.mjs'
import { landingDesk } from '../navy/landing.mjs'
import { preview } from '../map/move-preview.mjs'
import { evolutionMenu } from '../units/evolution.mjs'
import { openings, pickOrder } from '../guide/opening-plans.mjs'
import { fleetDesk } from '../navy/fleet.mjs'
import { overview } from '../setup/map-preview.mjs'
import { select, sync } from '../runtime/selection.mjs'
import { fresh, lobby, settings } from '../setup/options.mjs'
import { restart } from '../setup/start.mjs'
import { canAct } from '../runtime/mode.mjs'
import { cameraDeck } from '../spectate/playback.mjs'
import { growthStudy } from '../settlements/growth.mjs'
import { pledges } from '../research/traditions.mjs'
import { discoveryIndex } from '../research/search.mjs'
import { research } from '../research/tree.mjs'
import { economy } from '../economy/deliveries.mjs'
import { chart } from '../map/overview.mjs'
import { unhandled } from './pass.mjs'

export function handlePanels({ code, k, b, j }) {
  if (k === 'pledges') {
    pledges()
    return
  }
  if (k === 'findTech') {
    discoveryIndex({ returnToMap: true })
    return
  }
  if (k === 'pin' && !session.room) {
    if (pin() === j) delete session.pins[session.player]
    else session.pins[session.player] = j
    save()
    research(j)
    return
  }
  if (k === 'guild') {
    evolutionMenu(b == null ? -1 : j)
    return
  }
  if (k === 'chart' || k === 'map') {
    chart(j || 0)
    return
  }
  if (k === 'purse') {
    economy()
    return
  }
  if (k === 'focus') {
    close()
    center(j, true, 1)
    save()
    return
  }
  if (k === 'new') {
    const c = fresh()
    if (session.game && session.game.land === c.land) c.land = (c.land + 1) % 5
    lobby(c)
    return
  }
  if (k === 'crew') {
    session.draft.cl = j
    session.draft.options.shufflePeople = false
    lobby(session.draft)
    $('body').querySelector('[aria-pressed=true]').focus({ preventScroll: true })
    return
  }
  if (k === 'configure') {
    settings()
    return
  }
  if (k === 'resume') {
    close()
    return
  }
  if (k === 'sail') {
    restart(session.draft)
    return
  }
  if (k === 'legend') {
    legend()
    return
  }
  if (k === 'overview') {
    overview()
    return
  }
  if (k === 'routeToggle') {
    session.checkStep = false
    if (planning && session.room) FirstPlay.setCheck(!session.previewMoves)
    else session.previewMoves = !session.previewMoves
    close()
    sync()
    toast(session.previewMoves ? 'Tap the same tile twice to move' : 'One-tap moves on')
    return
  }
  if (k === 'openings') {
    openings()
    return
  }
  if (k === 'pickOrder') {
    pickOrder(j)
    return
  }
  if (k === 'growth') {
    growthStudy()
    return
  }
  if (k === 'fleet') {
    fleetDesk()
    return
  }
  if (k === 'beaches') {
    landingDesk()
    return
  }
  if (k === 'portHelp' && canAct()) {
    portHelp(j)
    return
  }
  if (k === 'portStep' && canAct()) {
    close()
    select(j, 'unit', null, true)
    preview(+code.split(':')[2])
    return
  }
  if (k === 'tempo') {
    session.castSpeed = session.castSpeed === 1 ? 2 : session.castSpeed === 2 ? 4 : 1
    cameraDeck()
    return
  }
  if (k === 'bearing') {
    locate()
    return
  }
  if (k === 'fightInfo') {
    battleInfo()
    return
  }
  return unhandled
}
