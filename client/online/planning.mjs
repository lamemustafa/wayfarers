import { Fieldbook } from '../people/fieldbook.mjs'
import { G, S, ic, panel, planning } from '../runtime/core.mjs'

import { key, v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { btn, costText, gkeys, names, pic, teamPic } from '../ui/components.mjs'
import { army, over, ready } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { giftBrief } from '../settlements/benefits.mjs'
import { preview } from '../map/move-preview.mjs'
import { craft, label, siteGain } from '../orders/labels.mjs'
import { changeLine } from '../economy/budget.mjs'

import { select } from '../runtime/selection.mjs'
import { canGroup } from '../map/scout.mjs'
import { short } from '../economy/shortage.mjs'
import { commit } from '../orders/commit.mjs'
import { roleArt } from '../setup/preset.mjs'
import { canAct, watching } from '../runtime/mode.mjs'
import { muster, train } from '../settlements/train.mjs'
import { quote } from '../research/route.mjs'

/** @type {typeof import("../table.mjs").Table} */
let Table
/** @type {typeof import("../guide/strategy.mjs").Compass} */
let Compass
/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
/** @type {typeof import("../guide/opening-plans.mjs").localPlan} */
let localPlan
/** @type {typeof import("../guide/opening-plans.mjs").openings} */
let openings
/** @type {typeof import("../research/tree.mjs").research} */
let research
export function bindOnlinePlanning(ports) {
  ;({ Table, Compass, Guide, localPlan, openings, research } = ports)
}

// Local presentation only. The host still checks every real order.
const Sail = (() => {
  const enabled = () =>
    !!(planning && session.room && session.room.seat === session.player && !watching() && !over())
  const actor = () => enabled() && canAct() && !v.busy
  const keyOf = () => key + '.discovery.' + session.room.code + '.' + session.player
  const localPins = new Map()
  function goal() {
    if (!enabled()) return null
    let x = localPins.get(keyOf())
    if (x === undefined)
      try {
        x = localStorage.getItem(keyOf())
      } catch {}
    return x != null &&
      /^\d+$/.test(x) &&
      +x < (session.game.style === 'dominion' ? G.tech.length : 16) &&
      !quote(+x).closed
      ? +x
      : null
  }
  function mark(n) {
    if (!enabled() || !G.tech[n]) return
    const id = keyOf(),
      value = goal() === n ? null : String(n)
    localPins.set(id, value)
    try {
      if (value == null) localStorage.removeItem(id)
      else localStorage.setItem(id, value)
    } catch {}
    research(n)
  }
  const jobs = [
    'Explore',
    'Defend',
    'Shoot',
    'Transport',
    'Gather',
    'Stop riders',
    'Siege',
    'Chase',
    'Heal',
    'Bombard',
  ]
  const sea = (k) => k === 3 || k === 9
  function school(t, info, pref) {
    if (!actor() || !t || t.p !== session.player) return
    const opts = G.city(session.game, t),
      at = (k) => opts.find((a) => a.k === 'train' && a.v === k),
      tech = (k) => G.unlock[k],
      locked = (k) => tech(k) != null && !G.has(session.game, session.player, tech(k))
    const roles = [4, 0, 1, 2, 8, 5, 6, 7, 3, 9].filter((k) => session.game.style === 'dominion' || k < 5)
    const k = roles.includes(pref)
      ? pref
      : (opts.find((a) => G.afford(session.game, a))?.v ?? opts[0]?.v ?? 4)
    const name = (n) => G.roles[n][0],
      action = at(k),
      h = session.game.sides[session.player],
      war = session.game.style === 'dominion'
    const state = (n) =>
      locked(n)
        ? 'Research'
        : !at(n)
          ? sea(n) && t.port < 0
            ? 'No port'
            : 'Blocked'
          : !G.afford(session.game, at(n))
            ? 'Need supplies'
            : 'Ready'
    const shelf = roles
      .map((n) =>
        btn(
          'pickJob:' + n,
          pic(roleArt(session.player, n)) +
            '<b>' +
            name(n) +
            '</b><small>' +
            jobs[n] +
            '</small>' +
            (locked(n)
              ? '<i aria-hidden="true">' + ic('lock', 13) + '</i>'
              : state(n) === 'Ready'
                ? ''
                : '<i aria-hidden="true">!</i>'),
          'rolePick',
          'aria-pressed="' + (n === k) + '" aria-label="' + name(n) + ' · ' + jobs[n] + ' · ' + state(n) + '"'
        )
      )
      .join('')
    let perk = '',
      pay = ''
    if (action) {
      const a = action,
        price = costText(a) || 'Free'
      perk = [
        a.boon ? a.boon + ' · ' + giftBrief[G.clan(session.game, session.player)] : '',
        a.ration ? 'Farm saves 1 Log' : '',
        a.barter ? 'Emergency trade at 3 for 1' : '',
        a.extra ? 'Second hire' : '',
        a.relief ? 'Includes 2 extra Food for a replacement' : '',
        a.slip ? 'Second launch beside your ship. Includes 1 extra Log.' : '',
      ]
        .filter(Boolean)
        .join(' · ')
      if (G.afford(session.game, a)) {
        pay =
          btn(
            'hire:' + k,
            '<strong>Train ' + name(k) + '</strong><span>' + price + '</span>',
            'wide main payCrew'
          ) +
          '<div class="crewHint">Uses 1 bed' +
          (war && h.draft && !a.relief ? ' and 1 recruit' : '') +
          '. Ready in round ' +
          (session.game.round + 1) +
          '.</div>'
      } else {
        const need = a.cost.findIndex((n, i) => n > h.stock[i])
        pay =
          '<div class="crewHint">Costs ' +
          price +
          '<br><b>Still need ' +
          short(a) +
          '</b></div>' +
          btn('findStock:' + need, 'Find ' + names[need] + ic('next', 18), 'wide main')
      }
    } else if (locked(k)) {
      const q = quote(tech(k))
      pay =
        '<div class="crewHint">' +
        (sea(k) && t.port < 0 ? 'Needs a port too. ' : '') +
        q.line.replace('insight', 'Insight') +
        '</div>' +
        btn('node:' + tech(k), 'See how to learn ' + G.tech[tech(k)][0] + ic('next', 17), 'wide main')
    } else {
      const crew = t.port >= 0 ? G.unit(session.game, t.port) : null
      const reason =
        war && G.siege(session.game, t)
          ? 'End the siege to train here.'
          : G.regular(session.game, session.player) >= G.cap(session.game, session.player)
            ? 'All beds are full. Grow a town or add a port.'
            : t.used && (!t.second || !G.vacancies(h))
              ? 'This settlement is used this round. Check Towns for another place to train.'
              : war && !h.draft && !G.vacancies(h) && G.regular(session.game, session.player)
                ? 'Wait for the next recruit.'
                : sea(k)
                  ? t.port < 0
                    ? 'Build a port on a nearby shoal first.'
                    : crew?.p === session.player
                      ? 'Move the ' + G.title(session.game, crew) + ' out of this port first.'
                      : G.blockaded(session.game, t)
                        ? 'Break the blockade to launch a ship.'
                        : 'This berth needs clear water.'
                  : 'Free a land tile in or next to this town.'
      pay =
        '<div class="crewHint">' +
        reason +
        '</div>' +
        (sea(k)
          ? crew?.p === session.player
            ? btn('crewGo:' + t.port, 'Show ' + G.title(session.game, crew), 'wide')
            : btn('fleet', 'Check ports', 'wide')
          : btn('town:' + t.at, 'Show town', 'wide'))
    }
    const note =
      k === 8
        ? 'Heals neighbours by up to 2 HP after combat. Tap Heal to see who is in reach. Cannot take a town.'
        : info[k]
    const free = Math.max(0, G.cap(session.game, session.player) - G.regular(session.game, session.player))
    const header = `<div class="crewMeta">${free} free bed${free === 1 ? '' : 's'}${war ? ' · ' + muster() : ''}</div>`
    const detail = `<div class="crewExplain" aria-live="polite"><b>${name(k)} · ${jobs[k]}</b>${note}${perk ? '<small>' + perk + '</small>' : ''}</div>`
    show(
      'train',
      'Train at ' + t.name,
      header +
        '<div class="jobShelf">' +
        shelf +
        '</div>' +
        detail +
        pay +
        '<div class="moreCrew">' +
        btn('manage', 'Town details') +
        (t.port >= 0 ? btn('fleet', 'Fleet & ports') : '') +
        '</div>'
    )
    if (pref != null) panel.querySelector('.rolePick[aria-pressed=true]')?.focus({ preventScroll: true })
  }
  function learned(j) {
    const k = G.unlock.indexOf(j)
    if (!actor() || k < 0) return ''
    const towns = G.mine(session.game, session.player),
      t =
        towns.find((t) => G.city(session.game, t).some((a) => a.v === k && G.afford(session.game, a))) ||
        towns.find((t) => G.city(session.game, t).some((a) => a.v === k)) ||
        towns[0]
    return t
      ? btn(
          'schoolAt:' + t.at + ':' + k,
          'View ' + G.roles[k][0] + ' at ' + t.name + ic('next', 17),
          'wide main'
        )
      : ''
  }
  function steps(chain) {
    const head = chain[0],
      cost = G.price(session.game, session.player, head)
    return (
      btn(
        'node:' + head,
        'First, ' + G.tech[head][0] + ' · ' + cost + ' Insight ' + ic('next', 16),
        'wide main firstStep'
      ) +
      '<div class="stepStrip">' +
      chain
        .slice(1)
        .map((n) =>
          btn(
            'node:' + n,
            G.tech[n][0] + ' ' + G.price(session.game, session.player, n),
            '',
            'aria-label="' + G.tech[n][0] + ', ' + G.price(session.game, session.player, n) + ' Insight"'
          )
        )
        .join('<span>›</span>') +
      '</div>'
    )
  }
  function supplies() {
    return (
      '<section class="stockFind"><h3>What do you need?</h3><div>' +
      names.map((n, i) => btn('findStock:' + i, ic(gkeys[i], 20) + 'Find ' + n)).join('') +
      '</div></section>'
    )
  }
  function hint(j) {
    const locations = ['meadow or orchard', 'grove', 'foothill or peak'],
      sites = ['farm or fruit stand', 'timber yard', 'quarry or mine'],
      n = [2, 3, 1][j]
    if (j === 3) return 'A barrow gives 3 Insight and 2 Ore once. Your council sends Insight each turn.'
    return (
      'Find a ' +
      locations[j] +
      '. ' +
      (G.has(session.game, session.player, n)
        ? 'You know ' + G.tech[n][0] + '. Build a '
        : 'Learn ' + G.tech[n][0] + ' to build a ') +
      sites[j] +
      ' near town for steady income.'
    )
  }
  const relevant = (k, j) => S.good[k] === j || (k === 8 && j >= 2)
  function search(j, limit) {
    // Only consider places already visible. Simulate the step on a copy to check
    // the real jobs, including turns used, wading, harvest cooldowns and growth.
    const visible = G.sight(session.game, session.player),
      routes = [],
      found = []
    for (const u of army()) {
      if (u.done || u.patrol != null) continue
      const jobs = G.field(session.game, u)
      if (relevant(session.world.map[u.at], j)) routes.push({ u, jobs, i: u.at, d: 0 })
      for (const a of jobs)
        if (
          a.k === 'go' &&
          !a.stop &&
          relevant(session.world.map[a.j], j) &&
          visible.has(a.j) &&
          a.path.every((i) => visible.has(i))
        )
          routes.push({ u, a, i: a.j, d: a.path.length })
    }
    routes.sort((a, b) => a.d - b.d || Number(b.u.r === 4) - Number(a.u.r === 4) || a.i - b.i)
    for (const r of routes) {
      const c = r.a ? structuredClone(session.game) : session.game
      if (r.a && !G.execute(c, r.a)) continue
      const list = r.jobs || G.field(c, G.unit(c, r.i)),
        g = list.find((a) => a.k === 'gather' || a.k === 'salvage'),
        b = list.find((a) => a.k === 'build' || a.k === 'upgrade')
      if (!g && !b) continue
      const first = g
        ? g.k === 'salvage'
          ? 'Salvage · +3 Insight and +2 Ore'
          : 'Take ' + g.amount + ' ' + names[j] + ' once' + (g.insight ? ' and 1 Insight' : '')
        : ''
      const build = b
        ? G.industries[b.tile][b.v - 1] +
          ' · ' +
          siteGain(b, c) +
          ' · ' +
          (costText(b) ? 'costs ' + costText(b) : 'free') +
          (G.afford(c, b) ? '' : ' · need ' + short(b))
        : ''
      found.push({ ...r, first, build })
      if (found.length >= limit) break
    }
    return found
  }
  function locate(j, limit = 6) {
    if (!actor() || !names[j]) return
    const results = search(j, limit + 1)
    const rows = results
      .slice(0, limit)
      .map(({ u, i, d, first, build }) => {
        const place = S.biomes[session.world.map[i]],
          path = d ? d + ' step' + (d > 1 ? 's' : '') : 'Here'
        return btn(
          'findPlace:' + u.at + ':' + i + ':' + j,
          pic(teamPic(u)) +
            '<strong>' +
            title(session.game, u) +
            ' · ' +
            place +
            '<small>' +
            path +
            ' · ' +
            (d ? 'Preview move' : 'Show actions') +
            '</small><span>' +
            [first, build].filter(Boolean).join('<br>or ') +
            '</span></strong>' +
            ic('next', 17),
          'findPlace'
        )
      })
      .join('')
    const next = [2, 3, 1, 30][j]
    show(
      'findStock',
      'Find ' + names[j],
      (rows
        ? '<p class="finderHint">Choose a crew to look first. You decide whether to move or work.</p>'
        : '<p class="finderHint"><b>No jobs in sight this turn.</b> Try another crew next round or explore farther.</p>') +
        rows +
        (results.length > limit ? btn('findStock:' + j + ':' + (limit + 6), 'Show more crews', 'wide') : '') +
        '<p>' +
        hint(j) +
        '</p>' +
        (!G.has(session.game, session.player, next) && (session.game.style === 'dominion' || next < 16)
          ? btn('node:' + next, 'Explore ' + G.tech[next][0], 'wide')
          : '') +
        btn('purse', 'Back to deliveries', 'wide')
    )
  }

  function title(c, u) {
    const role = G.title(c, u)
    return c.units.some((v) => v.p === session.player && v.id !== u.id && G.title(c, v) === role)
      ? role + ' · ' + Fieldbook.name(c, u)
      : role
  }
  function line(c, request) {
    const a = G.legal(c, request) || request
    const u = G.unit(c, a.i),
      t = G.town(c, a.i),
      crew = u?.p === session.player ? title(c, u) : '',
      here = t?.p === session.player ? t.name : ''
    let who = crew || here,
      what = '',
      img = crew ? teamPic(u) : null
    const land = S.biomes[session.world.map[a.j]] || 'tile'
    switch (a.k) {
      case 'go':
        what =
          (a.land ? 'Land on ' : a.board ? 'Board at ' : 'Move to ') +
          land +
          (a.path ? ' · ' + a.path.length + ' step' + (a.path.length > 1 ? 's' : '') : '')
        break
      case 'promote':
        what = a.v === 1 ? 'Promote · hit harder' : 'Promote · take less damage'
        break
      case 'perk':
        what = a.v === 1 ? 'Build Citadel' : 'Build Academy'
        break
      case 'project':
        what = 'Build ' + G.projects[a.v][0]
        break
      case 'charter':
        what = G.harborNames[a.v]
        break
      case 'study':
        who = 'Research'
        what = G.tech[a.v][0]
        img = null
        break
      case 'train':
        who = here
        what = 'Train ' + G.roles[a.v][0]
        img = roleArt(session.player, a.v)
        break
      case 'gather':
        what = a.amount == null ? 'Gather resources' : 'Take ' + a.amount + ' ' + names[a.stock]
        break
      case 'salvage':
        what = 'Salvage · 3 Insight and 2 Ore'
        break
      case 'hit': {
        const visible = G.sight(c, session.player).has(a.j)
        if (!visible) what = 'Attack target'
        else if (a.wall)
          what =
            'Attack ' +
            (G.town(c, a.j)?.name || 'town') +
            ' wall · ' +
            a.hp0 +
            ' → ' +
            (a.hp0 - a.hit) +
            ' expected'
        else
          what =
            'Attack ' +
            (G.unit(c, a.j) ? G.title(c, G.unit(c, a.j)) : 'target') +
            ' · ' +
            a.hit +
            ' damage if they stay'
        break
      }
      case 'build':
      case 'upgrade':
        what = 'Build ' + G.industries[session.world.map[a.i]][a.v - 1]
        break
      case 'evolve':
        what = 'Become ' + G.ascents[a.v][0]
        break
      default:
        what =
          {
            port: 'Build port',
            settle: 'Settle here',
            signal: 'Scout',
            watch: 'Post a watch',
            repair: 'Repair wall',
            fly: 'Fly',
            light: 'Light beacon',
          }[a.k] || 'Work'
    }
    const cost = a.cost ? costText(a) : ''
    return (
      '<li>' +
      (img ? pic(img) : ic(a.k === 'study' ? 'idea' : 'check', 25)) +
      '<div><b>' +
      who +
      '</b> · ' +
      what +
      (cost ? '<small>Spend ' + cost + '</small>' : '') +
      '</div></li>'
    )
  }
  function review(n, rules) {
    const crew = ready(),
      count = crew.length
    let list = ''
    for (const h of session.history) {
      const c = JSON.parse(h.s),
        orders = h.orders || [h.order]
      for (let i = 0; i < orders.length; i++) {
        list += line(c, orders[i])
        if (i + 1 < orders.length) G.execute(c, orders[i])
      }
    }
    const report = list
      ? '<ol class="orderList" tabindex="0" aria-label="Your orders in sequence">' + list + '</ol>'
      : '<p class="finderHint">Skip this round and your crews stay put.</p>'
    const remaining = count
      ? '<div class="crewLeft"><b>' +
        count +
        (count === 1 ? ' crew can' : ' crews can') +
        ' still act</b><div>' +
        crew
          .map((u) =>
            btn(
              'crewGo:' + u.at,
              pic(teamPic(u)) + '<span>' + title(session.game, u) + '</span>',
              '',
              'aria-label="Return to ' + title(session.game, u) + ' with ' + u.hp + ' HP"'
            )
          )
          .join('') +
        '</div></div>'
      : ''
    const time =
      '<div class="lockInfo">' +
      (session.room.total > 1 ? session.room.sealed + ' of ' + session.room.total + ' people locked. ' : '') +
      Table.summary() +
      ' <b data-trial-time role="status"></b></div>' +
      Table.extend()
    const button = btn(
        'seal',
        n ? 'Lock ' + n + ' order' + (n === 1 ? '' : 's') : 'Skip this round',
        'wide' + (n ? ' main' : '')
      ),
      back = btn('close', 'Keep planning', 'wide' + (n ? '' : ' main'))
    show(
      'sendPlan',
      'Round ' + session.game.round + ' · Review',
      report +
        (v.aim ? '<p>The highlighted strike is only a preview.</p>' : '') +
        remaining +
        '<div class="commitRow">' +
        time +
        (n ? button + back : back + button) +
        '</div><details><summary>What if our orders clash?</summary>' +
        rules +
        '</details>'
    )
    Table.draw()
  }
  function run(code) {
    const [kind, ...parts] = code.split(':'),
      [i, j, k] = parts.map(Number)
    if (kind === 'pin') return mark(i)
    if (!actor()) return
    if (kind === 'doJob') return detail(i, true)
    if (kind === 'schoolAt') {
      if (G.town(session.game, i)?.p !== session.player) return
      close()
      select(i, 'town', null, true)
      return train(j)
    }
    if (kind === 'pickJob' && panel.open && panel.dataset.kind === 'train' && v.mode === 'town')
      return train(i)
    if (kind === 'findStock') return locate(i, j)
    if (kind === 'findPlace') {
      const u = G.unit(session.game, i)
      if (!u || u.p !== session.player || u.done || !G.sight(session.game, session.player).has(j))
        return locate(k)
      close()
      select(i, 'unit', null, true)
      if (j !== i) preview(j)
      else toast(G.title(session.game, u) + ' is here. Choose one job below.')
    }
  }
  function plan(items) {
    const [take, build, guard] = items,
      paired = take && build && take.i === build.i
    const role = (a) => G.title(session.game, G.unit(session.game, a.i))
    const purpose = (a) =>
      a.k === 'port'
        ? 'Build a port'
        : a.k === 'train'
          ? 'Train a Guard'
          : a.k === 'gather'
            ? 'Take ' + a.amount + ' ' + names[a.stock]
            : 'Build ' + label(a, true)
    const picture = (a) =>
      a.k === 'train'
        ? roleArt(session.player, 1)
        : a.k === 'port'
          ? roleArt(session.player, 3)
          : a.k === 'gather'
            ? teamPic(G.unit(session.game, a.i))
            : craft(a.tile, 1)
    function option(a) {
      if (!a) return ''
      const k = session.suggested.push(a) - 1,
        who = a.k === 'train' ? G.town(session.game, a.i).name : role(a),
        pays = costText(a)
      const extra =
        a.k === 'train'
          ? 'Ready next round'
          : a.k === 'port'
            ? 'Builder becomes a Cutter'
            : a.k === 'gather'
              ? 'Once, this round'
              : siteGain(a) + ' from next round'
      return btn(
        'pickOrder:' + k,
        pic(picture(a)) +
          '<strong>' +
          purpose(a) +
          '<small>' +
          (a.k === 'train' || !paired ? who + ' · ' : '') +
          extra +
          '</small><span>' +
          (G.afford(session.game, a) ? (pays ? 'Costs ' + pays : 'Free') : 'Need ' + short(a)) +
          '</span></strong>' +
          ic('next', 17),
        'findPlace'
      )
    }
    const place = paired ? S.biomes[session.world.map[take.i]] : ''
    const choice = paired ? role(take) + ' on the ' + place.toLowerCase() + ' · choose one' : 'Jobs in reach'
    const tip = paired ? 'One crew, one job this round.' : 'A short move can leave one job or attack.'
    const first =
      (take || build ? '<h3>' + choice + '</h3>' + option(take) + option(build) : '') +
      (guard
        ? '<h3>' + (paired ? 'Your town can also train' : 'Recruit at home') + '</h3>' + option(guard)
        : '')
    const discovery = goal(),
      want = discovery != null && !G.has(session.game, session.player, discovery)
    const quick =
      btn('purse', ic('wood', 19) + 'Find supplies') +
      btn(
        want ? 'node:' + discovery : 'findTech',
        ic('idea', 18) + (want ? G.tech[discovery][0] : 'Research')
      )
    show(
      'openings',
      'Plan this turn',
      Compass.plans() +
        '<div class="chooseTurn">' +
        (first || '<p>Explore the fog or check your ready crews.</p>') +
        '<div class="planNav">' +
        quick +
        '</div></div>' +
        Guide.routeButton() +
        (canGroup() ? btn('orders', 'Group orders', 'wide') : '') +
        localPlan() +
        btn('legend', 'Movement & map key', 'wide') +
        btn('fleet', 'Fleet & ports', 'wide')
    )
  }
  function detail(j, accept = false) {
    const a = session.suggested[j]
    if (!actor() || !a) return
    if (a.k === 'train') return run('schoolAt:' + a.i + ':' + a.v)
    if (!G.afford(session.game, a))
      return locate(a.cost.findIndex((n, i) => n > session.game.sides[session.player].stock[i]))
    if (!G.legal(session.game, a)) return openings()
    if (accept) {
      if (
        panel.open &&
        panel.dataset.kind === 'confirmJob' &&
        panel.querySelector('[data-op="doJob:' + j + '"]')
      )
        return commit(a, true)
      return
    }
    const u = G.unit(session.game, a.i),
      c = structuredClone(session.game)
    if (!G.execute(c, a)) return openings()
    const price = costText(a),
      job =
        a.k === 'gather'
          ? 'Take ' + a.amount + ' ' + names[a.stock]
          : a.k === 'port'
            ? 'Build port'
            : 'Build ' + label(a, true)
    const change = changeLine(session.game, c, session.player, a)
      .map(
        (item) => '<li>' + item.replace('/turn', ' each round').replace('Army space', 'Bed limit') + '</li>'
      )
      .join('')
    const trade =
      a.k === 'gather'
        ? 'You get these supplies once. This crew can’t build here this round.'
        : a.k === 'port'
          ? 'Your ' + G.title(session.game, u) + ' becomes a Cutter. Sail next round to free the port.'
          : 'Deliveries start next round. You can leave this site.'
    show(
      'confirmJob',
      job,
      '<div class="jobLead">' +
        pic(teamPic(u)) +
        '<strong>' +
        G.title(session.game, u) +
        ' · ' +
        S.biomes[session.world.map[a.i]] +
        '<small>Uses this crew’s action</small></strong></div><ul class="jobChanges">' +
        change +
        '</ul><p>' +
        trade +
        '</p>' +
        btn('doJob:' + j, job + (price ? ' · ' + price : ''), 'wide main') +
        btn('openings', 'Back to choices', 'wide')
    )
  }

  return { plan, detail, goal, school, steps, learned, supplies, review, run, enabled, actor }
})()

export { Sail }
