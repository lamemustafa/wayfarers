import { G, ic, planning } from '../runtime/core.mjs'

import { key, v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { amountName, btn, costText, names, pic, teamPic } from '../ui/components.mjs'
import { army, ready } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { siteGain } from '../orders/labels.mjs'
import { select } from '../runtime/selection.mjs'
import { canAct } from '../runtime/mode.mjs'
import { quote } from '../research/route.mjs'

/** @type {typeof import("./coach.mjs").Guide} */
let Guide
export function bindGuideFirstRound(ports) {
  ;({ Guide } = ports)
}

const FirstPlay = (() => {
  const preference = () => key + '.preview.' + session.room.code + '.' + session.player
  let choice,
    owner = ''
  function restore() {
    if (!session.room?.shared || !planning) return
    if (owner === preference()) return
    owner = preference()
    choice = null
    try {
      choice = sessionStorage.getItem(owner)
    } catch {}
    session.previewMoves = choice === 'check'
  }
  function setCheck(check) {
    session.previewMoves = check
    choice = check ? 'check' : 'tap'
    owner = preference()
    try {
      sessionStorage.setItem(owner, choice)
    } catch {}
  }
  function finishGuide() {
    // Preview is already mandatory during the lesson. Keep the same gesture
    // afterwards unless the player has picked one-tap on this device.
    if (choice === null) setCheck(true)
  }
  function modeButton() {
    const check = session.previewMoves || (choice === null && Guide.on)
    return btn(
      'guide:mode',
      ic(check ? 'check' : 'foot', 17) +
        '<span><b>' +
        (check ? 'Preview moves first' : 'One tap moves immediately') +
        '</b><small>' +
        (check ? 'Tap a tile to check it first.' : 'Hold a tile to check it first.') +
        '</small></span><em>Change</em>',
      'moveMode',
      'aria-label="Change how to move. ' + (check ? 'Previews on' : 'One tap on') + '"'
    )
  }
  function motionChoice() {
    const check = session.previewMoves || (choice === null && Guide.on)
    show(
      'moveChoice',
      'Moving on the map',
      '<p>Pick how to move in this room. Change this from the compass menu any time.</p>' +
        ['Preview first', 'Move in one tap']
          .map((text, i) =>
            btn(
              'guide:modePick:' + i,
              ic(check === !i ? 'check' : 'foot', 20) +
                '<span><b>' +
                text +
                '</b><small>' +
                (i
                  ? 'Hold a tile for a preview. A normal tap sends the order.'
                  : 'See the route and any job you can do there. Tap Move here to send the order.') +
                '</small></span>',
              'moveMode',
              'aria-pressed="' + (check === !i) + '"'
            )
          )
          .join('') +
        '<p class="caption">The guide always checks your destination. There’s no undo in a shared game.</p>' +
        btn('close', 'Back to map', 'wide')
    )
  }
  function resource(n, i) {
    return (n > 0 ? '+' : '') + n + ' ' + amountName(Math.abs(n), i)
  }
  function growth(a) {
    const g = G.gains(session.game, a)
    if (!g?.amount) return ''
    return g.level > g.was ? ' · ' + G.tiers[g.level] + ' reached' : ' · +' + g.amount + ' growth'
  }
  function workHint(u) {
    const list = G.field(session.game, u),
      take = list.find((a) => a.k === 'gather'),
      build = list.find((a) => ['build', 'port', 'upgrade'].includes(a.k) && G.afford(session.game, a))
    if (list.some((a) => a.k === 'hit')) return 'Tap Attack to pick a target. Moving close won’t attack.'
    if (take && build)
      return (
        'Take ' +
        take.amount +
        ' ' +
        names[take.stock] +
        ' once, or ' +
        (build.k === 'port'
          ? 'build a port'
          : 'build for ' + siteGain(build).replace('/turn', ' each round')) +
        '.'
      )
    if (take) return 'Take ' + take.amount + ' ' + names[take.stock] + ' here. This ends the crew’s turn.'
    if (build) return 'Build here for ' + (costText(build) || 'free') + '. The crew can leave next round.'
    if (list.some((a) => a.k === 'salvage')) return 'Salvage gives you 3 Insight and 2 Ore once.'
    if (list.some((a) => a.k === 'settle' && G.afford(session.game, a)))
      return 'Settle here to gain beds and a place to train.'
    return 'Tap a footprint to check a move, or finish the round.'
  }
  function note(a) {
    if (!a) return ''
    if (a.k === 'train') return G.roles[a.v][0] + ' ready in round ' + (session.game.round + 1)
    if (a.k === 'study') return G.tech[a.v][0] + ' learned'
    if (a.k === 'go') return 'Move planned'
    if (a.k === 'hit') return 'Attack planned'
    if (!['build', 'upgrade', 'gather', 'port', 'salvage', 'settle'].includes(a.k)) return ''
    const prev = session.history.at(-1)
    if (!prev?.s) return ''
    const last = JSON.parse(prev.s),
      town = G.mine(session.game, session.player).find((t) => {
        const before = G.town(last, t.at)
        return before && before.p === session.player && before.lvl < t.lvl
      })
    if (town) return town.name + ' is now a ' + G.tiers[town.lvl]
    if (a.k === 'gather') return resource(a.amount, a.stock) + ' now'
    if (a.k === 'salvage') return '+3 Insight · +2 Ore'
    if (a.k === 'settle') return 'Settlement planned'
    const old = G.income(last, session.player),
      plus = G.income(session.game, session.player).map((n, i) => n - old[i])
    return plus.some((n) => n > 0)
      ? plus
          .map((n, i) => (n > 0 ? resource(n, i) : ''))
          .filter(Boolean)
          .join(' ') + ' per round'
      : 'Building planned'
  }
  function lastStep() {
    const units = ready(),
      t = units.find((u) => v.mode === 'unit' && v.sel === u.at),
      next = t || units[0]
    const act =
      units.length === 1
        ? G.title(session.game, next) + ' can still act'
        : units.length + ' crews can still act'
    if (!next)
      return {
        title: 'Review your orders',
        tip: 'No crews left to use. Check your plan and lock to finish.',
        target: '#end',
      }
    if (!t)
      return {
        title: act,
        tip: 'Each crew gets its own action. Use it, or tap Review to finish.',
        action: 'Find crew',
        target: '#next',
      }
    const a = G.field(session.game, t),
      attack = a.some((o) => o.k === 'hit')
    return {
      title: attack
        ? 'Choose a target'
        : G.title(session.game, t) + ' · ' + (t.moved ? 'action left' : 'ready'),
      tip: workHint(t),
      target: attack
        ? '#card [data-op="aim"]'
        : '#card [data-op^="act:gather"],#card [data-op^="act:build"],#card [data-op^="act:port"],#card [data-op^="act:settle"]',
    }
  }
  function focusCrew() {
    const next = ready()[0]
    if (next) select(next.at, 'unit', null, true)
  }
  // Only use the owner's paid amounts from the resolved round and the owner's
  // own opening town snapshot. Never compare a pending draft to the replay.
  let start = null
  function record() {
    if (
      !planning ||
      !session.room?.shared ||
      !session.room.report ||
      !session.game ||
      session.player < 0 ||
      session.game.winner !== null
    ) {
      start = null
      return
    }
    const r = session.room.report,
      h = session.game.sides[session.player],
      a = r.opening,
      first = a?.towns || {}
    if (r.round + 1 !== session.game.round || h.dead) {
      start = null
      return
    }
    const grew = G.mine(session.game, session.player).filter(
      (t) => first[t.at]?.p === session.player && first[t.at].lvl < t.lvl
    )
    const trained = army().filter((u) => a?.units && !a.units[u.id] && u.p === session.player && !u.done)
    const fresh = trained[0]
    const delivery = (h.paid || []).map((n, i) => (n ? resource(n, i) : '')).filter(Boolean)
    const facts = []
    if (grew.length) facts.push(grew[0].name + ' grew into a ' + G.tiers[grew[0].lvl] + '.')
    if (fresh) facts.push('New ' + G.title(session.game, fresh) + ' ready.')
    const learned = Number.isInteger(a?.learned)
      ? G.tech.findIndex(
          (_, i) =>
            G.has(session.game, session.player, i) && !(i >= 31 ? a.extra?.includes(i) : a.learned & (1 << i))
        )
      : -1
    if (learned >= 0) facts.push(G.tech[learned][0] + ' learned.')
    start = { round: r.round, delivery, facts, fresh: fresh?.id }
  }
  function gains(r) {
    if (start?.round !== r.round || !start.delivery.length) return ''
    const u = start.fresh != null && army().find((x) => x.id === start.fresh && !x.done)
    const lead =
      session.history.length === 0 && start.facts.length ? '<p>' + start.facts.join(' ') + '</p>' : ''
    const jump =
      lead && u && canAct()
        ? btn('crewGo:' + u.at, pic(teamPic(u)) + 'Find ' + G.title(session.game, u), 'findRecruit')
        : ''
    return (
      '<section class="newRound"><strong>Received for round ' +
      (r.round + 1) +
      '</strong><div>' +
      start.delivery.join(' · ') +
      '</div>' +
      lead +
      jump +
      '</section>'
    )
  }
  function learn(i) {
    const h = session.game.sides[session.player],
      n = G.price(session.game, session.player, i),
      diff = n - h.stock[3]
    if (!h.study && diff <= 0) return 'Ready now'
    return (
      (diff > 0 ? 'Need ' + diff + ' more Insight' : 'One discovery per round') +
      ' · Est. round ' +
      (session.game.round + quote(i).delay)
    )
  }
  function settled(a) {
    if (!G.afford(session.game, a)) return ''
    const copy = structuredClone(session.game)
    if (!G.execute(copy, a)) return ''
    const beds = G.cap(copy, session.player) - G.cap(session.game, session.player)
    const prices = [
      ...new Set(
        G.tech
          .map((_, i) =>
            G.has(session.game, session.player, i)
              ? 0
              : G.price(copy, session.player, i) - G.price(session.game, session.player, i)
          )
          .filter((x) => x > 0)
      ),
    ].sort((a, b) => a - b)
    return (
      (beds > 0 ? '+' + beds + (beds === 1 ? ' bed' : ' beds') : '') +
      (prices.length
        ? ' · Research costs ' +
          prices[0] +
          (prices.at(-1) !== prices[0] ? '–' + prices.at(-1) : '') +
          ' more Insight'
        : '')
    )
  }
  return {
    finishGuide,
    restore,
    modeButton,
    motionChoice,
    setCheck,
    growth,
    workHint,
    note,
    lastStep,
    focusCrew,
    record,
    gains,
    learn,
    settled,
  }
})()

export { FirstPlay }
