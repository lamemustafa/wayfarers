import { $, ic, planning, put } from '../runtime/core.mjs'

import { Sail } from './planning.mjs'

import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { over, ready } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { show } from '../ui/dialogs.mjs'
import { looking } from './access.mjs'
import { bell } from './bell.mjs'
import { canAct } from '../runtime/mode.mjs'

/** @type {typeof import("../table.mjs").Table} */
let Table
/** @type {typeof import("./replay.mjs").Film} */
let Film
/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
export function bindOnlineReview(ports) {
  ;({ Table, Film, Guide } = ports)
}

const PlanDesk = (() => {
  const count = () => session.history.flatMap((h) => h.orders || [h.order]).length
  const words = (n) => n + (n === 1 ? ' order' : ' orders')
  const lead = () => {
    let p = (session.game.first + session.game.round - 1) % session.game.count
    while (session.game.sides[p].dead) p = (p + 1) % session.game.count
    return p
  }
  const rules = (compact = false) => `<div class="planSteps">
 <section>${ic('foot', 24)}<div><strong>Move first</strong>Same tile? Both stay put and skip any work there.</div></section>
 <section>${ic('sword', 24)}<div><strong>Then fight</strong>Moving targets escape. Mutual attacks land once. A promotion or order that needs a hit waits for it. If the hit fails, that order is checked again.</div></section>
 </div>${compact ? '' : '<p class="caption">Other clashes rotate each round. Player ' + (lead() + 1) + ' goes first this round. Sending first gives no advantage.</p>'}`
  function help() {
    if (!canAct())
      return show(
        'parallel',
        'Planning together',
        '<p>' + Table.summary() + '</p>' + rules() + btn('close', 'Back to map', 'wide')
      )
    show(
      'parallel',
      'Plan together',
      Guide.welcome() + '<details><summary>What if our orders clash?</summary>' + rules() + '</details>'
    )
  }
  function review() {
    Sail.review(count(), rules())
  }
  function result() {
    return session.room.report ? Guide.recap() : help()
  }
  function receive(d, prior, restored) {
    if (!planning || over() || Guide.receive(d, prior, restored)) return
    if (d.locked) {
      if (!prior || !session.game.sides[session.player].dead)
        toast(
          session.game.sides[session.player].dead
            ? 'Capital lost · Watching'
            : 'Plan locked · Showing the start of this round',
          3300
        )
      return
    }
    if (!prior && !restored && !d.report && session.game.round === 1) return help()
    if (d.report && prior && prior.round !== session.game.round) {
      if (session.room.announce) bell.ring()
      if (session.room.feed.length) return Film.start(true)
      if (d.report.notes.length || d.report.lost) return result()
      toast('Round ' + session.game.round + ' · ' + words(d.report.done) + ' carried out. Plan again.', 3200)
    }
  }
  function hud() {
    if (!planning || over()) return
    if (canAct()) {
      // A press anywhere redraws this. Rebuilding the pressed button would make the browser drop its click.
      const label = 'Review<small>' + words(count()) + '</small>'
      if ($('end').innerHTML !== label) put('end', label)
      Table.draw()
      $('end').title = 'Check your orders and lock them in. Everyone moves after the last player locks.'
      put('activation', 'Plan · ' + ready().length + ' ready')
    } else if (looking()) status()
  }
  function status() {
    put(
      'end',
      session.room.lost
        ? 'Offline<small>Retrying…</small>'
        : (session.room.sending
            ? 'Locking…'
            : session.game.sides[session.player].dead
              ? 'Watching'
              : 'Locked') +
            '<small>' +
            session.room.sealed +
            ' of ' +
            session.room.total +
            ' in</small>'
    )
    $('end').title = 'Showing the start of the round. Plans resolve together.'
  }
  return { help, review, result, receive, hud, status, rules }
})()

export { PlanDesk }
