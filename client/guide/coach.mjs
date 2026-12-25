import { $, G, S, board, ic, panel, planning } from '../runtime/core.mjs'
import { Stands } from '../online/spectator.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { Table } from '../table.mjs'
import { Film } from '../online/replay.mjs'
import { Compass } from './strategy.mjs'
import { FirstPlay } from './first-round.mjs'
import { PlanDesk } from '../online/review.mjs'
import { CatchUp } from '../online/catch-up.mjs'
import { key, v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { btn, costText, folk, names, pic, teamPic } from '../ui/components.mjs'
import { army, over, ready } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { center, paint } from '../map/camera.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { preview } from '../map/move-preview.mjs'
import { label } from '../orders/labels.mjs'
import { crewName } from '../units/summary.mjs'
import { select, sync } from '../runtime/selection.mjs'
import { short } from '../economy/shortage.mjs'
import { roleArt } from '../setup/preset.mjs'
import { canAct, watching } from '../runtime/mode.mjs'
import { growthStudy } from '../settlements/growth.mjs'

const Guide = (() => {
  const roomOK = () =>
    planning &&
    session.room &&
    session.room.shared &&
    session.room.seat === session.player &&
    !Stands.active &&
    !watching() &&
    session.game?.winner === null
  const able = () => roomOK() && canAct() && !v.busy && !Film.active && !Tactics.active
  const work = ['gather', 'build', 'upgrade', 'port', 'salvage', 'project']
  const supply = (a) => work.includes(a.k) && G.afford(session.game, a)
  const activity = (a) => supply(a) || a.k === 'hit'
  const jobName = (a) =>
    a.k === 'settle'
      ? 'Settle · ' + costText(a)
      : a.k === 'gather'
        ? 'Take ' + a.amount + ' ' + names[a.stock]
        : a.k === 'port'
          ? 'Build port'
          : a.k === 'salvage'
            ? 'Salvage'
            : a.k === 'project'
              ? G.projects[a.v][0]
              : label(a, true)
  const self = (i) => {
    const u = G.unit(session.game, i)
    return u?.p === session.player ? u : null
  }
  const soloName = (u) =>
    G.title(session.game, u) +
    (army().some((x) => x.id !== u.id && G.title(session.game, u) === G.title(session.game, x))
      ? ' · ' + crewName(u)
      : '')
  const coin = (a) => (costText(a) ? 'Pay ' + costText(a) : 'Free')
  const keyOf = () => key + '.coach2.' + session.room.code + '.' + session.player
  const peek = () => {
    try {
      return JSON.parse(sessionStorage.getItem(keyOf()))
    } catch {
      return null
    }
  }
  function store(x) {
    try {
      sessionStorage.setItem(keyOf(), JSON.stringify(x))
    } catch {}
  }
  function practice() {
    return (
      '<div class="firstPair">' +
      btn('guide:start', 'Guide my turn ' + ic('next', 19), 'wide main') +
      btn('guide:skip', 'Skip guide', 'wide') +
      '</div>'
    )
  }
  function welcome() {
    const cl = G.clan(session.game, session.player)
    return (
      `<div class="learnWelcome"><div>${pic(roleArt(session.player, 0))}<strong>${folk(session.player)[0]}<small>Round ${session.game.round} · Player ${session.player + 1}</small></strong></div>
   <p>Your capital is ${G.mine(session.game, session.player).find((t) => t.home === session.player)?.name || 'your home town'}. Protect it. Win by taking the other capitals with land troops.</p>
   <p>${session.room.total > 1 ? 'Plan at the same time as your friends. ' : ''}Your moves go into your plan. Lock it when ready. Once everyone locks, crews move and then fight.</p>
   <div class="tryStrip">${ic('foot', 24)}<div><b>Learn on your own map</b><small>Try moving, building and training here. These are real orders. No undo.</small></div></div></div>` +
      practice() +
      '<p class="caption">' +
      Table.brief() +
      ' ' +
      (session.room.total > 1 ? Table.summary() : 'No timer against bots.') +
      '</p>'
    )
  }
  function visiblePath(a, sight) {
    return a.k === 'go' && sight.has(a.j) && a.path.every((j) => sight.has(j))
  }
  // Never derive scouting advice from the contents of concealed tiles.
  // Simulations operate only on already legal, currently visible routes.
  function trace(a) {
    const c = structuredClone(session.game)
    if (!G.execute(c, a)) return null
    const u = G.unit(c, a.j)
    if (!u || u.p !== session.player) return null
    const list = G.field(c, u)
    return { c, u, list }
  }
  function firstStep() {
    const sight = G.sight(session.game, session.player)
    let first = null
    for (const u of army()
      .filter((u) => !u.done && !u.moved && u.patrol == null)
      .sort((a, b) => (b.r === 0) - (a.r === 0))) {
      const moves = G.field(session.game, u).filter(
        (a) => a.path?.length === 1 && visiblePath(a, sight) && !a.stop
      )
      for (const a of moves) {
        const out = trace(a)
        if (!out) continue
        const take = out.list.find((a) => a.k === 'gather')
        const value =
          (take ? 30 : out.list.some(supply) ? 10 : 0) +
          (take?.growth || 0) * 4 +
          (out.list.some((x) => x.k === 'build' && G.afford(out.c, x)) ? 4 : 0) +
          (session.world.map[a.j] === 1 ? 2 : 0) +
          (u.r === 0 ? 2 : 0)
        if (!first || value > first.value) first = { id: u.id, at: u.at, to: a.j, value }
      }
      if (first?.value >= 30) break
    }
    return first
  }
  let run = null,
    band,
    ring
  function init() {
    if (band) return
    band = document.createElement('aside')
    band.id = 'guideBand'
    band.hidden = true
    band.setAttribute('aria-label', 'Guided turn')
    ring = document.createElement('div')
    ring.id = 'guideRing'
    ring.hidden = true
    ring.setAttribute('aria-hidden', 'true')
    document.querySelector('main').append(band)
    board.append(ring)
  }
  function clear() {
    document.body.classList.remove('guidedTurn')
    if (band) {
      band.hidden = true
      ring.hidden = true
    }
    for (const el of document.querySelectorAll('.guidePick')) el.classList.remove('guidePick')
  }
  function stop() {
    if (run && roomOK()) store({ round: session.game.round, off: true })
    run = null
    clear()
  }
  function restore() {
    clear()
    run = null
    if (!roomOK() || !canAct()) return
    const z = peek()
    if (
      z &&
      z.round === session.game.round &&
      !z.off &&
      Number.isInteger(z.phase) &&
      z.phase >= 0 &&
      z.phase <= 5 &&
      z.count === session.history.length
    ) {
      run = z
      init()
      render()
    }
  }
  function receive(d, prior, restored) {
    restore()
    if (!prior && !restored && !d.report && !d.locked && roomOK()) {
      if (run || peek()?.off) return true
    }
    return false
  }
  const actor = () => run && army().find((u) => u.id === run.id)
  function move() {
    const u = actor()
    if (!u || u.done || u.moved) return
    return G.field(session.game, u).find(
      (a) => a.k === 'go' && a.j === run.to && visiblePath(a, G.sight(session.game, session.player))
    )
  }
  function selectWork() {
    const u = actor(),
      valid = (a) => a && !a.done && G.field(session.game, a).some(activity)
    return valid(u) ? u : army().find(valid)
  }
  function decide() {
    if (run.phase < 2 && !move()) run.phase = 2
    if (run.phase === 2) {
      const u = selectWork()
      if (u) {
        run.id = u.id
        run.at = u.at
      } else run.phase = 3
    }
    if (run.phase === 3 && session.game.sides[session.player].study) run.phase++
    if (run.phase === 4 && session.history.some((h) => (h.orders || [h.order]).some((a) => a.k === 'train')))
      run.phase++
    run.count = session.history.length
    store(run)
  }
  function begin() {
    if (!able()) return
    close()
    init()
    const selected = v.mode === 'unit' && self(v.sel)
    const foe = selected && G.field(session.game, selected).some((a) => a.k === 'hit')
    const pick = foe ? null : firstStep()
    run = { phase: pick ? 0 : 2, round: session.game.round, id: selected?.id, ...pick }
    decide()
    if (run.phase === 0) center(run.at, true, 1)
    render()
    paint()
  }
  function position() {
    if (!run || !ring || band.hidden || ring.hidden || !session.world.C[run.phase === 0 ? run.at : run.to])
      return
    const pt = session.world.C[run.phase === 0 ? run.at : run.to],
      cam = v.cam
    const x = Math.round(v.width / 2 + (pt.X - cam.x) * cam.z),
      y = Math.round(v.height / 2 + (pt.Y - cam.y) * cam.z)
    const w0 = Math.max(38, Math.min(120, Math.round(cam.z * 82)))
    ring.style.transform = 'translate(' + (x - w0 / 2) + 'px,' + (y - w0 / 2) + 'px)'
    ring.style.width = ring.style.height = w0 + 'px'
  }
  function focusMove() {
    const u = actor()
    if (!u || !move()) return skipStep()
    run.phase = 1
    store(run)
    select(u.at, 'unit', null, true)
    const pt = session.world.C[u.at],
      end = session.world.C[run.to]
    v.cam.x = (pt.X + end.X) / 2
    v.cam.y = (pt.Y + end.Y) / 2 - (v.height < 430 ? 20 : 0)
    v.cam.z = Math.min(1.1, Math.max(0.78, (v.height - 160) / 178))
    render()
    paint()
  }
  function picked(i) {
    if (!run || run.phase !== 0 || !able() || i !== run.at) return false
    focusMove()
    return true
  }
  function after(a) {
    if (!run) return
    run.last = FirstPlay.note(a)
    if (a.k === 'go' && run.phase < 2) {
      run.phase = 2
      run.id = self(a.j)?.id
      run.at = a.j
    } else if (run.phase <= 2 && (work.includes(a.k) || a.k === 'hit')) run.phase = 3
    else if (run.phase === 3 && a.k === 'study') run.phase = 4
    else if (run.phase === 4 && a.k === 'train') run.phase = 5
    decide()
  }
  function skipStep() {
    if (!run) return
    run.phase = run.phase < 2 ? 2 : Math.min(5, run.phase + 1)
    decide()
    render()
    paint()
  }
  function render() {
    if (!run) return
    if (!roomOK() || session.game.round !== run.round || !canAct()) {
      run = null
      clear()
      return
    }
    if (v.busy || v.aim || Tactics.active || Film.active) {
      clear()
      return
    }
    init()
    clear()
    document.body.classList.add('guidedTurn')
    if (run.count !== session.history.length) decide()
    const u = actor(),
      name = u && G.title(session.game, u),
      step = run.phase,
      here = u && v.mode === 'unit' && v.sel === u.at
    let title = '',
      tip = '',
      action = '',
      target = ''
    if (step === 0) {
      title = 'Tap the circled ' + name
      tip = 'Each figure is a crew. Each can move once and do one job.'
      action = 'Select'
    } else if (step === 1) {
      title = 'Try the ' + S.biomes[session.world.map[run.to]].toLowerCase() + ' one step away'
      tip = here
        ? session.previewMoves
          ? 'Tap the ring twice to move. You can still work or attack.'
          : 'Tap the ring to plan a move. You can still work or attack.'
        : 'Return to your ' + name + ' to check the move.'
      action = here ? 'Details' : 'Find crew'
    } else if (step === 2) {
      title = here ? (u.moved ? 'One action left' : 'Choose one job') : 'Find your ' + name
      tip = FirstPlay.workHint(u)
      if (!here) action = 'Find crew'
      else
        target =
          '#card [data-op^="act:gather"],#card [data-op^="act:build"],#card [data-op^="act:port"],#card [data-op^="act:salvage"],#card [data-op^="act:upgrade"]'
      if (here && G.field(session.game, u).some((o) => o.k === 'hit')) {
        title = 'Choose a target'
        tip = 'Moving close won’t attack. Tap Attack, check the damage, then Strike once or go back.'
        target = '#card [data-op="aim"]'
      }
    } else if (step === 3) {
      const n = G.choices(session.game, session.player).find((a) => G.afford(session.game, a))
      title = n ? 'Spend Insight on a skill' : 'Keep your Insight'
      tip = n
        ? 'Open Research. Learn one skill this round or save your purple gems.'
        : 'You need more purple gems. Save your Insight for later.'
      target = '#research'
      if (!n) action = 'Continue'
    } else if (step === 4) {
      const town = G.mine(session.game, session.player).find((t) =>
        G.city(session.game, t).some((a) => G.afford(session.game, a))
      )
      title = town ? 'Train a crew' : 'Check your town'
      tip = town
        ? 'Towns → Train. A Guard defends. A Rider explores. New crews act next round.'
        : 'Tap Towns to see what’s missing. You can wait.'
      target = '#cities'
      if (!town) action = 'Continue'
    } else {
      const stepInfo = FirstPlay.lastStep()
      title = stepInfo.title
      tip = stepInfo.tip
      action = stepInfo.action
      target = stepInfo.target
    }
    band.hidden = false
    ring.hidden = step > 1 || (step === 1 && !here)
    band.dataset.stage = step
    const bar = `<div class="guideStory" role="status"><small>${step + 1} / 6 · ${run.last || 'Your turn'}</small><b>${title}</b><span>${tip}</span></div><div class="guideLinks">${action ? btn('guide:focus', action, 'guideFocus') : step < 5 ? btn('guide:pass', 'Later', 'guideLater') : ''}${btn('guide:skip', 'Skip guide', 'guideSkip')}</div>`
    if (band.innerHTML !== bar) {
      band.innerHTML = bar
      band.querySelector('.guideStory').setAttribute('aria-live', 'polite')
    }
    if (!panel.open)
      document.body.style.setProperty(
        '--lesson-end',
        Math.ceil(band.getBoundingClientRect().bottom + 5) + 'px'
      )
    if (target) for (const el of document.querySelectorAll(target)) el.classList.add('guidePick')
    position()
  }
  function focus() {
    if (!run) return
    const u = actor()
    if (run.phase === 0 || (run.phase === 1 && (v.mode !== 'unit' || v.sel !== u?.at))) return focusMove()
    if (run.phase === 5) return FirstPlay.focusCrew()
    if (run.phase === 1) return preview(run.to)
    if (run.phase === 2 && u) return select(u.at, 'unit', null, true)
    skipStep()
  }
  function modal(kind) {
    if (!run || !able()) return
    const el = $('body')
    const m = run.phase
    let tip = '',
      pick = ''
    if (kind === 'route' && m === 1) {
      tip = 'Move here sends the order. Then pick one job on the tile.'
      pick = '[data-op^="previewGo:"]'
    }
    if (kind === 'tree' && m === 3) {
      tip = 'Tap an island to see what changes. Learn spends Insight once a round.'
      pick = '[data-op^="study:"]'
    }
    if (kind === 'towns' && m === 4) {
      tip = 'Tap Train to see who you can afford.'
      pick = '.townHire'
    }
    if (kind === 'train' && m === 4) {
      tip = 'Tap a portrait to compare. Train spends the supplies shown.'
      pick = '[data-op^="hire:"]'
    }
    if (kind === 'sendPlan') {
      tip = 'Lock ends your turn. Check your orders and any crews left.'
      if (m === 5)
        tip = ready().length
          ? 'Tap a crew below, or lock to leave it here.'
          : 'Lock to finish. See everyone’s visible moves play out.'
    }
    if (!tip) return
    if (pick) el.querySelector(pick)?.classList.add('guidePick')
    const html =
      '<div class="lessonNote"><span>' + tip + '</span>' + btn('guide:leave', 'Skip guide') + '</div>'
    if (kind === 'tree') el.querySelector('.study')?.insertAdjacentHTML('afterbegin', html)
    else el.insertAdjacentHTML('afterbegin', html)
    if (kind === 'sendPlan')
      el.querySelector('.commitRow')?.insertAdjacentHTML('beforebegin', FirstPlay.modeButton())
  }
  function finish() {
    if (!run) return
    stop()
  }

  // These counts are estimates of newly charted ground, never a peek at its contents.
  function outlook(c, a, visible) {
    const rivals = session.game.units.filter(
      (e) => e.p !== session.player && visible.has(e.at) && !G.peaceful(session.game, session.player, e.p)
    )
    const range = rivals.filter((e) => session.world.dist(a.j, e.at) <= G.reach(session.game, e))
    const fresh = [...G.sight(c, session.player)].filter(
      (i) => !session.game.sides[session.player].seen[i]
    ).length
    const k = session.world.map[a.j],
      cover = k === 2 ? 2 : [1, 7].includes(k) ? 1 : 0
    return { fresh, cover, range }
  }
  const reveal = (n) => (n ? 'See ' + n + ' new tile' + (n === 1 ? '' : 's') : 'Already charted')
  const danger = (n) =>
    n ? 'In reach of ' + n + ' visible rival' + (n > 1 ? 's' : '') : 'Outside visible attack ranges'
  function bearingFor(a) {
    const p = session.world.C[a.i],
      q = session.world.C[a.j]
    return ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][
      (Math.round((Math.atan2(q.Y - p.Y, q.X - p.X) * 4) / Math.PI) + 8) % 8
    ]
  }
  function previewLine(a, c) {
    if (!able()) return ''
    const vis = G.sight(session.game, session.player)
    if (!visiblePath(a, vis))
      return '<p class="stepRisk">This route leaves sight. You may run into trouble.</p>'
    const { fresh, range } = outlook(c, a, vis)
    const danger = range.length
      ? 'Within reach of ' +
        range
          .map(
            (u) =>
              G.title(session.game, u) +
              ' (' +
              G.reach(session.game, u) +
              (G.reach(session.game, u) === 1 ? ' tile)' : ' tiles)')
          )
          .join(', ') +
        '.'
      : ''
    return (
      '<p class="stepRisk">' +
      ic('compass', 20) +
      '<span><b>' +
      reveal(fresh) +
      '</b>' +
      (danger ? ' · ' + danger : '') +
      '</span>' +
      (run ? '' : btn('guide:look:' + a.i + ':' + a.j, 'Show tile', 'onMap')) +
      '</p>'
    )
  }
  function routeButton() {
    if (!able()) return ''
    return btn('guide:routes', ic('foot', 20) + 'Compare moves', 'wide walkCompare')
  }
  function compare(at) {
    const u = Number.isFinite(at) ? self(at) : v.mode === 'unit' ? self(v.sel) : null
    const vis = G.sight(session.game, session.player)
    const steps = u ? G.field(session.game, u).filter((a) => visiblePath(a, vis)) : []
    if (!steps.length) {
      const list = army().filter(
        (u) => !u.done && !u.moved && G.field(session.game, u).some((a) => visiblePath(a, vis))
      )
      show(
        'routes',
        'Compare moves',
        '<p>' +
          (u
            ? G.title(session.game, u) +
              (u.done ? ' has acted. ' : u.moved ? ' already moved. ' : ' has no fully visible route. ')
            : '') +
          (list.length
            ? 'Pick a crew to compare its routes.'
            : 'No crew has a visible route left. Try next round.') +
          '</p>' +
          list
            .map((x) =>
              btn(
                'guide:routes:' + x.at,
                pic(teamPic(x)) + '<strong>' + soloName(x) + '</strong>' + ic('next', 20),
                'row'
              )
            )
            .join('') +
          btn('close', 'Back to map', 'wide')
      )
      return
    }
    const rows = steps
      .map((a) => {
        const m = trace(a)
        if (!m) return
        const { fresh, range, cover } = outlook(m.c, a, vis)
        const state = m.u.done
          ? 'Turn spent'
          : m.u.fast
            ? m.list.some((o) => o.k === 'gather')
              ? 'Gather only'
              : 'Action spent'
            : 'Action left'
        const job =
          m.list.find((o) => o.k === 'settle' && G.afford(m.c, o)) ||
          m.list.find((o) => supply(o) && o.k === 'gather') ||
          m.list.find(supply)
        const fight = m.list.some((o) => o.k === 'hit' && vis.has(o.j))
        return { a, fresh, risk: range.length, cover, state, job, fight }
      })
      .filter(Boolean)
    const render = (o, badge = '') => {
      const { a, fresh, risk, cover, state, job, fight } = o
      const heading =
        (G.town(session.game, a.j)?.name || S.biomes[session.world.map[a.j]]) +
        ' · ' +
        a.path.length +
        ' step' +
        (a.path.length === 1 ? '' : 's') +
        ' ' +
        bearingFor(a)
      return btn(
        'guide:path:' + a.i + ':' + a.j,
        '<span class="wayMark">' +
          ic(cover ? 'guard' : fresh ? 'compass' : 'foot', 27) +
          '</span><span>' +
          (badge ? '<small>' + badge + '</small>' : '') +
          '<b>' +
          heading +
          '</b><span>' +
          reveal(fresh) +
          ' · ' +
          state +
          '</span><span class="' +
          (risk ? 'risky' : '') +
          '">' +
          danger(risk) +
          (cover ? ' · ' + cover + ' cover' : '') +
          '</span>' +
          (job || fight
            ? '<span>' +
              (fight ? 'Attack a visible rival' : '') +
              (fight && job ? ' or ' : '') +
              (job ? jobName(job) : '') +
              '</span>'
            : '') +
          '</span>' +
          ic('next', 17),
        'wayRow'
      )
    }
    const top = []
    function best(list, name) {
      const row = list.find((x) => !top.some((y) => y.row === x))
      if (row) top.push({ row, name })
    }
    best(
      rows.filter((x) => x.job?.k === 'settle'),
      'New settlement'
    )
    best(
      rows.filter((x) => x.fresh).sort((a, b) => b.fresh - a.fresh || a.risk - b.risk),
      'Explore'
    )
    best(
      rows.filter((x) => x.cover).sort((a, b) => a.risk - b.risk || b.cover - a.cover),
      'Take cover'
    )
    best(
      rows.filter((x) => x.job).sort((a, b) => a.risk - b.risk || a.a.path.length - b.a.path.length),
      'Work after moving'
    )
    if (!top.length)
      best(
        rows.slice().sort((a, b) => a.risk - b.risk || a.a.path.length - b.a.path.length),
        'Short route'
      )
    const rest = rows.filter((o) => !top.some((x) => x.row === o))
    show(
      'routes',
      G.title(session.game, u) + ' moves',
      '<p class="wayIntro">Tap to preview. Only visible routes are compared. Rivals can move and fog can hide others.</p>' +
        top.map((x) => render(x.row, x.name)).join('') +
        (rest.length
          ? '<details><summary>All other visible moves (' +
            rest.length +
            ')</summary>' +
            rest.map((row) => render(row)).join('') +
            '</details>'
          : '') +
        btn('guide:routes:-1', 'Switch crew', 'wide') +
        btn('close', 'Back to map', 'wide')
    )
  }
  function landmark(t) {
    if (!roomOK()) return ''
    const goal = G.milestone(t)
    if (!goal)
      return (
        '<div class="townStep"><b>Beacon reached</b> · ' +
        G.beds(session.game, t) +
        ' beds here · ' +
        G.range(t) +
        ' tiles of reach</div>'
      )
    const next = { ...t, grow: goal, lvl: t.lvl + 1 }
    const change = (label, fn) => '<span>' + label + '<b>' + fn(t) + ' → ' + fn(next) + '</b></span>'
    const what = [
      'Link a land site for a road. It gives one extra step. A Town lets you choose a tradition.',
      'Station a crew here to add a Citadel or an Academy.',
      'Your full tower can absorb up to 2 damage on the first hit.',
    ][t.lvl]
    return (
      '<section class="townStep"><div><b>' +
      G.tiers[t.lvl] +
      ' → ' +
      G.tiers[next.lvl] +
      '</b><strong>' +
      (goal - t.grow) +
      ' growth left</strong></div><progress max="' +
      goal +
      '" value="' +
      t.grow +
      '" aria-label="Growth to ' +
      G.tiers[next.lvl] +
      '"></progress><div class="townStats">' +
      change('Local beds', (a) => G.beds(session.game, a)) +
      change('Max wall', G.maxwall) +
      change('Tile reach', G.range) +
      '</div><p>' +
      what +
      '</p>' +
      btn('guide:grow:' + t.at, 'Find growth jobs ' + ic('next', 18), 'wide main') +
      '</section>'
    )
  }
  // Called only on request. A crew needs a visible path and an actual job
  // remaining on arrival. Occupied and unaffordable are separate cases.
  function villages() {
    if (!able()) return
    const sight = G.sight(session.game, session.player),
      places = new Map(),
      rows = []
    for (const t of session.game.towns) if (t.p === -1 && sight.has(t.at)) places.set(t.at, t)
    if (places.size)
      for (const unit of ready()) {
        const list = G.field(session.game, unit)
        for (const a of list) {
          if (!places.has(a.j)) continue
          const here = a.k === 'settle'
          if (!here && (!visiblePath(a, sight) || a.stop)) continue
          const result = here ? { c: session.game, list } : trace(a)
          const job = result?.list.find((x) => x.k === 'settle')
          if (!job) continue
          const ok = G.afford(result.c, job),
            d = here ? 0 : a.path.length,
            t = places.get(a.j)
          const line = ok ? 'Pay ' + costText(job) : 'Need ' + short(job) + ' more'
          const how = d ? d + ' step' + (d === 1 ? '' : 's') + ' ' + bearingFor(a) : 'Here'
          const action = btn(
            'guide:job:' + unit.at + ':' + a.j + ':settle',
            pic(teamPic(unit)) +
              '<span><small>' +
              soloName(unit) +
              ' · ' +
              how +
              '</small><b>' +
              t.name +
              '</b><span>' +
              line +
              '</span></span>' +
              ic('next', 17),
            'wayRow'
          )
          rows.push({ ok, d, action })
        }
      }
    rows.sort((a, b) => Number(b.ok) - Number(a.ok) || a.d - b.d)
    const paths = rows.map((x) => x.action)
    const more =
      paths.length > 4
        ? '<details><summary>Other crews and routes (' +
          (paths.length - 4) +
          ')</summary>' +
          paths.slice(4).join('') +
          '</details>'
        : ''
    const message = paths.length
      ? 'Pick a crew to see the village. Move there, then tap Settle. You gain beds and a place to train. Research can cost more.'
      : places.size
        ? 'No crew can settle a village this round. Get a Rider, Guard, Pike, Runner or Steward close enough to arrive with an action left.'
        : 'No unclaimed villages in sight. Explore near the clouds and look for houses with a flag.'
    show(
      'newPlaces',
      'Settle a village',
      '<p class="wayIntro">' +
        message +
        '</p>' +
        paths.slice(0, 4).join('') +
        more +
        (!paths.length ? routeButton() : '') +
        btn('cities', 'Back to Towns', 'wide')
    )
  }

  function growthJobs(t) {
    if (!t || t.p !== session.player) return
    const vis = G.sight(session.game, session.player),
      choices = [],
      checked = new Set()
    const range = G.range(t)
    const actors = army().filter(
      (u) =>
        !u.done && u.patrol == null && session.world.dist(t.at, u.at) <= range + G.speed(session.game, u) + 2
    )
    const paths = []
    for (const u of actors) {
      const list = G.field(session.game, u)
      if (session.world.dist(u.at, t.at) <= range) paths.push({ u, at: u.at, d: 0 })
      for (const a of list)
        if (visiblePath(a, vis) && !a.stop && session.world.dist(t.at, a.j) <= range)
          paths.push({ u, at: a.j, d: a.path.length, a })
    }
    paths.sort((a, b) => a.d - b.d || Number(b.u.r === 4) - Number(a.u.r === 4))
    for (const path of paths) {
      const { u, at, d, a } = path
      const workAt = a ? trace(a) : { c: session.game, list: G.field(session.game, u) }
      if (!workAt) continue
      for (const o of workAt.list) {
        if (!work.includes(o.k) || o.town !== t.at || !G.afford(workAt.c, o)) continue
        const key = at + '-' + o.k + '-' + u.id
        if (checked.has(key)) continue
        const c = structuredClone(workAt.c)
        if (!G.execute(c, o)) continue
        const next = G.town(c, t.at),
          gain = next.grow - t.grow
        if (gain <= 0) continue
        choices.push({ u, at, d, o, next, gain })
        checked.add(key)
      }
    }
    choices.sort((a, b) => b.gain - a.gain || a.d - b.d)
    const primary = [],
      extra = [],
      seen = new Set()
    for (const { u, at, d, o, next, gain } of choices) {
      const label = jobName(o),
        boost = next.lvl > t.lvl ? ' · ' + G.tiers[next.lvl] + ' reached' : ''
      const button = btn(
        'guide:job:' + u.at + ':' + at + ':' + o.k,
        pic(teamPic(u)) +
          '<span><small>' +
          soloName(u) +
          ' · ' +
          (d ? d + ' step' + (d === 1 ? '' : 's') + ' ' + bearingFor({ i: u.at, j: at }) : 'Here') +
          '</small><b>' +
          label +
          ' · +' +
          gain +
          ' growth</b><span>' +
          S.biomes[session.world.map[at]] +
          ' · ' +
          coin(o) +
          '</span><span>' +
          t.grow +
          ' → ' +
          next.grow +
          boost +
          '</span></span>' +
          ic('next', 17),
        'wayRow'
      )
      const family = [o.k, o.stock, gain, jobName(o)].join('-')
      if (seen.has(family) || primary.length >= 4) extra.push(button)
      else {
        primary.push(button)
        seen.add(family)
      }
    }
    const info =
      primary.join('') +
      (extra.length
        ? '<details><summary>Other crews and locations (' +
          extra.length +
          ')</summary>' +
          extra.join('') +
          '</details>'
        : '')
    show(
      'townJobs',
      'Grow ' + t.name,
      '<p class="wayIntro">' +
        (info
          ? 'Pick a job to see the crew or preview a move. Each option starts from your current plan.'
          : 'No growth job here is ready. Move a crew onto fresh ground near this town, or try again next round.') +
        '</p>' +
        info +
        btn('guide:town:' + t.at, 'Back to growth', 'wide') +
        btn('purse', 'Find supplies', 'wide')
    )
  }

  // A blocked order does not create a replay frame. Keep just this browser's
  // own submitted, visible destinations while awaiting the next report.
  let sent = null
  function submitting() {
    if (!roomOK()) return
    const moves = []
    for (const h of session.history) {
      const group = h.orders || [h.order]
      if (!group.some((a) => a.k === 'go' || a.k === 'hit')) continue
      const c = JSON.parse(h.s)
      for (const a of group) {
        const u = G.unit(c, a.i)
        if ((a.k === 'go' || a.k === 'hit') && u?.p === session.player && G.sight(c, session.player).has(a.j))
          moves.push({ kind: a.k, name: G.title(c, u), at: a.j })
        if (group.length > 1) G.execute(c, a)
      }
    }
    sent = { key: keyOf(), round: session.game.round, moves }
  }
  function attempt(r, n) {
    if (!sent || sent.key !== keyOf() || sent.round !== r.round || r.timedOut) return
    const reason = r.notes[n],
      kind = reason.includes('Same destination') ? 'go' : reason.includes('Strike skipped') ? 'hit' : null
    const moves = sent.moves.filter((m) => m.kind === kind && reason.startsWith(m.name + ' · '))
    if (moves.length === 1 && session.game.sides[session.player].seen[moves[0].at]) return moves[0]
  }
  // Use the same masked snapshots as the film. Do not look at today's
  // units to identify a prior attacker or infer a location for a skipped order.
  function eventLabels(r) {
    const towns = { ...r.opening?.towns },
      units = { ...r.opening?.units }
    return r.events.map((e) => {
      const t = towns[e.at],
        next = e.diff?.towns?.[e.at],
        wall = !!t && next && (e.k === 'volley' || (e.k === 'hit' && e.text.includes('wall damage')))
      const participants = Object.values(units).filter(
        (u) => u.at === e.at || (e.from != null && u.at === e.from)
      )
      const own = participants.find((u) => u.p === session.player)
      let text = e.text,
        priority = 0
      if (wall && t.p !== next.p) {
        text =
          (t.p === session.player
            ? 'Lost '
            : next.p === session.player
              ? 'Captured '
              : 'Control changed · ') + t.name
        priority = 3
      } else if (wall && t.wall !== next.wall) {
        text = t.name + ' wall · ' + t.wall + ' → ' + next.wall
        priority = 1
      } else if (e.k === 'hit' && own && e.diff?.units?.[own.id] === null) {
        text = 'Lost your ' + G.title(session.game, own)
        priority = 2
      } else if (e.k === 'hit' && own && e.diff?.units?.[own.id]?.hp < own.hp) {
        const hp = e.diff.units[own.id].hp
        text = G.title(session.game, own) + ' · ' + own.hp + ' → ' + hp + ' HP'
      }
      for (const [dst, src] of [
        [towns, e.diff?.towns],
        [units, e.diff?.units],
      ])
        for (const [k, x] of Object.entries(src || {})) {
          if (x === null) delete dst[k]
          else dst[k] = x
        }
      return { text, priority }
    })
  }
  function recap(all = false) {
    const r = session.room?.report
    if (!r || Stands.active) return
    const list = r.events || [],
      issues = [],
      other = [],
      labels = eventLabels(r)
    let blocked = 0,
      misses = 0
    for (const [n, line] of r.notes.entries()) {
      if (/Same destination|Strike skipped|no longer possible/.test(line)) {
        if (line.includes('Same destination')) blocked++
        if (line.includes('Strike skipped')) misses++
        const clean = line
          .replace('Same destination. Stayed put.', 'Another crew chose the same tile. Both stayed put.')
          .replace('Order no longer possible. No cost.', 'Couldn’t carry out this order. No supplies spent.')
        issues.push(
          '<div class="failedMove"><span>' +
            clean +
            '</span>' +
            (attempt(r, n) ? btn('guide:miss:' + n, 'Show tile') : '') +
            '</div>'
        )
      } else other.push('<li>' + line + '</li>')
    }
    const keyEvents = [],
      ordinary = []
    for (const [i, e] of list.entries()) {
      const combat = ['hit', 'volley'].includes(e.k),
        entry = e.text.endsWith('came into view')
      const key = combat || entry || ['care', 'settle'].includes(e.k)
      const { text, priority } = labels[i]
      const label = entry
        ? 'New sighting'
        : combat
          ? 'Battle'
          : e.k === 'care'
            ? 'Healing'
            : e.k === 'settle'
              ? 'Settlement'
              : 'Order'
      const jump = btn(
        'guide:event:' + i,
        ic(combat ? 'sword' : entry ? 'compass' : e.k === 'care' ? 'heart' : 'foot', 20) +
          '<span><small>' +
          label +
          ' · ' +
          (i + 1) +
          ' of ' +
          list.length +
          '</small><b>' +
          text +
          '</b></span>' +
          ic('next', 17),
        'replayJump',
        'aria-label="Replay ' + (i + 1) + ' · ' + text + '"'
      )
      const row =
        '<div class="chapter' +
        (priority >= 2 ? ' setback' : '') +
        '">' +
        jump +
        btn(
          'seeChange:' + i,
          'Map',
          'chapterMap',
          'aria-label="Show visible event ' + (i + 1) + ' on today’s map"'
        ) +
        '</div>'
      ordinary.push(row)
      if (key) keyEvents.push({ priority, row })
    }
    const focus = all
      ? ordinary
      : keyEvents.length
        ? keyEvents.sort((a, b) => b.priority - a.priority).map((x) => x.row)
        : ordinary.slice(0, 3)
    const counts = [
      blocked ? blocked + ' blocked' : null,
      misses ? misses + ' missed' : null,
      issues.length - blocked - misses ? issues.length - blocked - misses + ' cancelled' : null,
    ]
      .filter(Boolean)
      .join(' · ')
    const notes =
      issues.length > 1
        ? '<details class="interruptions"><summary>' + counts + '</summary>' + issues.join('') + '</details>'
        : issues.join('')
    const summary = `<div class="roundTally"><b>${r.done} ${r.done === 1 ? 'order' : 'orders'} carried out</b>${r.lost ? '<b>' + r.lost + ' crew' + (r.lost === 1 ? '' : 's') + ' lost</b>' : ''}</div>`
    const rows = focus.length
      ? '<h3>' +
        (all ? 'Visible events' : keyEvents.length ? 'Key moments' : 'On the map') +
        '</h3><p class="replayHint">Tap to replay a moment. Map shows that place now.</p>' +
        focus.join('')
      : ''
    const extra =
      !all && list.length > focus.length
        ? btn('turnEvents', 'All ' + list.length + ' visible events', 'wide')
        : ''
    const totals = other.length
      ? '<details><summary>Combat details</summary><ul class="planNotes">' +
        other.join('') +
        '</ul></details>'
      : ''
    const next = btn(
      'close',
      session.room.locked || over() ? 'Back to map' : 'Plan round ' + session.game.round,
      'wide main'
    )
    show(
      all ? 'turnEvents' : 'planReport',
      'Round ' + r.round + (all ? ' · Events' : ' results'),
      summary +
        (!all && !over() ? FirstPlay.gains(r) : '') +
        next +
        notes +
        (!all && !over() ? Compass.nudge() : '') +
        rows +
        extra +
        totals +
        (list.length ? btn('replay', 'Play from start', 'wide') : '') +
        (all ? btn('planReport', 'Back to results', 'wide') : '')
    )
  }

  function handle(code) {
    const [, k, b, j, type] = code.split(':'),
      i = +b
    if (!roomOK() || v.busy) return
    if (k === 'event') {
      if (!session.room.report?.events?.[i]) return
      return Film.start(false, i)
    }
    if (k === 'miss') {
      const dest = session.room.report && attempt(session.room.report, i)
      if (!dest) return
      return CatchUp.locate(-1, { at: dest.at, text: 'Your intended tile · order interrupted' })
    }
    if (k === 'skip' || k === 'leave') {
      store({ off: true, round: session.game.round })
      stop()
      if (k === 'skip') close()
      else {
        panel.querySelector('.lessonNote')?.remove()
        $('close').focus()
      }
      return
    }
    if (!able()) return
    if (k === 'mode') return FirstPlay.motionChoice()
    if (k === 'modePick') {
      FirstPlay.setCheck(!i)
      close()
      sync()
      if (run) PlanDesk.review()
      else toast(session.previewMoves ? 'Tap the same tile twice to move' : 'One tap sends a move')
      return
    }
    if (k === 'start') return begin()
    if (k === 'focus') return focus()
    if (k === 'pass') return skipStep()
    if (k === 'places') return villages()
    if (k === 'routes') return compare(i)
    if (k === 'grow') return growthJobs(G.town(session.game, i))
    if (k === 'town' && G.town(session.game, i)?.p === session.player) {
      select(i, 'town', null, true)
      return growthStudy()
    }
    if (k === 'look') {
      const u = self(i),
        a = u && G.field(session.game, u).find((o) => o.k === 'go' && o.j === +j)
      if (!a || !visiblePath(a, G.sight(session.game, session.player))) return
      close()
      select(i, 'unit', null, true)
      session.checkStep = true
      sync()
      return CatchUp.locate(-1, {
        at: a.j,
        text: S.biomes[session.world.map[a.j]] + ' · tap the tile to preview. No move sent.',
      })
    }
    if (k === 'path' || k === 'job') {
      const u = self(i)
      if (!u || u.done || !G.sight(session.game, session.player).has(+j)) return
      close()
      select(i, 'unit', null, true)
      if (i !== +j) return preview(+j)
      const button = $('card').querySelector('[data-op^="act:' + type + ':"]')
      if (button) {
        button.focus({ preventScroll: true })
        button.classList.add('jobMark')
        setTimeout(() => button.classList.remove('jobMark'), 3000)
      }
      toast('Choose the job below. Nothing spent yet.')
    }
  }
  return {
    welcome,
    begin,
    handle,
    receive,
    after,
    picked,
    render,
    modal,
    position,
    landmark,
    routeButton,
    previewLine,
    recap,
    submitting,
    finish,
    get on() {
      return !!run
    },
  }
})()

export { Guide }
