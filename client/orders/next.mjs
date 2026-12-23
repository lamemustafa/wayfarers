import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { ready, townReady } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { select } from '../runtime/selection.mjs'

function nextChoice(crewOnly = false) {
  const priority = (u) => {
    const ops = G.field(session.game, u)
    return ops.some((a) => a.k === 'hit' && a.wall && a.kill)
      ? 4
      : ops.some((a) => a.k === 'hit' || a.k === 'promote')
        ? 3
        : ops.some((a) => ['settle', 'perk', 'salvage'].includes(a.k) && G.afford(session.game, a))
          ? 2
          : 1
  }
  const list = ready()
    .map((u) => [u.at, 'unit', priority(u)])
    .sort((a, b) => b[2] - a[2])
    .concat(crewOnly ? [] : townReady().map((t) => [t.at, 'town']))
  const j = list.findIndex(([i, m]) => v.sel === i && v.mode === m)
  return list.length ? list[(j + 1) % list.length] : null
}
function next(crewOnly = false) {
  const choice = nextChoice(crewOnly) || nextChoice()
  if (!choice) {
    toast('No orders left')
    return
  }
  select(...choice.slice(0, 2), null, true)
}

export { next, nextChoice }
