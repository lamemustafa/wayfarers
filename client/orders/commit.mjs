import { harvestWait, settleWait } from './readiness.mjs'
import { Kin } from '../people/customs.mjs'
import { Sound } from '../audio/effects.mjs'
import { $, G, panel, planning } from '../runtime/core.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { amountName, costText, folk } from '../ui/components.mjs'
import { active, over, townReady } from '../runtime/selectors.mjs'
import { add, toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { center, paint } from '../map/camera.mjs'
import { close } from '../ui/dialogs.mjs'
import { crewName } from '../units/summary.mjs'
import { changeLine, missingTip } from '../economy/budget.mjs'
import { choose, sync } from '../runtime/selection.mjs'
import { coveredCrews } from '../map/scout.mjs'
import { effect, motion, snapshot, strikeFx } from './feedback.mjs'

import { canAct } from '../runtime/mode.mjs'

/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
/** @type {typeof import("../online/review.mjs").PlanDesk} */
let PlanDesk
/** @type {typeof import("../runtime/turns.mjs").finish} */
let finish
/** @type {typeof import("../transport.mjs").submitTurn} */
let submitTurn
export function bindOrdersCommit(ports) {
  ;({ Guide, PlanDesk, finish, submitTurn } = ports)
}

async function commit(a, planned = false) {
  if (!a || v.busy || !canAct()) return
  if (!G.afford(session.game, a)) {
    const msg = missingTip(a)
    if (panel.open) {
      const info = $('short') || document.createElement('p')
      info.id = 'short'
      info.textContent = msg
      $('body').prepend(info)
      panel.scrollTop = 0
    } else toast(msg)
    return
  }
  if (!G.legal(session.game, a)) return
  session.checkStep = false
  close()
  const before = snapshot(),
    [label, tone] = effect(a),
    old = active(),
    port = a.board
  if (planned) {
    v.mode = a.k === 'train' ? 'town' : 'unit'
    v.sel = a.i
    v.target = null
  }
  v.busy = true
  v.arrival = v.fx = null
  $('toast').hidden = true
  v.lesson = null
  session.lessonView = null
  $('lesson').hidden = true
  await motion(a)
  v.busy = false
  if (!G.execute(session.game, a)) {
    sync()
    return
  }
  before.order = { k: a.k, i: a.i, j: a.j, v: a.v }
  session.history.push(before)
  Guide.after(a)
  const delta =
    a.k === 'go' &&
    !G.lamp(session.game, a.j) &&
    !G.lamp(session.game, a.i) &&
    session.world.map[a.j] !== 6 &&
    session.world.map[a.i] !== 6
      ? []
      : changeLine(JSON.parse(before.s), session.game, session.player, a)
  const signed =
    old &&
    ['hit', 'promote', 'settle', 'salvage', 'port', 'perk', 'light', 'project'].includes(a.k) &&
    old.at != null &&
    old.p === session.player
  add([(signed ? crewName(old) + ' · ' : '') + label, ...delta].join(' · '))
  v.aim = null
  v.target = null
  if (a.k === 'go' || a.k === 'fly' || a.k === 'watch') {
    v.sel = a.j
    v.mode = 'unit'
  } else if (a.k === 'hit') {
    if (!session.game.units.includes(old)) choose()
    else {
      v.sel = old.at
      v.mode = 'unit'
    }
  } else if (['train', 'settle'].includes(a.k)) {
    v.mode = 'town'
    v.sel = a.i
  }
  if (planning && session.room && session.game.winner !== null) {
    sync()
    save()
    PlanDesk.review()
    return
  }
  if (over()) {
    if (session.room) {
      await submitTurn()
      return
    }
    finish()
    return
  }
  if (a.k !== 'study')
    v.fx = {
      i: a.j,
      label,
      start: performance.now(),
      water: tone === 'water',
      power: ['fly', 'light', 'evolve', 'project'].includes(a.k) || a.splash?.length,
      targets: a.splash,
      hit: a.k === 'hit',
      impact: strikeFx(a),
    }

  if (v.fx && (a.growth || ['perk', 'build', 'gather', 'project', 'port', 'hit', 'upgrade'].includes(a.k))) {
    const prior = JSON.parse(before.s)
    const raised = G.mine(session.game, session.player).find((t) => {
      const old = G.town(prior, t.at)
      return old?.p === session.player && (t.grow > old.grow || t.perk !== old.perk)
    })
    if (raised) v.fx.hearth = { at: raised.at }
  }
  Sound.play(tone)
  sync()
  if (a.k === 'signal') {
    const mark = Object.values(session.game.sides[session.player].reports).find(
      (t) =>
        t.p >= 0 &&
        t.p !== session.player &&
        t.p === t.home &&
        session.world.dist(t.at, a.aim) <= a.range &&
        !session.game.sides[t.p].dead
    )
    const goal = mark?.at ?? a.aim
    v.cam = {
      x: session.world.C[goal].X,
      y: session.world.C[goal].Y,
      z: Math.min(0.72, Math.max(0.44, v.width / 860)),
    }
    v.fx = {
      i: goal,
      label: mark ? mark.name + ' · capital' : '+' + a.count + ' tiles',
      start: performance.now(),
      power: true,
    }
    paint()
    save()
    const count = coveredCrews(a).length
    const txt = mark
      ? 'Capital sighted · ' + mark.name
      : a.count + ' new tiles · ' + count + (count === 1 ? ' crew' : ' crews') + ' in range'
    add(txt)
    toast(txt, 2300)
    return
  }
  if (a.k !== 'study') center(a.j)
  save()
  if (a.k === 'go' && session.game.mode === 'solo' && !session.tutorial && !a.land && !a.board && !a.guided) {
    const hit = v.opts.some((o) => o.k === 'hit'),
      wait = a.stop && (harvestWait(session.game, active()) || settleWait(session.game, active()))
    if (hit && session.game.round <= 5) toast('Tap Attack, pick an enemy, then Strike.', 2400)
    else if (wait) toast('Long move used your action. ' + wait + '.', 2600)
    else if (session.game.round <= 5 && a.stop && active()?.fast && !v.opts.some((o) => o.k === 'gather'))
      toast('Long move used your action. A shorter step usually keeps it.', 2400)
    else if (!a.stop && session.game.round <= 4 && v.opts.some((o) => o.k === 'build' || o.k === 'gather'))
      toast('Move finished. Choose one action below.', 2100)
  }
  if (a.k === 'train' && !session.tutorial) {
    const here = G.city(session.game, G.town(session.game, a.i)).filter((o) => G.afford(session.game, o)),
      again = here.length > 0,
      other = townReady().some((t) => t.at !== a.i)
    const secondCutter = a.launch && here.some((o) => o.slip)
    toast(
      G.roles[a.v][0] +
        ' ready in round ' +
        (session.game.round + 1) +
        (secondCutter
          ? ' · Launch another Cutter here'
          : again
            ? ' · Train again here'
            : other
              ? ' · Towns → train another crew'
              : ''),
      2500
    )
  } else if (a.k === 'watch') toast('Town Watch can act now · Leaves at round end', 2200)
  else if (a.k === 'study') {
    const cl = G.clan(session.game, session.player),
      ward = a.v === Kin.study(session.game, cl)
    if (!ward) toast(label + ' learned · ' + delta.slice(0, 1).join(''), 2100)
    if (ward) {
      const c = G.mine(session.game, session.player).find((t) => t.home === session.player)
      if (c && !v.still)
        v.fx = { i: c.at, hearth: { at: c.at }, label: label + ' learned', start: performance.now() }
    }
  } else if ((a.k === 'perk' && a.v === 1) || a.k === 'repair' || a.k === 'salvage')
    toast(label + ' · ' + delta.slice(0, 2).join(' · '), 3400)
  else if (a.k === 'build' || a.k === 'upgrade') {
    const paid = costText(a),
      rate = G.income(session.game, session.player)
    const priorRate = G.income(JSON.parse(before.s), session.player)
    const text = rate
      .map((n, j) => (n !== priorRate[j] ? n + ' ' + amountName(n, j) : ''))
      .filter(Boolean)
      .join(' + ')
    toast(
      (paid ? 'Paid ' + paid : 'Built for free') +
        ' · ' +
        (text ? 'Next turn’s total · ' + text : 'Open Deliveries for income'),
      3600
    )
  } else if (
    a.k === 'hit' ||
    a.k === 'settle' ||
    a.k === 'light' ||
    a.k === 'train' ||
    a.k === 'port' ||
    a.k === 'gather'
  ) {
    const result = a.k === 'train' || a.k === 'port' ? [label, ...delta.slice(0, 1)] : delta.slice(0, 2)
    if (result.length) toast(result.join(' · '), 1750)
  }
  const side = session.game.sides[session.player],
    last = JSON.parse(before.s).sides[session.player],
    news = side.news,
    pastNews = last.news
  const found = side.met.findIndex((x, p) => p !== session.player && x && !last.met[p])
  if (found >= 0) {
    const msg = 'First contact · ' + folk(found)[0]
    add(msg)
    toast(msg, 2050)
    return
  }
  if (news.length && JSON.stringify(news) !== JSON.stringify(pastNews)) {
    const [name, d] = news.at(-1)
    toast(name + ' · ' + G.deeds[d] + ' · growth', 2100)
  } else if (a.growth && a.town >= 0) {
    const t = G.town(session.game, a.town),
      past = G.town(JSON.parse(before.s), a.town)
    const earlier = JSON.parse(before.s)
    const extraStudy = G.income(session.game, session.player)[3] - G.income(earlier, session.player)[3]
    const supply = extraStudy > 0 ? ' · +' + extraStudy + ' Insight/turn' : ''
    if (t.lvl > past.lvl && session.game.style === 'dominion')
      toast(
        t.name +
          ' · ' +
          G.tiers[t.lvl] +
          ' · +1 bed' +
          supply +
          ' · ' +
          (t.lvl === 1
            ? 'Tower & roads'
            : t.lvl === 2
              ? G.cityGift(session.game, t)
                ? G.legacies[G.clan(session.game, session.player)][0] + ' active'
                : 'Needs ' + G.legacies[G.clan(session.game, session.player)][1].toLowerCase()
              : 'Tower blocks up to 2'),
        2900
      )
    else if (t.lvl > past.lvl)
      toast(
        t.name +
          ' · ' +
          G.tiers[t.lvl] +
          (a.k === 'port' ? ' + port' : '') +
          (t.lvl === 1 && session.game.style === 'dominion' && G.oath(session.game, session.player) == null
            ? ' · Choose a tradition'
            : '') +
          ' · +' +
          (G.worth[t.lvl] - G.worth[past.lvl] + Number(a.k === 'port')) +
          ' renown',
        1900
      )
  }
}

export { commit }
