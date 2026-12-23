import { Pearward } from '../settlements/visit.mjs'
import { panel, planning } from '../runtime/core.mjs'
import { v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { toast } from '../ui/notifications.mjs'
import { legend } from '../map/legend.mjs'
import { homeland, openings } from '../guide/opening-plans.mjs'
import { applyStudy, dismissStudy, tryStudy } from '../guide/unlocks.mjs'
import { sync } from '../runtime/selection.mjs'
import { canGroup } from '../map/scout.mjs'
import { ordersDesk } from '../orders/groups.mjs'
import { canAct, watching } from '../runtime/mode.mjs'
import { cameraDeck } from '../spectate/playback.mjs'

import { unhandled } from './pass.mjs'

/** @type {typeof import("../guide/practice.mjs").learnStart} */
let learnStart
export function bindCommandsGuidance(ports) {
  ;({ learnStart } = ports)
}

export function handleGuidance({ code, k, b, j }) {
  if (code === 'learn') return learnStart()
  if (code === 'tryStudy') return tryStudy()
  if (code === 'applyStudy') return applyStudy()
  if (code === 'dismissStudy') return dismissStudy()
  if (code === 'homeland' && canAct() && panel.dataset.kind !== 'veil') {
    homeland()
    return
  }
  if (code === 'pearDemo' || code === 'pearLive') {
    const t =
      code === 'pearLive' && !watching() && session.game?.sides[session.player]
        ? session.game.towns.find((t) => t.p === session.player && Pearward.isHome(session.game, t))
        : null
    Pearward.open(
      t ? { grow: t.grow, perk: t.perk || 0 } : null,
      false,
      code === 'pearDemo' ? session.draft.options.style : session.game.style
    )
    return
  }
  if (session.game.mode === 'watch' && !session.room && ['log', 'menu', 'goal'].includes(code)) {
    session.paused = true
    clearTimeout(session.watchTimer)
    cameraDeck()
  }
  if (code === 'legend' && !panel.open && canAct() && v.cam.z >= 0.48) {
    if (planning && session.room?.shared && !v.aim) return openings()
    if (session.previewMoves) {
      if (planning && session.room) {
        if (session.game.round <= 3) return openings()
        return legend()
      }
      session.previewMoves = false
      sync()
      toast('One-tap moves on')
      return
    }
    if (session.game.round <= 3) return openings()
    if (canGroup()) return ordersDesk()
  }
  return unhandled
}
