import { Score } from '../audio/music.mjs'
import { Sound } from '../audio/effects.mjs'
import { $, ic, panel, put } from '../runtime/core.mjs'

import { session } from '../runtime/session.mjs'
import { btn } from './components.mjs'
import { SafeTap } from '../map/safe-tap.mjs'

import { titleFor } from '../setup/opening.mjs'

/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
/** @type {typeof import("../online/bell.mjs").bell} */
let bell
export function bindUiDialogs(ports) {
  ;({ Guide, bell } = ports)
}

function show(kind, title, html) {
  SafeTap.clear()
  $('toast').hidden = true
  panel.querySelector('.band .insight')?.remove()
  panel.dataset.kind = kind
  $('topic').textContent = title
  put('body', html)
  Guide.modal(kind)
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  $('close').focus({ preventScroll: true })
}
// A browser may close a dialog by itself: a second Escape skips the cancel
// event's preventDefault. Count our own closes so inputs.mjs can tell them apart.
// Each close sends its event later, so a quick reopen can leave two waiting.
let dismissals = 0
const dismiss = () => {
  if (!panel.open) return
  dismissals++
  panel.close()
}
const wasDismissed = () => {
  if (!dismissals) return false
  dismissals--
  return true
}
const close = () => {
  dismiss()
  if (session.game) titleFor(session.game.style)
}
function suit() {
  const f = Sound.state()
  const audible = f.music || f.fx || (session.room && bell.on())
  put('audio', ic(audible ? 'sound' : 'mute'))
  $('audio').style.color = audible ? '#ffda75' : ''
}
function audio() {
  const { fx, music, scene } = Sound.state()
  show(
    'sound',
    'Sound',
    `${bell.row()}<div class="row"><strong>${Score.titles[scene]}<small class="sub">Music follows your voyage</small></strong>${btn('music', music ? 'Stop music' : 'Play music', 'key main')}</div><div class="row"><strong>Effects<small class="sub">Travel and battle</small></strong>${btn('fx', fx ? 'Turn off' : 'Turn on', 'key main')}</div>${btn('mute', 'Mute all', 'wide')}`
  )
}

export { audio, close, dismiss, show, suit, wasDismissed }
