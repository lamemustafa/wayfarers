import { $, G, panel } from '../runtime/core.mjs'
import { v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { save } from '../persistence/local.mjs'
import { paint } from '../map/camera.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { groundInfo } from '../map/terrain.mjs'
import { commit } from '../orders/commit.mjs'
import { inputs } from '../setup/options.mjs'
import { restart } from '../setup/start.mjs'
import { watching } from '../runtime/mode.mjs'
import { cameraDeck } from '../spectate/playback.mjs'
import { cities } from '../settlements/list.mjs'
import { manage } from '../settlements/manage.mjs'
import { train } from '../settlements/train.mjs'
import { unitInfo } from '../units/details.mjs'
import { discoveryIndex } from '../research/search.mjs'
import { research } from '../research/tree.mjs'
import { score } from '../objectives/score.mjs'
import { guide } from '../guide/field-guide.mjs'
import { menu } from '../ui/menu.mjs'
import { unhandled } from './pass.mjs'

export function handleCampaign({ code, k, b, j }) {
  if (k === 'study') return commit(G.choices(session.game).find((a) => a.v === j))
  if (k === 'node') {
    const restore =
      panel.dataset.kind === 'index' ||
      (panel.dataset.kind === 'tree' &&
        panel.contains(document.activeElement) &&
        document.activeElement?.matches('[data-island]:focus-visible'))
    research(j)
    if (restore)
      $('panAtlas')
        .querySelector('[data-island="' + j + '"]')
        ?.focus({ preventScroll: true })
    return
  }
  if (k === 'random' || k === 'surprise') {
    $('seed').value = Math.floor(Math.random() * 999999) + 1
    if (k === 'surprise') {
      for (const [id, val] of Object.entries({
        people: 4,
        shape: Math.floor(Math.random() * 5),
        seat: 2,
        roam: 1,
        gift: 5,
      }))
        $(id).value = val
    }
    $('seed').dispatchEvent(new Event('input', { bubbles: true }))
    panel.scrollTop = 0
    return
  }
  if (k === 'start') {
    const c = inputs()
    if (c) restart(c)
    else {
      for (const e of $('body').querySelectorAll('input')) {
        e.required = true
        if (!e.reportValidity()) break
      }
    }
    return
  }
  if (k === 'repeat') {
    if (session.room) score()
    else restart(session.game.settings)
    return
  }
  if (k === 'grid') {
    v.grid = !v.grid
    close()
    paint()
    save()
    return
  }
  if (k === 'log') {
    if (watching()) {
      session.paused = true
      clearTimeout(session.watchTimer)
      cameraDeck()
    }
    show(
      'log',
      'Turn history',
      '<p class="caption">Latest orders first · Round numbers on the left</p>' +
        session.notes
          .slice(-45)
          .reverse()
          .map(([r, msg]) => `<div class="row"><small>${r}</small><strong>${msg}</strong></div>`)
          .join('')
    )
    return
  }
  const call = {
    ground: groundInfo,
    cities,
    goal: score,
    score,
    menu,
    guide,
    research: discoveryIndex,
    unit: unitInfo,
    manage,
    train,
  }[k]
  if (call) call()
  return unhandled
}
