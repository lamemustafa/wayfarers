import { $, panel, put } from '../runtime/core.mjs'
import { sharedDevice } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { challenge } from '../setup/share.mjs'
import { parsePreset } from '../setup/preset.mjs'
import { fresh, inputs, lobby, newSeed } from '../setup/options.mjs'
import { reveal } from '../setup/pass-play.mjs'
import { guardTurn, menu } from '../ui/menu.mjs'
import { unhandled } from './pass.mjs'

export function handleLobby({ code, k, b, j }) {
  if (k === 'endGuard') {
    session.endGuard = !guardTurn()
    try {
      localStorage.setItem('starwake.confirmReady.v1', session.endGuard ? 'on' : 'off')
    } catch {}
    menu()
    return
  }
  if (k === 'reroll') {
    session.draft.seed = newSeed(session.draft.seed)
    session.draft.land = (session.draft.land + 1 + Math.floor(Math.random() * 4)) % 5
    lobby(session.draft)
    return
  }
  if (k === 'coast') {
    show(
      'coast',
      'Play the same coast',
      challenge(session.draft) +
        '<p>Share this code to race a friend from the same start.</p><label>Friend’s code<input id="coastInput" autocapitalize="characters" autocomplete="off" maxlength="64"></label>' +
        btn('import', 'Preview coast', 'wide main') +
        '<small id="issue" role="alert"></small>' +
        btn('backLobby', 'Back', 'wide')
    )
    return
  }
  if (k === 'backLobby') {
    lobby(session.draft)
    return
  }
  if (k === 'import') {
    const z = parsePreset($('coastInput').value.trim().split('#map=').at(-1))
    if (z?.options.varied && (sharedDevice || ['room', 'pass'].includes(session.draft?.options.mode)))
      return put('issue', 'Use this coast code in solo play.')
    if (z) {
      if (session.draft?.options?.mode === 'room')
        Object.assign(z.options, {
          mode: 'room',
          humans: Math.min(z.count, session.draft.options.humans || 2),
        })
      else if (sharedDevice || session.draft?.options?.mode === 'pass')
        Object.assign(z.options, {
          mode: 'pass',
          humans: Math.min(z.count, session.draft?.options?.humans || 2),
        })
      lobby(z)
    } else put('issue', 'Check the coast code and try again.')
    return
  }
  if (k === 'reveal') {
    reveal()
    return
  }
  if (panel.dataset.kind === 'veil' && panel.open) return
  if (k === 'latest') return location.reload()
  if (k === 'close') {
    if (panel.dataset.kind === 'coast') lobby(session.draft)
    else if (panel.dataset.kind === 'settings') lobby(inputs() || session.draft)
    else if (!session.hasGame && !session.room) lobby(session.draft || fresh())
    else close()
    return
  }
  return unhandled
}
