import { G, panel } from '../runtime/core.mjs'
import { followUp } from '../combat/follow-up.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { select } from '../runtime/selection.mjs'
import { targetList } from '../combat/targeting.mjs'
import { v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { active, over, ready } from '../runtime/selectors.mjs'
import { save } from '../persistence/local.mjs'
import { home, inBounds, paint, zoom } from '../map/camera.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { knownSide } from '../objectives/progress.mjs'
import { threatText } from '../objectives/race.mjs'
import { aim, cancel } from '../combat/aim.mjs'
import { commit } from '../orders/commit.mjs'
import { end } from '../runtime/turns.mjs'
import { restart } from '../setup/start.mjs'
import { canAct } from '../runtime/mode.mjs'
import { submitTurn } from '../transport.mjs'
import { score } from '../objectives/score.mjs'
import { guardTurn } from '../ui/menu.mjs'
import { unhandled } from './pass.mjs'

export function handleBattle({ code, k, b, j }) {
  if (['plus', 'minus', 'fit', 'home'].includes(k)) {
    if (k === 'fit') {
      v.cam = { fit: true }
      paint()
    } else if (k === 'home') home()
    else zoom(k === 'plus' ? 1.32 : 1 / 1.32)
    inBounds()
    save()
    return
  }

  if (k === 'followHit') {
    if (panel.open || v.busy || v.aim || v.mode !== 'unit' || !canAct() || session.tutorial) return
    const next = followUp(G, session.game, session.player, active(), session.history.at(-1)?.order)
    if (
      !next ||
      next.crew.id !== j ||
      next.hit.j !== Number(code.split(':')[2]) ||
      !G.legal(session.game, next.hit)
    )
      return
    select(next.crew.at, 'unit')
    return Tactics.open('attack', next.hit.j)
  }
  if (k === 'pickHit' && panel.open && panel.dataset.kind === 'targets' && canAct() && !v.busy) {
    const choice = v.opts.find((a) => a.k === 'hit' && a.j === j && G.legal(session.game, a))
    close()
    if (choice) aim(choice)
    return
  }
  if (v.aim && !['aim', 'cycle', 'strike', 'cancel', 'end', 'confirm', 'fightInfo'].includes(k)) cancel()
  if (k === 'strike') return commit(v.aim)
  if (k === 'aim' || k === 'cycle') return targetList()
  if (k === 'cancel') {
    cancel()
    return
  }
  if (k === 'end') {
    if (!canAct() && !over()) return
    session.checkStep = false
    if (over()) {
      if (session.room && session.history.length) submitTurn()
      else if (session.room) score()
      else restart(session.game.settings)
      return
    }
    let danger = session.game.sides.some(
      (z, p) =>
        p !== session.player &&
        (knownSide(p) || (G.wake(session.game) && session.game.pending.includes(p))) &&
        G.claim(session.game, p)
    )
    if (!session.history.length || danger || v.aim || (guardTurn() && ready().length)) {
      show(
        'confirm',
        danger ? (G.wake(session.game) ? 'Leave the lights?' : 'Yield the crown?') : 'End turn?',
        `<p>${ready().length ? ready().length + (ready().length === 1 ? ' crew can' : ' crews can') + ' still act. ' : ''}${danger ? threatText() : v.aim ? 'Your attack is only a preview.' : ready().length ? 'End turn skips their unused moves and actions. Choose Next crew to keep playing.' : session.room ? 'Send your moves to the next player. Sent orders are final.' : 'End your turn to let your rivals move.'}</p><div class="actions">${ready().length && !v.aim && !danger ? btn('next', 'Next crew', 'wide main') + btn('close', 'Back', 'wide') : btn('close', 'Back', 'wide main')}${btn('confirm', 'End turn', 'wide')}</div>`
      )
    } else end()
    return
  }
  if (k === 'confirm') {
    end()
    return
  }
  return unhandled
}
