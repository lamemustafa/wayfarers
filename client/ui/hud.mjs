import { $, G, ic, planning, put, relabel } from '../runtime/core.mjs'
import { Table } from '../table.mjs'
import { PlanDesk } from '../online/review.mjs'
import { CatchUp } from '../online/catch-up.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { gkeys, names } from './components.mjs'
import { active, army, over, rally, ready, townReady } from '../runtime/selectors.mjs'
import { suit } from './dialogs.mjs'
import { holdTitle, knownSide } from '../objectives/progress.mjs'
import { raceBar } from '../objectives/race.mjs'
import { looking } from '../online/access.mjs'
import { waitStatus } from '../online/waiting.mjs'
import { guidance } from '../economy/budget.mjs'
import { nextChoice } from '../orders/next.mjs'
import { canAct } from '../runtime/mode.mjs'
import { guardTurn } from './menu.mjs'

function hud() {
  const h = session.game.sides[session.player],
    income = G.income(session.game, session.player)
  $('goal').dataset.style = session.game.style
  $('goal').title = 'Objective and standings'
  for (const id of ['goal', 'purse']) $(id).setAttribute('aria-haspopup', 'dialog')
  $('purse').title =
    'Deliveries and supply routes · ' +
    h.stock.map((n, i) => names[i] + ' ' + n + ', +' + income[i] + ' per turn').join(' · ')
  $('purse').setAttribute('aria-label', $('purse').title)
  put(
    'purse',
    h.stock
      .map(
        (n, i) =>
          `<span class="resource"><span class="resourceName">${names[i]}</span><span class="balance">${ic(gkeys[i], 17)}<b>${n}</b></span>${income[i] ? '<small>+' + income[i] + '</small>' : ''}</span>`
      )
      .join('')
  )

  const danger =
    !over() &&
    session.game.sides.some(
      (t, p) =>
        p !== session.player &&
        (knownSide(p) || (G.wake(session.game) && session.game.pending.includes(p))) &&
        G.claim(session.game, p)
    )
  put('goal', raceBar())
  // PlanDesk labels both buttons while orders are planned. Write each label once.
  const planned = planning && canAct() && !over()
  if (!planned)
    relabel(
      'activation',
      looking()
        ? 'My units · ' + army().length
        : !canAct()
          ? ''
          : session.room?.announce
            ? 'Your turn'
            : session.room
              ? 'P' + (session.player + 1) + ' · ' + ready().length + ' ready'
              : (rally() != null ? ic('flag', 14) : '') + 'Ready ' + ready().length + '/' + army().length
    )
  $('goal').setAttribute(
    'aria-label',
    'Victory and rivals · ' +
      guidance() +
      ' ' +
      $('goal').innerText +
      (session.game.style === 'dominion'
        ? ' · Take rival capitals'
        : ' · ' + holdTitle(G.tally(session.game, session.player)))
  )
  if (!planned)
    relabel(
      'end',
      v.busy && session.game.turn !== session.player
        ? 'Skip' + ic('next', 19)
        : over()
          ? session.room
            ? 'Scores'
            : 'Rematch'
          : session.room && !canAct()
            ? session.room.sending
              ? 'Sending'
              : 'Waiting'
            : 'End turn' +
              (ready().length
                ? '<small>' + ready().length + (ready().length === 1 ? ' crew' : ' crews') + ' ready</small>'
                : session.room
                  ? '<small>Send moves</small>'
                  : session.game.mode === 'solo' && session.game.round === 1
                    ? '<small>Bots move next</small>'
                    : ic('next', 18))
    )
  const available = canAct() && !v.busy && ready().length > 0
  $('end').classList.toggle('later', !!available)
  $('next').classList.toggle(
    'suggest',
    !!available &&
      !v.aim &&
      !(v.mode === 'unit' && active()?.p === session.player && v.opts.some((a) => G.afford(session.game, a)))
  )
  const nextKind = canAct() && !v.busy && !session.tutorial ? nextChoice()?.[1] : null
  const which = looking() ? 'Next unit' : nextKind === 'unit' ? 'Next crew' : nextKind ? 'Next town' : 'Next'
  if ($('next').dataset.kind !== which) {
    put('next', ic('next') + '<span>' + which + '</span>')
    $('next').dataset.kind = which
  }
  $('next').setAttribute(
    'aria-label',
    nextKind ? which + ' with an available action' : 'Select the next ready crew or town'
  )
  $('end').title =
    canAct() && ready().length
      ? 'End turn with ' +
        ready().length +
        ' ready. ' +
        (guardTurn() ? 'You’ll be asked first.' : 'Enable confirmation in the menu.')
      : ''
  $('end').disabled = (v.busy && session.game.turn === session.player) || (!v.busy && !canAct() && !over())
  $('activation').setAttribute(
    'aria-label',
    (session.room ? 'Player ' + (session.player + 1) + '. ' : '') +
      ready().length +
      ' of ' +
      army().length +
      ' crews ready. Open the crew list.'
  )
  $('end').classList.toggle('waitingSeat', !!session.room && !canAct() && !over())
  $('research').disabled = !!session.room && !canAct()
  $('next').disabled = v.busy || !canAct() || (!ready().length && !townReady().length)
  $('research').classList.toggle(
    'ready',
    !v.busy && canAct() && G.choices(session.game).some((a) => G.afford(session.game, a))
  )
  $('cities').classList.toggle('ready', !v.busy && !over() && townReady().length > 0)
  if (looking()) {
    $('activation').setAttribute('aria-label', 'View all ' + army().length + ' of my units')
    $('research').disabled = false
    $('next').disabled = !army().length
    $('next').setAttribute('aria-label', 'Inspect the next unit without moving')
    waitStatus()
  }
  $('activation').classList.toggle('turnArrived', !!(session.room?.announce && canAct()))
  if (planning) {
    PlanDesk.hud()
    Table.draw()
  }
  CatchUp.hud()
  suit()
}

export { hud }
