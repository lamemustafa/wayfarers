import { rivalXp } from './spoils.mjs'

export function createTactics({
  document = globalThis.document,
  window = globalThis.window,
  $,
  G,
  P,
  SafeTap,
  active,
  army,
  battleLedger,
  canAct,
  cancel,
  close,
  commit,
  house,
  ic,
  paint,
  pic,
  planning,
  rect,
  resize,
  session,
  teamPic,
  v,
}) {
  // Use exactly the engine's end-of-round rest, survivor and support calculation.
  const Tactics = (() => {
    let box,
      player,
      mode,
      choices,
      pick,
      keep,
      oldOptions,
      fromVersion,
      showMath = false,
      unitID
    const support = (u) =>
      !!u && (G.kind(session.game, u) === 8 || [44, 46, 49].includes(G.skill(session.game, u)))
    const predicted = (state, id) => {
      const copy = structuredClone(state)
      G.finishSeat(copy, session.player)
      const totals = new Map(G.army(copy, session.player).map((u) => [u.id, u.hp]))
      const start = new Map(G.army(state, session.player).map((u) => [u.id, u]))
      // Silence just the support trait for marginal contribution, keeping
      // the original geometry, actions, walls, other healers and rest.
      const other = structuredClone(state)
      other.units = other.units.filter((u) => u.id !== id)
      G.finishSeat(other, session.player)
      const assisted = new Set(
        G.relief(other, session.player)
          .filter((r) => r.aid || r.gate || r.self)
          .map((r) => r.u.id)
      )
      return new Map(
        G.army(other, session.player).map((u) => {
          const own = start.get(u.id)
          return [
            u.id,
            {
              end: totals.get(u.id),
              extra: totals.get(u.id) - u.hp,
              rest: !own.done && !own.moved && !assisted.has(u.id),
            },
          ]
        })
      )
    }
    function canHelp(u, opts) {
      return support(u) && !u.done && !u.fast && routes(u, opts, true).length > 0
    }
    function routes(player, oldOptions, firstOnly = false) {
      const unitID = player.id
      const allies = army().filter((f) => f !== player && f.patrol == null && f.hp < G.hp(f))
      const best = new Map()
      if (!allies.length) return []
      const known = G.sight(session.game, session.player),
        viable = [null, ...oldOptions.filter((a) => a.k === 'go' && a.path?.every((i) => known.has(i)))]
      const w0 = session.world,
        near = (at) => allies.some((f) => w0.dist(f.at, at) <= 2)
      if (!viable.some((move) => near(move?.j ?? player.at))) return []
      const staying = predicted(session.game, unitID)
      for (const move of viable) {
        if (move && !near(move.j)) continue
        const test = structuredClone(session.game)
        if (move && !G.execute(test, move)) continue
        const h = G.army(test, session.player).find((f) => f.id === unitID)
        if (
          !h ||
          !support(h) ||
          !G.relief(test, session.player).some((row) => row.source?.id === unitID && row.amount)
        )
          continue
        const heals = move ? predicted(test, unitID) : staying
        const total = Array.from(heals.values()).reduce((n, o) => n + o.extra, 0)
        const lost = allies
          .filter((f) => heals.get(f.id)?.end < staying.get(f.id)?.end)
          .map((f) => ({ f, amount: staying.get(f.id).end - heals.get(f.id).end }))
        const saved = allies.filter((f) => heals.get(f.id)?.extra > 0)
        for (const f of allies) {
          const res = heals.get(f.id)
          if (!res || res.extra <= 0) continue
          if (firstOnly) return [f]
          const score = 10000 * res.extra + Number(!move) * 5000 + total * 12 - (move?.path.length || 0)
          const prev = best.get(f.id)
          if (!prev || score > prev.score)
            best.set(f.id, {
              f,
              at: f.at,
              name: G.title(session.game, f),
              step: move,
              score,
              total,
              lost,
              saved,
              ...res,
            })
        }
      }
      return [...best.values()].sort((a, b) => Number(!!a.step) - Number(!!b.step) || b.extra - a.extra)
    }
    function explain() {
      const h = G.skill(session.game, player)
      if (h === 44) return 'End on a grove, orchard or home ground to heal adjacent land crews by up to 2.'
      if (h === 46) return 'End beside ships or Throwers to restore up to 3 HP.'
      if (h === 49) return 'Adjacent land crews recover up to 3 HP at round end.'
      return (
        'At round end, nearby allies heal automatically. ' +
        (h === 8
          ? 'Adjacent allies gain up to 4 HP.'
          : h === 38
            ? 'Ships within 2 gain up to 3 HP. Other neighbours gain up to 2.'
            : h === 48
              ? 'Neighbours gain up to 2 HP. Land allies 2 tiles away also heal.'
              : 'Adjacent allies gain up to 2 HP.')
      )
    }
    function open(type, direct = -1) {
      if (!canAct() || v.busy || !active() || v.mode !== 'unit' || box?.open) return
      player = active()
      unitID = player.id
      mode = type
      showMath = false
      if (player.p !== session.player || (type === 'heal' && !support(player))) return
      if (v.aim) cancel()
      oldOptions = v.opts
      fromVersion = session.room?.version
      choices =
        mode === 'heal'
          ? routes(player, oldOptions)
          : oldOptions
              .filter((a) => a.k === 'hit' && G.legal(session.game, a))
              .map((a) => {
                const f = G.unit(session.game, a.j)
                return { f, at: a.j, name: f ? G.title(session.game, f) : G.town(session.game, a.j).name, a }
              })
      if (!choices.length && mode === 'attack') return
      pick = direct >= 0 ? choices.findIndex((o) => o.at === direct) : choices.length === 1 ? 0 : -1
      keep = { ...v.cam }
      v.opts = []
      v.fx = null
      close()
      SafeTap.clear()
      if (!box) {
        box = document.createElement('dialog')
        box.id = 'tactics'
        document.body.append(box)
        box.addEventListener('cancel', (e) => {
          e.preventDefault()
          dismiss()
        })
        box.onclick = (e) => {
          const button = e.target.closest('[data-tact]')
          if (!button) return
          e.stopPropagation()
          const key = button.dataset.tact
          if (key === 'back') return dismiss()
          if (key === 'math') {
            showMath = !showMath
            render()
            box.querySelector('.why')?.focus()
            return
          }
          if (key === 'commit') {
            const row = choices[pick],
              a = row?.a || row?.step
            const valid =
              session.room?.version === fromVersion &&
              canAct() &&
              active()?.id === unitID &&
              !v.busy &&
              a &&
              G.legal(session.game, a)
            dismiss()
            if (valid) return commit(a)
            return
          }
          if (key === 'stay') return dismiss()
          if (Number.isInteger(+key) && choices[+key]) {
            pick = +key
            showMath = false
            render(true)
          }
        }
        window.addEventListener('resize', () => {
          if (box.open)
            requestAnimationFrame(() => {
              if (box.open) render()
            })
        })
      }
      document.body.classList.add('pickMode')
      box.setAttribute('aria-label', mode === 'heal' ? 'Healing preview' : 'Choose a target')
      box.showModal()
      resize()
      render()
    }
    function dismiss() {
      if (!box?.open) return
      box.close()
      box.replaceChildren()
      document.body.classList.remove('pickMode')
      v.opts = oldOptions
      v.cam = keep
      choices = []
      player = null
      resize()
    }
    function render(refocus = false) {
      const heal = mode === 'heal',
        row = choices[pick],
        n = choices.length
      const heading = heal ? 'Healing' : 'Attack',
        hero = G.title(session.game, player)
      let title = heal ? 'Choose a wounded ally' : 'Choose an enemy',
        desc = heal
          ? 'Tap a green ring to plan help. Allies in reach heal after combat.'
          : 'Tap an enemy to compare. Only Strike commits.',
        action = '',
        detail = ''
      if (!n && heal) {
        title = army().some((f) => f !== player && f.hp < G.hp(f))
          ? 'No extra healing in reach'
          : 'No wounded allies'
        desc =
          explain() +
          (title.startsWith('No wounded')
            ? ' No healing order is needed.'
            : ' Rest or another healer may already cover these wounds.')
        action = '<button data-tact="stay">Back to the map</button>'
      } else if (row) {
        if (heal) {
          title = (n > 1 ? pick + 1 + ' · ' : '') + row.name + ' · ' + row.f.hp + ' → ' + row.end + ' HP'
          const rest = row.end - row.f.hp - row.extra
          desc =
            '+' +
            row.extra +
            ' HP from ' +
            hero +
            (rest > 0 ? ' · +' + rest + (row.rest ? ' from rest' : ' from other care') : '') +
            '. ' +
            (row.step ? 'Move to the footprints.' : 'Already in reach.')
          const gain = row.saved.length > 1 ? 'Helps ' + row.saved.length + ' allies. ' : ''
          const who = row.lost[0],
            which = who ? choices.findIndex((c) => c.f === who.f) : -1
          const lost = !who
            ? ''
            : row.lost.length > 1
              ? row.lost.length + ' other allies would get less healing.'
              : (which >= 0 ? 'Ally ' + (which + 1) : 'Another ' + G.title(session.game, who.f)) +
                ' would heal ' +
                who.amount +
                ' HP less.'
          const effort = !row.step
            ? 'Stay here to heal automatically. '
            : row.step.stop
              ? 'Uses the whole turn. '
              : 'You can still act. '
          action = row.step
            ? '<button class="give" data-tact="commit">Move ' +
              row.step.path.length +
              (row.step.path.length === 1 ? ' tile' : ' tiles') +
              ' to help</button>'
            : '<button class="give" data-tact="stay">Got it · auto heal</button>'
          detail =
            (lost ? '<p class="fatal">' + lost + '</p>' : '') +
            '<small>' +
            gain +
            effort +
            'Healing follows combat if both survive.</small>'
        } else {
          const a = row.a
          title =
            (n > 1 ? pick + 1 + ' · ' : '') +
            row.name +
            ' · ' +
            (a.wall ? 'wall ' : '') +
            a.hp0 +
            ' → ' +
            (a.hp0 - a.hit) +
            (a.wall ? '' : ' HP')
          desc =
            'You ' +
            player.hp +
            ' → ' +
            a.left +
            ' HP · ' +
            (a.left === 0
              ? 'You fall'
              : a.back
                ? 'They hit back −' + a.back + (a.kill || a.wall ? '' : ' and earn 1 XP')
                : 'No hit back')
          detail =
            '<small>' +
            (planning && session.room
              ? a.wall && session.game.reliefRule === 1
                ? 'If a crew reaches the gate first, your wall strike misses.'
                : 'Forecast only. Both sides plan at once.'
              : 'Strikes at once and uses this crew’s action.') +
            '</small>'
          action =
            '<button class="why" data-tact="math" aria-expanded="' +
            showMath +
            '">' +
            (showMath ? 'Less' : 'Why?') +
            '</button><button class="give" data-tact="commit">' +
            (a.kill && a.wall ? 'Capture' : a.left === 0 ? 'Strike · lose unit' : 'Strike −' + a.hit) +
            '</button>'
          if (showMath)
            detail +=
              '<div class="damageInfo">' +
              battleLedger(a) +
              (a.wall ? '' : rivalXp(a, row.f)) +
              (a.splash?.length
                ? '<p>' + a.splash.length + ' adjacent enemies take up to ' + a.splashPower + ' damage.</p>'
                : '') +
              '</div>'
        }
      }
      box.dataset.mode = mode
      const brief = (c) =>
        heal
          ? c.step
            ? 'Move ' + c.step.path.length
            : 'Stay'
          : c.a.left <= 0
            ? 'You fall'
            : c.a.back
              ? 'You −' + c.a.back
              : 'No hit back'
      const chips =
        n > 1
          ? '<div class="targetRail">' +
            choices
              .map((c, i) => {
                const delta = heal ? '+' + c.extra : '−' + c.a.hit
                const name = c.name,
                  art = c.f ? teamPic(c.f) : house(G.town(session.game, c.at))
                return (
                  '<button data-tact="' +
                  i +
                  '" aria-pressed="' +
                  (pick === i) +
                  '" aria-label="' +
                  (i + 1) +
                  ' · ' +
                  name +
                  ' ' +
                  delta +
                  ' · ' +
                  brief(c) +
                  '"><span class="pinID">' +
                  (i + 1) +
                  '</span>' +
                  pic(art) +
                  '<span class="risk"><b>' +
                  delta +
                  (c.a?.wall ? ' wall' : ' HP') +
                  '</b><em class="' +
                  (c.a?.left === 0 ? 'fatal' : '') +
                  '">' +
                  brief(c) +
                  '</em></span></button>'
                )
              })
              .join('') +
            '</div>'
          : ''
      box.innerHTML =
        '<div class="tactHead"><b>' +
        hero +
        ' · ' +
        heading +
        '</b><button data-tact="back">Back</button></div><div id="fieldPins"></div><div id="decision">' +
        chips +
        '<div aria-live="polite"><h2>' +
        title +
        '</h2><p class="' +
        (row?.a?.left === 0 ? 'fatal' : '') +
        '">' +
        desc +
        '</p></div>' +
        detail +
        (action ? '<div class="goRow">' + action + '</div>' : '') +
        '</div>'
      // A direct aim can preselect an off-screen target before the first tap.
      // Keep it in view on open and resize without stealing keyboard focus.
      if (row && n > 1) {
        const focus = box.querySelector('.targetRail [aria-pressed=true]')
        const rail = focus?.parentElement
        if (rail) {
          if (refocus) focus.focus({ preventScroll: true })
          const card = focus.getBoundingClientRect()
          const strip = rail.getBoundingClientRect()
          rail.scrollLeft += card.left - strip.left + (card.width - strip.width) / 2
        }
      }
      const top = box.firstChild.getBoundingClientRect().bottom,
        bottom = $('decision').getBoundingClientRect().top
      const points = [player.at, ...choices.flatMap((o) => [o.at, ...(o.step ? [o.step.j] : [])])].map(
        (i) => session.world.C[i]
      )
      const L = Math.min(...points.map((c) => c.X)),
        R = Math.max(...points.map((c) => c.X)),
        T = Math.min(...points.map((c) => c.Y)),
        B = Math.max(...points.map((c) => c.Y))
      const r = rect(),
        z = Math.max(0.28, Math.min(1.18, (r.width - 62) / (R - L + 60), (bottom - top - 46) / (B - T + 80)))
      v.cam = { x: (L + R) / 2, y: (T + B) / 2 - 12 - ((bottom + top) / 2 - r.y - v.height / 2) / z, z }
      paint()
      const style = (i, f) => {
        const c = session.world.C[i],
          point = f ? P.actor(session.game, i, f) : null
        const x = r.x + v.width / 2 + ((point?.x ?? c.X) - v.cam.x) * z,
          y = r.y + v.height / 2 + ((point ? point.y - 25 : c.Y) - v.cam.y) * z
        return (
          'left:' +
          Math.round(x) +
          'px;top:' +
          Math.round(y) +
          'px;--pin:' +
          Math.round(Math.min(76, Math.max(44, 64 * z))) +
          'px'
        )
      }
      $('fieldPins').innerHTML =
        choices
          .map(
            (o, i) =>
              '<button class="mapPin" style="' +
              style(o.at, o.f) +
              '" data-tact="' +
              i +
              '" aria-label="' +
              (i + 1) +
              ' · ' +
              o.name +
              ' · ' +
              brief(o) +
              '" aria-pressed="' +
              (i === pick) +
              '"><b>' +
              (heal && n === 1 ? '+' + o.extra : i + 1) +
              '</b></button>'
          )
          .join('') +
        (row?.step
          ? '<span class="toHelp" style="' + style(row.step.j) + '">' + ic('foot', 18) + '</span>'
          : '')
      if (!refocus) box.querySelector('[data-tact=back]')?.focus({ preventScroll: true })
    }
    return {
      support,
      canHelp,
      open,
      dismiss,
      get active() {
        return !!box?.open
      },
    }
  })()
  return Tactics
}
