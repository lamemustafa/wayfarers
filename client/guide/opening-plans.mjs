import { Kin } from '../people/customs.mjs'
import { G, S, ic } from '../runtime/core.mjs'
import { Sail } from '../online/planning.mjs'
import { session } from '../runtime/session.mjs'
import { btn, folk, house, names, pic, teamPic } from '../ui/components.mjs'
import { army } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { portPrice, portRules, shoreStatus } from '../navy/ports.mjs'
import { portYield } from '../navy/yield.mjs'
import { craft, label } from '../orders/labels.mjs'
import { benefit } from '../setup/opening.mjs'
import { changeLine, funds, guidance, missingTip } from '../economy/budget.mjs'
import { lessonButton } from './unlocks.mjs'
import { short } from '../economy/shortage.mjs'
import { commit } from '../orders/commit.mjs'
import { roleArt } from '../setup/preset.mjs'
import { canAct } from '../runtime/mode.mjs'
import { cities } from '../settlements/list.mjs'
import { economy } from '../economy/deliveries.mjs'

// The local plan can select an actor or preview a step. It never buys a
// discovery, moves a crew, or builds a site without the regular controls.
const kitNames = ['folded sails', 'climbing skis', 'pear panniers', 'letter cases']
function lineage(t, m, lvl, preview) {
  const c = G.clan(session.game, session.player),
    h = Kin.homes[c],
    j = Kin.study(session.game, c),
    studied = G.has(session.game, session.player, j)
  const outfit = Kin.clothes(c, 0, false, lvl, studied)
  return (
    '<div class="homeVerse">' +
    pic(outfit) +
    '<div><b>' +
    (preview ? 'Preview · ' : '') +
    h.place +
    '</b><p>' +
    h.verses[lvl] +
    '</p></div></div>' +
    (canAct()
      ? btn(
          'homeland',
          h.job +
            ' · ' +
            (studied
              ? 'See orders'
              : G.tech[j][0] + ' for ' + G.price(session.game, session.player, j) + ' Insight') +
            ' ›',
          'wide'
        )
      : '')
  )
}
function localPlan() {
  const cl = G.clan(session.game, session.player),
    h = Kin.homes[cl],
    j = Kin.study(session.game, cl),
    home = G.mine(session.game, session.player).find((t) => t.home === session.player)
  if (!home) return ''
  const ready = G.cityGift(session.game, home)
  const grown = home.lvl >= 2 && session.game.style === 'dominion'
  const status = grown
    ? ready
      ? h.active
      : Kin.path(session.game, home).need + '.'
    : session.game.style === 'dominion'
      ? h.choice
      : benefit(cl, session.game.style)
  return btn(
    'homeland',
    pic(teamPic(army().find((u) => !u.boat && u.r === 0) || { r: 0, p: session.player })) +
      '<span><strong>' +
      home.name +
      ' · ' +
      (ready ? ready[0] : h.place) +
      '</strong><small>' +
      status +
      '</small></span>' +
      ic('next', 18),
    'localPlan'
  )
}
function localOrder(t, c) {
  const visible = G.sight(session.game, session.player)
  const want = (a) =>
    a.town === t.at &&
    (c === 0
      ? a.k === 'port'
      : ['build', 'upgrade'].includes(a.k) && [[], [2, 7], [0, 3], [1]][c].includes(a.tile))
  const live = army().flatMap((u) => G.field(session.game, u))
  const card = (s0, a, step) => {
    const who = G.title(session.game, G.unit(session.game, step ? step.i : a.i)),
      k = a.k === 'port' ? 'Port' : G.industries[a.tile][a.k === 'upgrade' ? 1 : 0],
      now = G.afford(s0, a)
    const title =
      who +
      ' · ' +
      (step ? 'Preview ' + step.path.length + ' step' + (step.path.length === 1 ? '' : 's') : 'Select crew')
    return btn(
      step ? 'portStep:' + step.i + ':' + step.j : 'select:' + a.i,
      ic(step ? 'foot' : 'hammer', 23) +
        '<span>' +
        title +
        '<small>' +
        S.biomes[session.world.map[a.i]] +
        ' · ' +
        k +
        ' · ' +
        funds(a) +
        (now ? '' : ' · need ' + short(a)) +
        '</small></span>' +
        ic('next', 18),
      'localOrder'
    )
  }
  const direct = live.find((a) => want(a) && a.k !== 'upgrade')
  if (direct) return card(session.game, direct)
  // Only a fully visible route to a fully visible tile can earn a preview.
  for (const a of live) {
    if (
      a.k !== 'go' ||
      a.stop ||
      a.board ||
      !a.path.every((i) => visible.has(i)) ||
      ![[5], [2, 7], [0, 3], [1]][c].includes(session.world.map[a.j])
    )
      continue
    const future = JSON.parse(JSON.stringify(session.game))
    if (!G.execute(future, a)) continue
    const u = G.unit(future, a.j)
    if (!u || u.p !== session.player) continue
    const task = G.field(future, u).find((x) => want(x) && x.k !== 'upgrade')
    if (task) return card(future, task, a)
  }
  const upgrade = live.find(want)
  return upgrade ? card(session.game, upgrade) : ''
}
function homeland() {
  const t =
    G.mine(session.game, session.player).find((t) => t.home === session.player) ||
    G.mine(session.game, session.player)[0]
  if (!t) return cities()
  const { h, c, j, age, line, trained, work, gift, built, job, need } = Kin.path(session.game, t)
  const here = t.home === session.player,
    war = session.game.style === 'dominion',
    benefitReady = war && !!job,
    study = G.tech[j][0],
    outfit = Kin.clothes(c, 0, false, t.lvl, trained)
  const path = trained ? 'Learned' : G.price(session.game, session.player, j) + ' Insight'
  const order = !benefitReady && built == null ? localOrder(t, c) : ''
  const guide = war
    ? h.lesson
    : [
        G.tech[4][3],
        'Guards can move two tiles.',
        'Stewards move two tiles and founding settlements costs less.',
        G.tech[7][3],
      ][c]
  const action = order || btn('town:' + t.at, ic('town', 21) + 'Go to ' + t.name + ' ›', 'wide main')
  const site = war
    ? '<h3>' +
      gift +
      ' · ' +
      (benefitReady ? 'Active' : t.lvl < 2 ? t.grow + '/7 growth' : 'Delivery needed') +
      '</h3><p>' +
      (benefitReady
        ? ''
        : t.lvl < 2
          ? 'Reach 7 growth and keep a working ' + work.toLowerCase() + '. '
          : need + '. ') +
      h.active +
      '</p>'
    : ''
  const prompt =
    war && !benefitReady && built == null && !order
      ? '<small class="sub">Move a ready crew to a ' +
        h.ground +
        ' near ' +
        t.name +
        ' to build. A long move may cost its action.</small>'
      : ''
  show(
    'homeland',
    folk(session.player)[0] + ' · ' + t.name,
    `<div class="kinPage"><div class="homeVerse">${pic(here ? house(t) : outfit)}<div><b>${h.place}</b><p>${here ? line : h.story}</p></div></div>
 ${site}${prompt}${action}
 <button data-op="node:${j}" class="localPlan craftPlan">${pic(Kin.clothes(c, 4, false, t.lvl, true))}<span><strong>${study} · ${path}</strong><small>${guide}</small></span>${ic('next', 19)}</button>
 ${trained ? lessonButton(Kin.offer(session.game, session.parked)) : ''}
 <div class="kinCast">${pic(outfit)}<p><b>${h.job}</b><br>${trained ? 'Riders and Stewards now carry ' : 'Research ' + study + ' to outfit Riders and Stewards with '}${kitNames[c]}. The Rider’s mount is a ${h.animal}.</p></div>
 <details><summary>${folk(session.player)[0]} origins</summary><p>${h.story}</p></details>
 </div>`
  )
}

function openings() {
  if (!canAct()) return
  session.suggested = []
  const towns = G.mine(session.game, session.player),
    choices = army().flatMap((u) => G.field(session.game, u)),
    crop = choices.find((a) => a.k === 'port') || choices.find((a) => a.k === 'build'),
    take = choices.find((a) => a.k === 'gather' && a.i === crop?.i) || choices.find((a) => a.k === 'gather'),
    guard = towns.flatMap((t) => G.city(session.game, t)).find((a) => a.v === 1)
  if (Sail.actor()) return Sail.plan([take, crop, guard])
  const row = (a, title, trade, image) => {
    if (!a) return ''
    const k = session.suggested.push(a) - 1,
      who =
        a.k === 'train' ? G.town(session.game, a.i).name : G.title(session.game, G.unit(session.game, a.i)),
      funded = G.afford(session.game, a)
    let delta = ''
    if (funded) {
      const copy = JSON.parse(JSON.stringify(session.game))
      if (!G.execute(copy, a)) return ''
      const items = changeLine(session.game, copy, session.player, a)
      delta = items
        .filter((t) => !t.startsWith('Logs ') || a.k !== 'port')
        .map((t) => t.replace('Food/turn 0 → 1', '+1 food/turn').replace('Logs/turn 0 → 1', '+1 log/turn'))
        .join(' · ')
    }
    return (
      '<div class="fork"><div>' +
      pic(image) +
      '<strong>' +
      title +
      '<small>' +
      who +
      ' · ' +
      funds(a) +
      '</small></strong></div><p>' +
      (funded ? delta : missingTip(a)) +
      '</p><p>' +
      trade +
      '</p>' +
      btn(
        'pickOrder:' + k,
        funded
          ? a.k === 'train'
            ? 'Train Guard'
            : a.k === 'port'
              ? 'Build port'
              : a.k === 'gather'
                ? 'Take +' + a.amount + ' ' + names[a.stock].toLowerCase()
                : 'Build ' + label(a)
          : 'Find supplies',
        funded ? 'key' : 'short'
      ) +
      '</div>'
    )
  }
  const compare = take && take.i === crop?.i
  const text =
    row(
      take,
      'Gather now',
      compare
        ? 'The same crew can’t build here until next round.'
        : 'This uses the crew’s action. It can march next round.',
      teamPic((take && G.unit(session.game, take.i)) || army()[0] || { r: 0, p: session.player })
    ) +
    (crop
      ? row(
          crop,
          crop.k === 'port' ? 'Reach open water' : 'Invest in ' + label(crop),
          crop.k === 'port'
            ? 'The builder becomes a Cutter. Sail next turn to free the berth.'
            : 'Income starts next round. You give up the wild harvest on this tile.',
          crop.k === 'port' ? roleArt(session.player, 3) : craft(crop.tile, 1)
        )
      : '') +
    row(
      guard,
      'Defend the coast',
      '8 HP from round ' +
        (session.game.round + 1) +
        '. Uses this town’s training slot' +
        (session.game.style === 'dominion'
          ? guard?.relief
            ? ' and includes 2 Food for a replacement.'
            : ' and one recruit.'
          : '.'),
      roleArt(session.player, 1)
    )
  const tech = G.choices(session.game).filter((a) => a.v < 4 && G.afford(session.game, a))
  show(
    'openings',
    'Plan this turn',
    '<p class="objective">' +
      guidance() +
      '</p><p>Move each crew once. A short step can leave one action to work or attack. End turn passes play to ' +
      (session.game.mode === 'solo' ? 'the bots' : 'the next player') +
      '.</p>' +
      btn(
        'routeToggle',
        ic('foot', 18) + (session.previewMoves ? 'Use one-tap moves' : 'Preview moves before committing'),
        'wide'
      ) +
      localPlan() +
      text +
      (tech.length
        ? '<h3>One discovery this turn</h3>' +
          tech.map((a) => btn('node:' + a.v, G.tech[a.v][0] + ' · ' + funds(a), 'key')).join(' ')
        : '') +
      (!text ? '<p>Move to a resource or select a ready unit for more options.</p>' : '') +
      btn('legend', 'Move previews & map key', 'wide') +
      btn('fleet', 'Fleet & ports', 'wide')
  )
}
function pickOrder(j) {
  if (Sail.actor()) return Sail.detail(j)
  const a = session.suggested[j]
  if (!a || !canAct()) return
  if (!G.afford(session.game, a)) return economy()
  if (!G.legal(session.game, a)) return openings()
  return commit(a, true)
}
function firstPort() {
  const known = G.has(session.game, session.player, 0),
    h = session.game.sides[session.player],
    vis = G.sight(session.game, session.player)
  const next = (text, op, caption) =>
    '<p>' + text + '</p>' + btn(op, ic('anchor', 18) + caption, 'wide main portNext')
  if (!known) return next(portRules(), 'node:0', 'Research Sails')
  const price = (builder) =>
    'Choose Build port for ' +
    portPrice(builder) +
    '. Your crew becomes a Cutter and has acted. +1 growth up to the limit and ' +
    portYield() +
    '.'
  const sites = army()
    .map((u) => ({ u, a: G.field(session.game, u).find((a) => a.k === 'port') }))
    .filter((x) => x.a)
  if (sites.length) {
    const { u, a } = sites.find((x) => G.afford(session.game, x.a)) || sites[0],
      name = G.title(session.game, u)
    return G.afford(session.game, a)
      ? next(
          'Your ' + name + ' is on a shoal by ' + G.town(session.game, a.town).name + '. ' + price(u),
          'select:' + u.at,
          'Select ' + name + ' to build'
        )
      : next('Your ' + name + ' is in position. ' + missingTip(a) + ' ' + price(u), 'purse', 'Find logs')
  }
  const open = (i) => !shoreStatus(i, vis)
  const nearby = [...vis].filter(open)
  const crew = army().find((u) => open(u.at))
  if (crew)
    return next(
      G.title(session.game, crew) + ' is on the shoal. Wait until next turn to build. ' + price(crew),
      'select:' + crew.at,
      'Find the builder'
    )
  for (const u of army()) {
    const step = G.field(session.game, u).find((a) => a.k === 'go' && a.path.length === 1 && open(a.j))
    if (step)
      return next(
        'Step onto the shoal by ' +
          G.loc(session.game, session.player, step.j).name +
          ' to keep your action. ' +
          price(u),
        'portStep:' + u.at + ':' + step.j,
        'Preview ' + G.title(session.game, u) + ' route'
      )
  }
  const empty = nearby.find((i) => !G.unit(session.game, i))
  if (empty != null)
    return next(
      'Move a ready crew onto the shoal by ' +
        G.loc(session.game, session.player, empty).name +
        '. ' +
        price(null),
      'dock:' + empty,
      'Show the shoal'
    )
  if (nearby.length)
    return next(
      'A rival occupies this shoal. Clear it or look along another shore.',
      'focus:' + nearby[0],
      'Inspect the shoal'
    )
  return (
    '<p>No open shoal in view. Explore the coast or settle within two tiles of a shoal. ' +
    price(null) +
    '</p>'
  )
}
function secondCoast() {
  const sites = G.outlets(session.game, session.player)
  if (!sites.length) return ''
  const i = sites.sort(
    (a, b) =>
      Math.min(...army().map((x) => session.world.dist(x.at, a))) -
      Math.min(...army().map((x) => session.world.dist(x.at, b)))
  )[0]
  const town = G.loc(session.game, session.player, i)
  return btn(
    'portHelp:' + i,
    ic('anchor', 25) +
      '<strong>Open a port at ' +
      town.name +
      '<small class="sub">Rivals near every port · inspect this shoal</small></strong>' +
      ic('next', 17),
    'row sailRow'
  )
}

export { firstPort, homeland, kitNames, lineage, localPlan, openings, pickOrder, secondCoast }
