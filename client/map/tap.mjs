import { $, G, panel, planning } from '../runtime/core.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { Guide } from '../guide/coach.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { active, over, seat } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { center } from './camera.mjs'
import { obstruction, preview } from './move-preview.mjs'
import { inView, looking } from '../online/access.mjs'
import { lookAt } from '../online/waiting.mjs'
import { catalog } from './terrain.mjs'
import { select } from '../runtime/selection.mjs'
import { aim, cancel } from '../combat/aim.mjs'
import { commit } from '../orders/commit.mjs'
import { canAct } from '../runtime/mode.mjs'
import { manage } from '../settlements/manage.mjs'
import { SafeTap } from './safe-tap.mjs'
import { createTap } from './tap-controller.mjs'

export let tap
export function connectTap() {
  tap = createTap({
    $,
    G,
    Guide,
    Tactics,
    active,
    aim,
    canAct,
    cancel,
    catalog,
    center,
    commit,
    inView,
    lookAt,
    looking,
    manage,
    obstruction,
    over,
    panel,
    planning,
    preview,
    markMove: SafeTap.confirm,
    save,
    seat,
    select,
    session,
    toast,
    v,
  })
}
