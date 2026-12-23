import { G } from '../runtime/core.mjs'
import { v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { active, army } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { close } from '../ui/dialogs.mjs'
import { lookAt, lookInfo, waitCrews, waitTowns } from '../online/waiting.mjs'
import { looking, viewUnit } from '../online/access.mjs'
import { unhandled } from './pass.mjs'

export function handleWaiting({ code, k, b, j }) {
  if (looking()) {
    if (k === 'lookInfo' || k === 'manage') return lookInfo()
    if (k === 'roster') return waitCrews()
    if (k === 'cities') return waitTowns()
    if (k === 'firstUnit') {
      const u = active()
      if (!viewUnit(u) || v.mode !== 'unit') return
      session.room.first = session.room.first === u.id ? null : u.id
      close()
      toast(
        session.room.first == null
          ? 'First choice cleared'
          : G.title(session.game, u) + ' selected for your next turn · No move sent',
        3100
      )
      return
    }
    if (k === 'next') {
      const list = army()
      if (!list.length) return waitCrews()
      return lookAt(list[(list.findIndex((u) => u.at === v.sel) + 1) % list.length].at, 'unit', true)
    }
    if (['crewGo', 'select', 'town', 'dock'].includes(k))
      return lookAt(j, k === 'town' ? 'town' : k === 'dock' ? null : 'unit', true)
    if (
      [
        'act',
        'study',
        'hire',
        'rank',
        'train',
        'end',
        'strike',
        'work',
        'confirm',
        'sendWatch',
        'orders',
        'advance',
        'collect',
        'batch',
        'previewGo',
        'localTrain',
        'park',
        'checkStep',
        'explore',
        'aim',
        'wind',
        'flight',
        'firstUnit',
        'launchKite',
      ].includes(k)
    )
      return
  }
  return unhandled
}
