import { $, G, ic, panel } from './runtime/core.mjs'
import { Stands } from './online/spectator.mjs'
import { Tactics } from './combat/tactics.mjs'
import { Film } from './online/replay.mjs'
import { PlanDesk } from './online/review.mjs'
import { session } from './runtime/session.mjs'
import { v } from './runtime/preferences.mjs'
import { btn, pic } from './ui/components.mjs'
import { active, over, seat } from './runtime/selectors.mjs'
import { toast } from './ui/notifications.mjs'
import { close, show } from './ui/dialogs.mjs'
import { choose, sync } from './runtime/selection.mjs'

import { sendTable, watchTable } from './online/request.mjs'

/** @type {typeof import("./harbour.mjs").Harbour} */
let Harbour
/** @type {typeof import("./transport.mjs").useTable} */
let useTable
export function bindTable(ports) {
  ;({ Harbour, useTable } = ports)
}

const Table = (() => {
  let ticker,
    tickId,
    latest,
    seenVersion,
    sequence = 0,
    queue = Promise.resolve(),
    button,
    seenNotice,
    writing = 0,
    offline = false,
    confirmed = 0,
    unconfirmed = false,
    blocked = false,
    shownCover = false
  const paceName = (p) => (p ? (p === 180 ? '3 min' : p + ' sec') : 'No clock')
  const rules = (c) =>
    (c.quiet ? c.quiet + ' peaceful rounds' : 'Fight from the start') + ' · ' + paceName(c.pace)
  const pace = () =>
    session.room.policy.pace
      ? session.room.policy.pace + Math.min(45, Math.floor((session.game.round - 1) / 6) * 15)
      : 0
  const left = () =>
    session.room?.until ? Math.max(0, Math.ceil((session.room.until - performance.now()) / 1000)) : null
  const waiting = () => (session.room?.locked && session.room.cover) || 0
  const canCover = () => !!waiting() && performance.now() >= waiting()
  const format = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
  const summary = () =>
    session.room.total < 2
      ? 'No timer. Lock to play against the bots.'
      : !session.room.policy.pace
        ? 'No deadline. The round plays when everyone locks.'
        : 'First lock starts a ' +
          pace() +
          ' second clock for everyone still planning. Add 45 seconds once. At zero, the host plays your last saved orders, or waits in place if you have none.'
  const opening = () => session.game.round <= session.game.quiet
  const offer = () => session.room?.neighbors?.find((x) => x.offer === x.p)
  const name = (q) => G.peoples[G.clan(session.game, q)][0]
  const brief = () =>
    opening()
      ? 'No attacks through round ' + session.game.quiet + '. Scout, build and train.'
      : 'Agreements start next round. Orders already planned for this round still count.'
  const headline = () =>
    offer()
      ? 'Peace offer'
      : opening()
        ? 'Truce · ' + (session.game.quiet - session.game.round + 1) + ' left'
        : session.room.neighbors?.find((x) => x.deal)
          ? 'Peace deals'
          : 'Diplomacy'
  function draw() {
    if (!button || Stands.active) return
    button.hidden =
      !session.room?.shared ||
      !session.game ||
      over() ||
      v.busy ||
      !!v.aim ||
      document.body.classList.contains('onQuay')
    if (button.hidden) return
    const n = left(),
      timer = n == null ? '' : format(n)
    const count = session.history.reduce((n, h) => n + (h.orders?.length || 1), 0)
    const saved = Math.min(count, confirmed),
      missing = count - saved
    const pending = offline || unconfirmed || blocked
    const label = blocked
      ? 'Review orders'
      : offline
        ? 'Reconnecting'
        : canCover()
          ? 'Stop waiting'
          : headline()
    const progress = missing || writing || pending ? saved + ' of ' + count + ' saved' : count + ' saved'
    const notice = session.room.sending ? 'Locking…' : session.room.locked ? 'Locked' : count ? progress : ''
    const secondary = [timer ? timer + ' left' : '', notice].filter(Boolean).join(' · ')
    const html =
      ic('flag', 16) + '<span>' + label + (secondary ? '<small>' + secondary + '</small>' : '') + '</span>'
    if (button.dataset.label !== label + secondary) {
      button.innerHTML = html
      button.dataset.label = label + secondary
    }
    button.setAttribute('aria-label', 'Diplomacy and turn clock. ' + label + '. ' + secondary)
    button.classList.toggle('urgent', blocked || offline || (n != null && n <= 15))
    button.classList.toggle('offered', !!offer())
    const status = session.room.locked
      ? 'Locked'
      : session.room.sending
        ? 'Confirming lock…'
        : blocked
          ? 'Another tab changed your orders. Check the saved plan.'
          : (count ? progress : 'No orders yet') +
            (offline ? ' · Reconnecting' : '') +
            (missing && pending ? ' · Keep this tab open' : missing ? ' · Saving…' : '')
    for (const node of document.querySelectorAll('[data-trial-time]')) {
      const text = (timer ? timer + ' left · ' : '') + status
      if (node.textContent !== text) node.textContent = text
    }
    if (canCover() !== shownCover) {
      shownCover = canCover()
      if (panel.open && panel.dataset.kind === 'council') return talk(true)
      if (shownCover && !panel.open && !Film.active)
        toast('Still waiting. Tap the flag to let a bot play the missing seat.', 5000)
    }
    if ($('filmTimer')) $('filmTimer').textContent = timer ? 'Time left ' + timer : ''
    if (n != null && n <= 15 && n > 0 && seenNotice !== session.room.version) {
      seenNotice = session.room.version
      if (!panel.open && !Film.active) toast('Time left · ' + timer + ' · Tap the flag for more time', 3500)
    }
  }
  function activeData(d) {
    if (!d || !session.room || d.version !== session.room.version || d.seq < (session.room.seq || 0)) return
    const old = offer(),
      former = session.room.until
    Object.assign(session.room, {
      seq: d.seq,
      policy: d.policy,
      sealed: d.sealed,
      total: d.total,
      neighbors: d.neighbors,
      extended: d.extended,
      cover: d.cover ? performance.now() + d.cover - d.now : 0,
      until: d.deadline ? performance.now() + Math.max(0, d.deadline - d.now) : 0,
    })
    if (!former && session.room.until && !session.room.locked && !panel.open && !Film.active)
      toast('First plan locked · ' + format(left()) + ' to finish', 2600)
    if (!old && offer() && !panel.open && !Film.active)
      toast(name(offer().p) + ' offered peace. Tap the flag.', 3300)
    draw()
  }
  function setup(d) {
    if (!button) {
      button = document.createElement('button')
      button.id = 'tableBtn'
      button.dataset.op = 'council'
      document.querySelector('main').append(button)
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) follow(true)
      })
      window.addEventListener('online', () => follow(true))
    }
    clearTimeout(tickId)
    clearInterval(ticker)
    latest = JSON.stringify(d.draft || [])
    seenVersion = d.version
    sequence++
    writing = 0
    offline = false
    confirmed = d.accepted ?? d.draft?.flat().length ?? 0
    unconfirmed = false
    blocked = false
    session.room.until = 0
    session.room.neighbors = []
    session.room.seq = 0
    activeData(d)
    if (!over()) {
      ticker = setInterval(draw, 350)
      follow()
    }
  }
  function update(d, r, version) {
    if (session.room !== r || r.version !== version || !session.game) return
    if (d.s || d.watching) {
      // The lock response may already have installed this exact board while
      // a background read was in flight. Keep the camera and selection intact.
      if (r.locked && d.locked && d.version === version) return
      if (v.busy || r.sending) {
        setTimeout(() => update(d, r, version), 120)
        return
      }
      if (Film.active) Film.stop(false)
      useTable(d)
    } else {
      const old = JSON.stringify([r.neighbors, r.extended, !!r.until, r.sealed])
      activeData(d)
      if (
        panel.open &&
        panel.dataset.kind === 'council' &&
        JSON.stringify([r.neighbors, r.extended, !!r.until, r.sealed]) !== old
      )
        talk(true)
    }
  }
  function follow(now = false) {
    clearTimeout(tickId)
    if (!session.room || !session.game || over() || session.room.locked) return
    const r = session.room,
      version = session.room.version
    tickId = setTimeout(
      async () => {
        if (session.room !== r || version !== r.version || r.locked || over()) return
        if (!r.sending && !r.trialReading)
          try {
            r.trialReading = true
            const d = await watchTable(
              { op: 'status', code: r.code, ticket: r.ticket, version, locked: false },
              4500
            )
            offline = false
            update(d, r, version)
            if (latest === null && r.version === version && !r.sending && !r.locked && !writing && !v.busy)
              Harbour.remember()
          } catch {
            offline = true
            draw()
          } finally {
            r.trialReading = false
          }
        if (session.room === r && version === r.version) follow()
      },
      now ? 0 : document.hidden ? 3400 : session.room.until ? 730 : 1550
    )
  }
  // The board is an optimistic preview restricted to already disclosed
  // cells. Only an acknowledgement for this prefix can lift the fog.
  function install(r, version, tag, preview) {
    if (session.room !== r || r.version !== version || tag !== sequence || r.sending || r.locked || !preview)
      return
    if (v.busy || v.aim || Film.active || Tactics.active) {
      setTimeout(() => install(r, version, tag, preview), 110)
      return
    }
    session.game = preview
    session.world = G.W(session.game)
    if (
      (v.mode === 'unit' && active()?.p !== session.player) ||
      (v.mode === 'town' && seat()?.p !== session.player)
    )
      choose()
    sync()
  }
  function draft(groups) {
    if (
      !session.room ||
      session.room.locked ||
      session.room.sending ||
      !session.game ||
      over() ||
      seenVersion !== session.room.version
    )
      return
    const encoded = JSON.stringify(groups)
    if (latest === encoded) return
    latest = encoded
    const r = session.room,
      version = r.version,
      tag = ++sequence,
      n = groups.flat().length
    const current = () => session.room === r && r.version === version && !r.sending && !r.locked
    writing++
    draw()
    queue = queue
      .catch(() => {})
      .then(async () => {
        if (!current() || tag !== sequence) return
        try {
          const d = await sendTable({ op: 'draft', code: r.code, ticket: r.ticket, version, groups }, 6500)
          if (!current()) return
          if (d.s || d.watching) {
            update(d, r, version)
            return
          }
          if (d.version !== version || d.accepted !== n) throw Error('Receipt mismatch')
          confirmed = Math.max(confirmed, d.accepted)
          offline = false
          unconfirmed = false
          blocked = false
          update(d, r, version)
          install(r, version, tag, d.preview)
        } catch (err) {
          if (!current() || tag !== sequence) return
          latest = null
          unconfirmed = true
          offline = true
          if (err.message === 'conflict')
            try {
              const fresh = await sendTable({ op: 'read', code: r.code, ticket: r.ticket }, 6500)
              if (!current() || tag !== sequence) return
              if (fresh.watching || fresh.locked || fresh.version !== version) {
                update(fresh, r, version)
                return
              }
              const saved = fresh.draft?.flat() || [],
                mine = groups.flat()
              if (!saved.every((a, i) => mine[i] && G.same(a, mine[i]))) {
                // Never silently discard a different device's accepted plan.
                blocked = true
                update(fresh, r, version)
                toast('Orders changed in another tab. Showing the saved plan.', 4600)
              }
            } catch {}
        }
      })
      .finally(() => {
        if (r === session.room && r.version === version) {
          writing = Math.max(0, writing - 1)
          draw()
        }
      })
  }
  const extend = () =>
    session.room.until && !session.room.extended && left() > 0
      ? btn('moreTime', 'Add 45 seconds', 'wide')
      : ''
  function absent() {
    if (!waiting()) return ''
    const missing = session.room.total - session.room.sealed
    const who = missing === 1 ? '1 player has' : missing + ' players have'
    if (canCover())
      return (
        `<p>${who} not locked for an hour. A bot can play for them until they return. Orders they saved still count.</p>` +
        btn('cover', 'Let a bot play', 'wide main')
      )
    const minutes = Math.ceil((waiting() - performance.now()) / 60000)
    return `<p class="caption">${who} not locked yet. A bot can play for them in ${minutes} min.</p>`
  }
  function leaving() {
    show(
      'leaving',
      'Leave this game?',
      '<p>A bot plays your tribe from now on. You can’t come back to this seat.</p>' +
        btn('resign:yes', 'Leave for good', 'wide attack') +
        btn('council', 'Keep playing', 'wide')
    )
  }
  async function resign() {
    const { code, ticket } = session.room
    try {
      useTable(await sendTable({ op: 'resign', code, ticket }, 9000))
    } catch {
      toast('Could not confirm. Try again.', 3800)
    }
  }
  function neighbors() {
    if (!session.room.neighbors?.length)
      return '<p class="caption">No one to negotiate with yet. Both sides must have spotted each other in a resolved round.</p>'
    return session.room.neighbors
      .map((x) => {
        const p = x.p,
          act = (op, text, style = '') => btn('deal:' + p + ':' + op, text, style)
        let message = '',
          buttons = ''
        if (x.deal)
          message =
            (x.deal.from > session.game.round ? 'Peace starts next round' : 'At peace') +
            ' · through round ' +
            x.deal.until
        else if (x.offer === p) {
          message = 'Offers two rounds of peace'
          buttons = act('accept', 'Accept', 'main') + act('decline', 'Decline')
        } else if (x.offer === session.player) {
          message = 'Waiting for an answer'
          buttons = act('withdraw', 'Withdraw')
        } else if (session.game.round < session.game.quiet)
          message = 'Talks open in round ' + session.game.quiet
        else if (x.blockedUntil >= session.game.round)
          message =
            (x.decision === 'declined' ? 'Declined. ' : x.decision === 'withdrawn' ? 'Withdrawn. ' : '') +
            'Talk again in round ' +
            (x.blockedUntil + 1)
        else {
          message = 'Rounds ' + (session.game.round + 1) + ' and ' + (session.game.round + 2)
          buttons = act('offer', 'Offer peace', 'main')
        }
        return (
          '<section class="parley"><div>' +
          pic('roots' + G.clan(session.game, p)) +
          '<div><strong>' +
          name(p) +
          (x.bot ? ' · Bot' : '') +
          '</strong><small>' +
          message +
          '</small></div></div>' +
          (buttons ? '<div class="pactActions">' + buttons + '</div>' : '') +
          '</section>'
        )
      })
      .join('')
  }
  function talk(keep = false) {
    const scroll = keep ? panel.scrollTop : 0
    show(
      'council',
      'Diplomacy',
      `<div class="clockLine"><b data-trial-time></b><small>${session.room.sealed} of ${session.room.total} locked</small></div>` +
        absent() +
        extend() +
        '<p>' +
        brief() +
        '</p>' +
        neighbors() +
        '<details><summary>Peace and the clock</summary><p>No strikes, sieges or blockades between partners. Both can move and settle. A crew still occupies its tile. Offers expire when the round resolves. A deal lasts two rounds, then you must wait one round before renewing.</p><p>' +
        summary() +
        '</p></details>' +
        (session.room.feed.length
          ? btn('replay', 'Replay round ' + session.room.report.round, 'wide main') +
            btn('turnEvents', 'Review locations', 'wide')
          : '') +
        btn('close', 'Back to map', 'wide') +
        (over() ? '' : btn('resign', 'Leave this game', 'linkBtn'))
    )
    panel.scrollTop = scroll
    draw()
  }
  async function action(op, other, action) {
    const r = session.room,
      version = r.version
    if (r.talking || !session.game || over()) return
    r.talking = true
    try {
      const d = await sendTable(
        { op, other, action, code: r.code, ticket: r.ticket, version, locked: r.locked },
        5500
      )
      if (session.room !== r || version !== r.version) return
      if (d.s && op === 'cover') close()
      update(d, r, version)
      if (!d.s && panel.open && ['council', 'sendPlan'].includes(panel.dataset.kind)) {
        if (panel.dataset.kind === 'sendPlan') {
          PlanDesk.review()
          draw()
        } else talk(true)
      }
    } catch {
      if (r === session.room && r.version === version) {
        close()
        toast('Could not confirm. Check Diplomacy for the latest terms.', 3800)
        follow(true)
      }
    } finally {
      r.talking = false
    }
  }
  return { leaving, resign, setup, draw, activeData, draft, talk, action, rules, brief, summary, extend, update, follow }
})()

export { Table }
