import { Sound } from '../audio/effects.mjs'
import { $ } from '../runtime/core.mjs'
import { v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { townReady } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { audio, close, show, suit } from '../ui/dialogs.mjs'
import { bell } from '../online/bell.mjs'
import { select, sync } from '../runtime/selection.mjs'
import { commit } from '../orders/commit.mjs'
import { canAct } from '../runtime/mode.mjs'
import { cities } from '../settlements/list.mjs'
import { train } from '../settlements/train.mjs'
import { unhandled } from './pass.mjs'

export function handlePreferences({ code, k, b, j }) {
  if (k === 'checkStep' && canAct()) {
    session.checkStep = !session.checkStep
    sync()
    if (session.checkStep) toast('Tap a marked tile. Check what you can do there before moving.', 3400)
    else $('toast').hidden = true
    return
  }
  if (k === 'localTrain' && canAct()) {
    if (!townReady().some((t) => t.at === j)) return cities()
    select(j, 'town', null, true)
    train()
    return
  }
  if (k === 'previewGo') {
    const a = v.opts.find((x) => x.j === j && x.k === 'go')
    close()
    if (a) commit(a)
    return
  }
  if (k === 'audio') {
    audio()
    return
  }
  if (['music', 'fx', 'mute'].includes(k)) {
    try {
      if (k === 'mute' && session.room) bell.toggle(true)
      Sound.change(k)
      suit()
      audio()
    } catch {
      show('sound', 'Sound', '<p>Audio is unavailable here.</p>')
    }
    return
  }
  if (k === 'end' && v.busy) {
    session.skip = true
    return
  }
  if (v.busy) return
  return unhandled
}
