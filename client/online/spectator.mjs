import { $, G, ic, panel } from '../runtime/core.mjs'
import { Tactics } from '../combat/tactics.mjs'

import { Compass } from '../guide/strategy.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, folk, pic } from '../ui/components.mjs'
import { resize } from '../map/camera.mjs'
import { pointers } from '../map/pointers.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { sendTable, watchTable } from './request.mjs'

/** @type {typeof import("./replay.mjs").Film} */
let Film
export function bindOnlineSpectator(ports) {
  ;({ Film } = ports)
}

// The client edits a personal preview. Only the host advances the clock and resolves orders.
const Stands = (() => {
  let info,
    code,
    ticket,
    clock,
    failed = false,
    loading = false,
    playlist = []
  // Generate only terrain. The camera receives a masked, historical set of pieces.
  function arrive(d, key, id) {
    if (info || !d.map) return
    if (Film.active) Film.stop(false)
    Tactics.dismiss()
    close()
    clearTimeout(session.roomWait)
    clearTimeout(session.pressTimer)
    pointers.clear()
    info = d
    code = key
    ticket = id
    session.history = []
    session.notes = []
    session.routes = {}
    session.player = d.seat
    session.room = {
      seat: session.player,
      shared: true,
      locked: true,
      version: d.version,
      code: key,
      ticket: id,
    }
    const m = d.map
    session.game = {
      ...m,
      style: 'dominion',
      mode: 'room',
      turn: session.player,
      frontier: true,
      charters: true,
      round: d.loss.round,
      towns: [],
      units: [],
      works: {},
      taken: {},
      fires: {},
      stamps: {},
      cool: {},
      volleys: [],
      winner: null,
      bonus: Array(m.count).fill(0),
      sides: m.chosen.map((clan, p) => ({
        clan,
        met: [],
        seen: [],
        stock: [0, 0, 0, 0],
        learned: 0,
        extra: [],
        reports: {},
        dead: p === session.player,
      })),
    }
    session.world = G.W(session.game)
    v.s = session.game
    v.sel = session.world.homes[session.player]
    v.opts = []
    v.mode = 'land'
    v.motion = v.fx = v.aim = null
    v.busy = false
    document.body.classList.add('viewOnly')
    panel.addEventListener('cancel', (e) => e.preventDefault())
    panel.addEventListener('close', () =>
      setTimeout(() => {
        if (!Film.active && !panel.open) hub()
      }, 0)
    )
    resize()
    hub()
    schedule()
  }
  function schedule() {
    clearTimeout(clock)
    if (!info || info.finished) return
    clock = setTimeout(
      async () => {
        try {
          const q = await watchTable({ op: 'read', code, ticket, version: info.version, onStand: true }, 5500)
          if (!q.watching) throw Error()
          const fresh = !q.same || failed
          if (!q.same) Object.assign(info, q)
          failed = false
          if (fresh && !Film.active && !loading && panel.dataset.kind === 'gallery') hub()
        } catch {
          failed = true
          if ($('feedStatus')) $('feedStatus').textContent = 'Reconnecting · Replays will refresh here.'
        }
        schedule()
      },
      document.hidden ? 6200 : 1800
    )
  }
  function hub(note = '') {
    playlist = []
    const d = info,
      n = d.card.toReversed ? d.card.toReversed() : d.card.slice().reverse()
    const preserve = panel.open && panel.dataset.kind === 'gallery'
    const focused = preserve && document.activeElement?.dataset?.op,
      sc = preserve ? panel.scrollTop : 0
    const matches = n.filter((e) => e.count)
    const header = d.finished
      ? d.final.winner >= 0
        ? folk(d.final.winner)[0] + ' won'
        : 'The last human capital fell'
      : 'Round ' + d.round + ' in progress'
    const text = d.finished
      ? d.final.reason === 'noHumans'
        ? 'The room stopped when the last human lost. Replay the shared battles below.'
        : 'The match ended. Replay the last shared battles below.'
      : 'Two completed rounds behind. Only places visible to at least two sides appear.'
    const line = (item) =>
      btn(
        'theatre:' + item.round,
        '<span>' +
          ic(item.clashes ? 'sword' : 'foot', 22) +
          '</span><span><b>Round ' +
          item.round +
          '</b><small>' +
          item.count +
          ' visible ' +
          (item.count === 1 ? 'event' : 'events') +
          (item.clashes ? ' · ' + item.clashes + (item.clashes === 1 ? ' strike' : ' strikes') : '') +
          '</small></span><strong>Watch ›</strong>',
        'screening' + (matches.length === 1 ? ' main' : '')
      )
    const past = matches.length
      ? (matches.length > 1
          ? btn('playlist', ic('next', 19) + ' Watch ' + matches.length + ' rounds in order', 'wide main')
          : '') + matches.map(line).join('')
      : d.finished
        ? '<p class="quietSea">No shared battles were recorded.</p>'
        : '<p class="quietSea">No shared action to show yet. The next replay will appear here.</p>'
    const loss = d.loss
    const home = Object.values(loss.opening?.towns || {}).find(
      (t) => t.home === session.player && t.p === session.player
    )
    const explanation =
      (home ? home.name : 'Your capital') +
      ' fell in round ' +
      loss.round +
      '. Losing your capital ends your part in the fight.'
    const defence =
      (loss.lesson?.choices.length ? btn('lesson', 'Could I have held?', 'wide main') : '') +
      (loss.events.length ? btn('lossTape', 'Watch your last turn', 'wide') : '')
    show(
      'gallery',
      d.finished ? 'Match over' : 'Your capital fell',
      '<div class="feedIntro">' +
        pic('roots' + session.game.chosen[session.player]) +
        '<div><strong>' +
        header +
        '</strong><small>' +
        explanation +
        '</small></div></div>' +
        (d.finished ? Compass.board(d.final.table) : '') +
        defence +
        '<h3>Watch the match</h3><p id="feedStatus" role="status">' +
        (note || text) +
        '</p>' +
        past +
        '<p class="caption">Your result stays here. Reopen this link in the same browser to watch again.</p>'
    )
    if (preserve) {
      panel.scrollTop = sc
      if (focused) panel.querySelector('[data-op="' + focused + '"]')?.focus({ preventScroll: true })
    }
    document.title = d.finished ? 'Result · Wayfarers' : 'Watching · Wayfarers'
  }
  function play(tape) {
    if (!tape?.events?.length) return hub('That round has no visible moves.')
    session.room.report = tape
    session.room.feed = tape.events
    Film.start()
  }
  // Snapshot round numbers only. Fetch one permitted historical tape at a time.
  function advance() {
    if (!playlist.length) return hub('Replay finished.')
    return action('theatre:' + playlist.shift())
  }
  async function action(cmd) {
    if (loading) return
    if (cmd === 'playlist') {
      playlist = info.card
        .filter((e) => e.count)
        .map((e) => e.round)
        .sort((a, b) => a - b)
      return advance()
    }
    if (cmd === 'lossTape') return play(info.loss)
    if (cmd === 'lesson') {
      const test = info.loss.lesson
      if (!test?.choices.length) return
      show(
        'lessonPast',
        'Could I have held?',
        '<p>Replace your entire last turn with one order. The other orders stay fixed. This is private practice.</p>' +
          test.choices
            .map((c, i) => btn('try:' + i, '<span>' + c.text + '<small>' + c.why + '</small></span>', 'wide'))
            .join('') +
          btn('shelf', 'Back to replays', 'wide')
      )
      return
    }
    if (cmd.startsWith('try:')) {
      const c = info.loss.lesson.choices[+cmd.split(':')[1]]
      return show(
        'lessonPast',
        c.held ? 'Your capital holds' : 'The capital falls',
        '<p>' +
          c.text +
          ' · ' +
          (c.held
            ? 'You keep ' + c.wall + ' wall.'
            : c.skipped
              ? 'Your strike never landed.'
              : 'The attack still takes the town.') +
          '</p>' +
          btn('lesson', 'Try another order', 'main wide') +
          btn('shelf', 'Back to replays', 'wide')
      )
    }
    if (!cmd.startsWith('theatre:')) return hub()
    loading = true
    if (panel.open && $('feedStatus'))
      $('feedStatus').textContent = 'Loading round ' + cmd.split(':')[1] + '…'
    try {
      const r = await sendTable({ op: 'watch', code, ticket, round: +cmd.split(':')[1] }, 6000)
      if (r.map?.chart) {
        session.game.chart = r.map.chart
        session.world = G.W(session.game)
      }
      if (r.tape) play(r.tape)
      else hub('That round left the recent list. Choose a newer one.')
    } catch {
      hub('Could not load the replay. Check your connection and try again.')
    } finally {
      loading = false
    }
  }
  return {
    get active() {
      return !!info
    },
    get hasNext() {
      return playlist.length > 0
    },
    advance,
    arrive,
    hub,
    action,
  }
})()

export { Stands }
