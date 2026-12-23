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
const close = () => {
  if (panel.open) panel.close()
  if (session.game) titleFor(session.game.style)
}
function suit() {
  const f = Sound.state()
  const audible = f.music || f.fx || (session.room && bell.on())
  put('audio', ic(audible ? 'sound' : 'mute'))
  $('audio').style.color = audible ? '#ffda75' : ''
}
function audio() {
  const { fx, music, resume, scene } = Sound.state()
  show(
    'sound',
    'Sound',
    `${bell.row()}<div class="row"><strong>${Score.titles[scene]}<small class="sub">Music follows your voyage</small></strong>${btn('music', music ? 'Stop music' : resume ? 'Resume' : 'Play music', 'key main')}</div><div class="row"><strong>Effects<small class="sub">Travel and battle</small></strong>${btn('fx', fx ? 'Turn off' : 'Turn on', 'key main')}</div>${btn('mute', 'Mute all', 'wide')}`
  )
}

export { audio, close, show, suit }
