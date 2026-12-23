import { $, G, S, ic, planning, put } from '../runtime/core.mjs'
import { PlanDesk } from './review.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, folk, house, pic, teamPic } from '../ui/components.mjs'
import { active, army, seat } from '../runtime/selectors.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { growthLine, townPowers } from '../settlements/benefits.mjs'
import { bell } from './bell.mjs'
import { crewLead, crewName } from '../units/summary.mjs'
import { groundNote } from '../map/terrain.mjs'
import { select } from '../runtime/selection.mjs'
import { evolutionText } from '../units/descriptions.mjs'

import { looking, viewUnit, inView } from './access.mjs'

/** @type {typeof import("../units/details.mjs").unitInfo} */
let unitInfo
export function bindOnlineWaiting(ports) {
  ;({ unitInfo } = ports)
}

function waitTitle() {
  if (session.room?.lost) return 'Reconnecting'
  if (planning) return session.game.sides[session.player].dead ? 'Watching' : 'Plan locked'
  return session.game.turn >= session.game.humans
    ? 'Bots playing'
    : 'Player ' + (session.game.turn + 1) + '’s turn'
}
function waitStatus() {
  if (!looking()) return
  if (planning) return PlanDesk.status()
  put(
    'end',
    session.room.lost
      ? '<span>Offline</span><small>Retrying…</small>'
      : session.game.turn >= session.game.humans
        ? '<span>Bots</span><small>playing</small>'
        : '<span>Player ' + (session.game.turn + 1) + '</span><small>is playing</small>'
  )
  $('end').title = session.room.lost
    ? 'Trying to reach the game server'
    : 'Inspect your map while you wait. Orders are available on your turn.'
}

function lookAt(i, mode, focus = false) {
  if (!looking() || !session.world.C[i]) return
  const now = inView(i),
    u = now && G.unit(session.game, i),
    t = now && G.town(session.game, i)
  if ((mode === 'unit' && !viewUnit(u)) || (mode === 'town' && t?.p !== session.player)) mode = null
  mode = mode || (viewUnit(u) ? 'unit' : t?.p === session.player ? 'town' : 'land')
  const again = i === v.sel && mode === v.mode
  close()
  if (again && !focus) return lookInfo()
  select(i, mode, null, focus)
}
function waitingCard() {
  const i = v.sel,
    now = inView(i),
    seen = session.game.sides[session.player].seen[i],
    u = now && G.unit(session.game, i),
    t = now && G.town(session.game, i)
  let image = '',
    title = 'Unexplored',
    desc = 'Move closer on your turn'
  const own = v.mode === 'unit' && viewUnit(u)
  if (own) {
    image = teamPic(u)
    title = G.title(session.game, u)
    desc =
      u.hp + '/' + G.hp(u) + ' HP · Move ' + G.speed(session.game, u) + ' · Range ' + G.reach(session.game, u)
  } else if (v.mode === 'town' && t?.p === session.player) {
    title = t.name
    desc = 'Wall ' + t.wall + '/' + G.maxwall(t) + ' · ' + growthLine(t)
    image = house(t)
  } else if (now && u && u.p !== session.player) {
    title = G.title(session.game, u)
    image = teamPic(u)
    desc = folk(u.p)[0] + ' · ' + u.hp + '/' + G.hp(u) + ' HP · Range ' + G.reach(session.game, u)
  } else if (now || seen) {
    title = now && t ? t.name : S.biomes[session.world.map[i]]
    desc = now ? 'See terrain and resources' : 'Explored · now under fog'
  }
  const keys =
    btn('lookInfo', own ? 'Unit info' : v.mode === 'town' ? 'Town info' : 'Tile info', 'inspectKey') +
    bell.button() +
    btn('invite', 'Room')
  put(
    'card',
    `<button class="lookTitle" data-op="lookInfo">${image ? pic(image) : ic('map', 27)}<span><strong>${title}</strong><small>${desc}</small></span>${ic('next', 18)}</button><div class="actions">${keys}</div>`
  )
  $('card').dataset.mode = 'look'
  delete $('card').dataset.orders
}
function waitCrews() {
  if (!looking()) return
  const list = army()
    .map((u) =>
      btn(
        'crewGo:' + u.at,
        pic(teamPic(u)) +
          '<strong>' +
          G.title(session.game, u) +
          ' · ' +
          crewName(u) +
          '<small class="sub">' +
          u.hp +
          '/' +
          G.hp(u) +
          ' HP · Move ' +
          G.speed(session.game, u) +
          ' · Range ' +
          G.reach(session.game, u) +
          '</small></strong>' +
          ic('next', 18),
        'row'
      )
    )
    .join('')
  show(
    'crews',
    'Your units',
    '<p class="waitGuide">' +
      waitTitle() +
      '. Tap a unit to find it on the map. It won’t move.</p>' +
      (list || '<p>No units in the field.</p>') +
      btn('cities', 'Your towns', 'wide')
  )
}
function waitTowns() {
  const list = G.mine(session.game, session.player)
    .map((t) =>
      btn(
        'town:' + t.at,
        pic(house(t)) +
          '<strong>' +
          t.name +
          '<small class="sub">Wall ' +
          t.wall +
          '/' +
          G.maxwall(t) +
          ' · ' +
          growthLine(t) +
          '</small></strong>' +
          ic('next', 18),
        'row'
      )
    )
    .join('')
  show(
    'towns',
    'Your towns',
    '<p class="waitGuide">' +
      waitTitle() +
      '. Inspect growth and walls now. Train on your turn.</p>' +
      (list || '<p>No settlements left.</p>') +
      btn('purse', 'Stock and deliveries', 'wide')
  )
}
function lookInfo() {
  if (!looking()) return
  const i = v.sel,
    now = inView(),
    u = now && active(),
    t = now && seat()
  if (v.mode === 'unit' && viewUnit(u)) return unitInfo()
  if (v.mode === 'town' && t?.p === session.player) {
    show(
      'lookTown',
      t.name,
      '<div class="line">' +
        pic(house(t)) +
        '<div><strong>' +
        G.tiers[t.lvl] +
        ' · Wall ' +
        t.wall +
        '/' +
        G.maxwall(t) +
        '</strong><br>' +
        growthLine(t, true) +
        '</div></div><p>Work within ' +
        G.range(t) +
        ' tiles. Train units on your turn.</p>' +
        townPowers(t) +
        (viewUnit(u) ? btn('crewGo:' + i, 'Inspect ' + G.title(session.game, u), 'wide') : '') +
        btn('purse', 'Stock and deliveries', 'wide') +
        btn('close', 'Back to map', 'wide')
    )
    return
  }
  show(
    'ground',
    'Tile info',
    (session.game.sides[session.player].seen[i]
      ? groundNote(i)
      : '<p>You haven’t explored this tile. Fog hides the land and any units here.</p>') +
      btn('close', 'Back to map', 'wide')
  )
}
function waitingUnit(u, k, ev, role, v0) {
  const t = seat()
  const more = ev ? '<h3>' + G.title(session.game, u) + '</h3><p>' + evolutionText(v0) + '</p>' : ''
  const first = session.room.first === u.id
  show(
    'unit',
    G.title(session.game, u),
    crewLead(u, true) +
      '<p>' +
      role +
      '</p>' +
      more +
      btn('firstUnit', first ? 'Clear first choice' : 'Start my turn with this unit', 'wide main') +
      '<p class="caption">' +
      (first ? 'This unit is your first choice. ' : '') +
      'This only selects the unit when your turn starts. It won’t move or attack.</p>' +
      btn('guild:' + k, ev ? 'View evolution' : 'Compare evolutions', 'wide') +
      btn('ground', S.biomes[session.world.map[u.at]] + ' · Terrain and work', 'wide') +
      (t?.p === session.player ? btn('town:' + t.at, 'Inspect ' + t.name, 'wide') : '') +
      btn('close', 'Back to map', 'wide')
  )
}
function turnReport(previous, current, p) {
  // Compare only the player's own assets. Never derive a direction, owner or
  // unseen order from the difference, even when a bot moved between snapshots.
  const before = G.army(previous, p),
    after = new Map(G.army(current, p).map((u) => [u.id, u]))
  let loss = 0,
    hurt = 0
  for (const unit of before) {
    if (unit.patrol != null) continue
    const other = after.get(unit.id)
    if (!other) loss++
    else if (other.hp < unit.hp) hurt++
  }
  const lost = G.mine(previous, p).filter((t) => G.town(current, t.at)?.p !== p)
  const damage = G.mine(current, p).filter((t) => {
    const b = G.town(previous, t.at)
    return b?.p === p && t.wall < b.wall
  })
  return [
    lost.length ? lost[0].name + ' fell' : '',
    loss ? loss + ' lost' : '',
    hurt ? hurt + ' wounded' : '',
    damage.length ? damage[0].name + ' wall −' + (G.town(previous, damage[0].at).wall - damage[0].wall) : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

export { lookAt, lookInfo, turnReport, waitCrews, waitStatus, waitTowns, waitingCard, waitingUnit }
