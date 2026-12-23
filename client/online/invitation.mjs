import { $, G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn, folk, pic } from '../ui/components.mjs'
import { show } from '../ui/dialogs.mjs'
import { canAct, watching } from '../runtime/mode.mjs'

/** @type {typeof import("../harbour.mjs").Harbour} */
let Harbour
export function bindOnlineInvitation(ports) {
  ;({ Harbour } = ports)
}

function invite() {
  if (session.room?.shared) return Harbour.gameInfo()
  if (!session.room) return
  const base = location.origin + location.pathname + '#table=' + session.room.code + '.'
  const list = session.room.links || [session.room.ticket]
  const row = (i, label, copy = 'Copy') =>
    '<div class="seatLink"><label for="seatLink' +
    i +
    '">' +
    label +
    '</label><input id="seatLink' +
    i +
    '" readonly onclick="this.select()" value="' +
    base +
    list[i] +
    '">' +
    btn('copySeat:' + i, copy, 'key', 'aria-label="Copy link for ' + label + '"') +
    '</div>'
  const you = watching()
      ? 'Spectator'
      : 'Player ' + (session.room.seat + 1) + ' · ' + folk(session.player)[0],
    n = session.game.count - session.game.humans
  const count = session.game.humans + ' people' + (n ? ' and ' + n + (n === 1 ? ' bot' : ' bots') : '')
  const who = session.room.links
    ? list
        .slice(1, session.game.humans)
        .map((_, i) => row(i + 1, 'Player ' + (i + 2) + ' · ' + folk(i + 1)[0]))
        .join('')
    : row(0, you)
  show(
    'invite',
    session.room.links ? 'Invite friends' : 'Your link',
    `<div class="wifiShare">
 <div class="hostName">${watching() ? ic('map', 31) : pic('roots' + G.clan(session.game, session.player))}<div><strong>${you}</strong><small>${count} · Round ${session.game.round}</small></div></div>
 ${session.room.links ? row(0, 'Your link · keep private') : ''}
 <p>${session.room.links ? 'Send each friend their own link. Open the link on any device.' : 'Keep this link to come back on this device.'}</p>${who}
 <p id="copyNote" role="status"></p>
 ${btn('close', canAct() ? 'Play my turn' : 'View map', 'wide main')}
 <p>${watching() ? 'The map updates after each turn.' : 'End turn sends your moves. ' + (n ? 'Bots play automatically. ' : '') + 'Reloading drops moves you haven’t sent.'}</p>
 ${session.room.links ? '<details><summary>Invite a spectator</summary>' + row(session.game.humans, 'Spectator') + '<p>Only share the spectator link if everyone agrees. It shows the entire map.</p></details>' : ''}
 <p class="caption">Only share this invitation with friends you trust.</p></div>`
  )
}
async function copySeat(i) {
  const el = $('seatLink' + i)
  if (!el) return
  let copied = false
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(el.value)
      copied = true
    }
  } catch {}
  if (!copied) {
    el.focus()
    el.select()
    el.setSelectionRange(0, el.value.length)
    try {
      copied = document.execCommand('copy')
    } catch {}
  }
  if ($('copyNote'))
    $('copyNote').textContent = copied
      ? session.room.links && i === 0
        ? 'Your private link copied. Keep it for yourself.'
        : session.room.links && i === session.game.humans
          ? 'Spectator link copied. It shows the entire map.'
          : session.room.links
            ? 'Player ' + (i + 1) + ' link copied. Send it only to that player.'
            : 'Your link copied. Keep it for yourself.'
      : 'Link selected. Press and hold to copy, or use ⌘C / Ctrl+C.'
}

export { copySeat, invite }
