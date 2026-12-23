import { $, G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { folk } from './components.mjs'

const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
const gameTitle = () =>
  session.game.reason === 'noHumans'
    ? 'Both capitals fell'
    : session.game.reason === 'exile'
      ? 'Your realm fell'
      : session.game.winner === -1
        ? 'A divided coast'
        : session.game.winner === session.player && session.game.mode === 'solo'
          ? 'Your reign begins'
          : folk(session.game.winner)[0] +
            ([1, 3].includes(G.clan(session.game, session.game.winner)) ? ' win' : ' wins')
function toast(msg, ms = 1450) {
  clearTimeout(session.noticeTimer)
  $('toast').textContent = msg
  $('toast').hidden = false
  session.noticeTimer = setTimeout(() => ($('toast').hidden = true), ms)
}
function add(msg) {
  session.notes.push([session.game.round, msg])
}

export { add, clamp, gameTitle, toast }
