import { primary } from '../persistence/keys.mjs'
import { $, S, ic, planning } from '../runtime/core.mjs'
import { FirstPlay } from '../guide/first-round.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, folk } from './components.mjs'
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
  const g = session.game,
    room = session.room,
    live = planning && room,
    playing = canAct(),
    watch = watching()
  const expanded = !!document.querySelector('#panel[open][data-kind=menu] #playPrefs[open]')
  const fold = (label, html, prefs = false) =>
    html
      ? '<details class="moreRules" ' +
        (prefs ? 'id="playPrefs"' + (expanded ? ' open' : '') : '') +
        '><summary>' +
        label +
        '</summary>' +
        html +
        '</details>'
      : ''
  const item = (key, label) => btn(key, label + ic('next', 17), 'menuLink')
  const toggle = (key, label, on, value = on ? 'On' : 'Off') =>
    btn(key, label + '<b>' + value + '</b>', 'menuLink', 'aria-pressed="' + on + '"')
  const caption = `<p class="caption">${S.lands[g.land]} · ${S.sizes[g.size][0]} · ${g.chart ? 'Private map' : 'Map ' + g.seed} · ${formatNames[g.style]}</p>`
  const past =
    (room?.feed?.length
      ? item('replay', 'Watch last round') + item('turnEvents', 'What changed · ' + room.feed.length)
      : '') +
    (live && room.report ? item('planReport', 'Round results') : '') +
    (session.notes.length ? item('log', 'Turn history') : '')
  const host = live
    ? (!over() ? item('council', 'Diplomacy & clock') : '') + item('invite', 'Room link & seat key')
    : room?.shared
      ? (playing ? item('har:pause', 'Save & pause') : '') + item('invite', 'Room link & seat key')
      : room
        ? item('invite', room.links ? 'Invite friends' : 'My player link') + item('leave', 'Leave room')
        : ''
  const tools =
    (live && playing
      ? item(Guide.on ? 'guide:skip' : 'guide:start', Guide.on ? 'Stop guide' : 'Guide my turn') +
        Guide.routeButton()
      : '') +
    (playing ? item('openings', 'Plan this turn') : '') +
    item('goal', g.style === 'dominion' && !over() ? 'Victory & capitals' : 'Standings') +
    (playing ? item('fleet', 'Fleet & ports') : '')
  const help =
    (!room && playing && g.mode === 'solo' ? item('learn', 'Guided practice') : '') +
    item('guide', 'How to play') +
    (live ? item('planHelp', 'How planning works') : '') +
    (playing ? item('homeland', folk(session.player)[0] + ' · Your people') : '') +
    item('pearLive', 'The Pearward story')
  const settings =
    (live && playing ? FirstPlay.modeButton() : '') +
    (playing && !planning
      ? toggle(
          'endGuard',
          'Warn before skipping crews',
          guardTurn(),
          session.endGuard == null ? 'First 3 rounds' : guardTurn() ? 'On' : 'Off'
        )
      : '') +
    (g.mode === 'solo' ? toggle('swift', 'Show rival moves', !session.swift) : '') +
    toggle('grid', 'Tile grid', v.grid)
  const saved = live
    ? 'Return here in this browser after your orders show as saved.'
    : room?.shared
      ? 'End turn saves your moves online. Reopen your room link in this browser.'
      : room
        ? 'End turn sends your moves. Reloading drops unsent moves.'
        : session.canSave
          ? 'Your game saves in this browser.'
          : 'Saving is unavailable. Keep this tab open.'
  show(
    'menu',
    'Wayfarers',
    caption +
      (watch
        ? item('audio', 'Music and effects') + item('clean', 'Hide controls · tap scores to restore')
        : '') +
      host +
      tools +
      fold('Help & stories', help) +
      fold('Game settings', settings, true) +
      fold('History & replay', past) +
      (!room
        ? fold(
            'New game & sharing',
            btn('new', 'Set up a new game', 'wide') +
              challenge() +
              '<p class="caption">A coast code starts a separate game on this map.</p><small class="edition">Wayfarers · ' +
              edition +
              '</small>'
          )
        : '') +
      '<p class="caption">' +
      saved +
      ((live || (!room && session.canSave && !session.tutorial)) && location.origin === primary
        ? ' <a href="./#send" target="_blank" rel="noopener noreferrer">Play on another device</a>'
        : '') +
      (live
        ? ' <a href="./">Main menu</a>'
        : !room && session.canSave && location.origin === primary
          ? ' <a href="./#saves">My saved games</a>'
          : '') +
      '</p>'
  )
}
export { guardTurn, menu }
