import { $, S, ic, planning } from '../runtime/core.mjs'
import { FirstPlay } from '../guide/first-round.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, folk, pic } from './components.mjs'
import { over } from '../runtime/selectors.mjs'
import { show } from './dialogs.mjs'
import { challenge } from '../setup/share.mjs'
import { edition } from '../setup/opening.mjs'
import { formatNames } from '../setup/preset.mjs'
import { canAct, watching } from '../runtime/mode.mjs'
import { cameraDeck } from '../spectate/playback.mjs'

/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
export function bindUiMenu(ports) {
  ;({ Guide } = ports)
}

$('broadcast').addEventListener('click', () => {
  if (session.clean) {
    session.clean = false
    cameraDeck()
  }
})

try {
  const pref = localStorage.getItem('starwake.confirmReady.v1')
  if (pref != null) session.endGuard = pref === 'on'
} catch {}
const guardTurn = () => session.endGuard ?? (session.game.round <= 3 && !session.tutorial)
function menu() {
  show(
    'menu',
    'Wayfarers',
    `<p class="caption">${S.lands[session.game.land]} · ${S.sizes[session.game.size][0]} · ${session.game.chart ? 'Private map' : 'Map ' + session.game.seed} · ${formatNames[session.game.style]}</p>` +
      (planning && session.room && !over() ? btn('council', 'Diplomacy & clock', 'wide main') : '') +
      (session.room?.feed?.length
        ? btn('replay', 'Watch last round', 'wide') +
          btn('turnEvents', 'What changed · ' + session.room.feed.length, 'wide')
        : '') +
      (planning
        ? (canAct()
            ? btn(
                Guide.on ? 'guide:skip' : 'guide:start',
                Guide.on ? 'Stop guide' : 'Guide my turn',
                'wide'
              ) +
              Guide.routeButton() +
              FirstPlay.modeButton()
            : '') +
          btn('planHelp', 'How planning works', 'wide') +
          (session.room.report ? btn('planReport', 'Last round’s results', 'wide') : '') +
          btn('invite', 'Planning link &amp; seat key', 'wide')
        : session.room?.shared
          ? (canAct() ? btn('har:pause', 'Save &amp; pause', 'wide main') : '') +
            btn('invite', 'Room link &amp; seat key', 'wide')
          : session.room
            ? btn(
                'invite',
                session.room.links ? 'Invite friends · room links' : 'My player link',
                'wide main'
              ) + btn('leave', 'Leave room', 'wide')
            : btn('new', 'New world', 'wide main')) +
      (!session.room && canAct() && session.game.mode === 'solo'
        ? btn('learn', ic('foot', 20) + ' Learn to play · practice safely', 'wide')
        : '') +
      (canAct()
        ? btn('openings', 'Plan this turn', 'wide') +
          btn('homeland', folk(session.player)[0] + ' · Homeland', 'wide') +
          btn('fleet', 'Fleet & ports', 'wide')
        : '') +
      (canAct() && !planning
        ? btn(
            'endGuard',
            'Ask before skipping crews · ' +
              (session.endGuard === null ? 'First 3 rounds' : guardTurn() ? 'On' : 'Off'),
            'wide',
            'aria-pressed="' + guardTurn() + '"'
          )
        : '') +
      btn('guide', 'How to play', 'wide') +
      btn('pearLive', pic('pear7a') + ' An orchard story', 'wide pearOpen') +
      (session.game.mode === 'solo'
        ? btn(
            'swift',
            ic('next', 18) +
              (session.swift
                ? 'Quick turns on · Show rival moves'
                : 'Quick turns off · Skip rival animations'),
            'wide',
            'aria-pressed="' + session.swift + '"'
          )
        : '') +
      (watching()
        ? btn('audio', 'Music and effects', 'wide') +
          btn('clean', 'Hide controls · tap scores to restore', 'wide')
        : '') +
      btn('goal', 'Standings', 'wide') +
      btn('log', 'Turn history', 'wide') +
      btn('grid', v.grid ? 'Hide grid' : 'Show grid', 'wide') +
      (planning
        ? '<p class="caption">Your game saves online. Return in this browser. <a href="./">Main menu</a></p>'
        : session.room?.shared
          ? '<p class="caption">End turn saves your moves online. Return with the same room link in this browser.</p>'
          : session.room
            ? '<p class="caption">End turn sends your moves. Use the same link to come back. Reloading drops unsent moves.</p>'
            : challenge() +
              `<p class="caption">A friend can play this start with your code.</p><small class="edition">Wayfarers · ${edition}</small>`)
  )
}

export { guardTurn, menu }
