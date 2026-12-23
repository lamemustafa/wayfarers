import { $, G, P, ic, planning } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { house, pic, teamPic } from '../ui/components.mjs'
import { active, army } from '../runtime/selectors.mjs'
import { paint, rect, resize } from '../map/camera.mjs'
import { SafeTap } from '../map/safe-tap.mjs'
import { close } from '../ui/dialogs.mjs'
import { battleLedger } from './ledger.mjs'
import { cancel } from './aim.mjs'
import { commit } from '../orders/commit.mjs'
import { canAct } from '../runtime/mode.mjs'
import { createTactics } from './tactics-controller.mjs'

export let Tactics
export function connectTactics() {
  Tactics = createTactics({
    $,
    G,
    P,
    SafeTap,
    active,
    army,
    battleLedger,
    canAct,
    cancel,
    close,
    commit,
    house,
    ic,
    paint,
    pic,
    planning,
    rect,
    resize,
    session,
    teamPic,
    v,
  })
}
