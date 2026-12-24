import { $, G, panel } from '../runtime/core.mjs'
import { v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { active, standby } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { close } from '../ui/dialogs.mjs'
import { charters } from '../navy/charters.mjs'
import { catalog } from '../map/terrain.mjs'
import { select, sync } from '../runtime/selection.mjs'
import { voyageSearch, windRose } from '../map/scout.mjs'
import { issueOrders, musterCrews, ordersDesk } from '../orders/groups.mjs'
import { next } from '../orders/next.mjs'
import { advance, collect, marchPreview } from '../orders/march.mjs'
import { commit } from '../orders/commit.mjs'
import { canAct } from '../runtime/mode.mjs'
import { defences, watchInfo } from '../settlements/defence.mjs'
import { unhandled } from './pass.mjs'

export function handleOrders({ code, k, b, j }) {
  const get = (kind, val) => v.opts.find((a) => a.k === kind && (val === undefined || a.v === val))
  if (k === 'select' || k === 'town') {
    close()
    $('toast').hidden = true
    select(j, k === 'select' ? 'unit' : 'town', null, true)
    return
  }
  if (k === 'next') {
    const crewOnly = panel.open && panel.dataset.kind === 'confirm'
    close()
    $('toast').hidden = true
    next(crewOnly)
    return
  }
  if (k === 'charters') {
    charters()
    return
  }
  if (k === 'dock') {
    close()
    select(j, G.unit(session.game, j)?.p === session.player ? 'unit' : 'land', null, true)
    return
  }
  if (k === 'rank' || k === 'work' || k === 'projects') {
    catalog(k)
    return
  }
  if (k === 'act' && b === 'signal') return windRose(v.sel)
  if (k === 'act') {
    const v0 = +code.split(':')[2]
    return commit(get(b, v0))
  }
  if (k === 'posts') return defences(j)
  if (k === 'watchInfo') return watchInfo()
  if (k === 'sendWatch') return commit(G.watch(session.game, G.town(session.game, j)))
  if (k === 'hire') return commit(get('train', j))
  if (k === 'park' && canAct() && active()?.id === j && active()?.p === session.player && !session.room) {
    const done = session.parked.includes(j)
    session.parked = done ? session.parked.filter((id) => id !== j) : [...session.parked, j]
    close()
    sync()
    save()
    toast(done ? 'In rotation' : standby(active()) ? 'Standing watch' : 'Threat nearby · still in rotation')
    return
  }
  if (k === 'column') return marchPreview(j)
  if (k === 'advance') return advance(j)
  if (k === 'explore') return voyageSearch()
  if (k === 'wind') return windRose(j)
  if (k === 'launchKite' && panel.open && panel.dataset.kind === 'wind') {
    const a = G.signal(session.game, G.unit(session.game, j), Number(code.split(':')[2]))
    if (a) return commit(a, true)
    return
  }
  if (k === 'orders') return ordersDesk()
  if (k === 'toggleBatch') return ordersDesk(!!(j & 1), !!(j & 2), !!(j & 4))
  if (k === 'batch') return issueOrders(j)
  if (k === 'collect') return collect()
  if (k === 'forget') {
    delete session.routes[session.player]
    save()
    sync()
    musterCrews()
    return
  }
  return unhandled
}
