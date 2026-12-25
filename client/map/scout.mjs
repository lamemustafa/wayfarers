import { Scouting } from '../setup/scouting.mjs'
import { $, G, S, ic, put } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, folk, names, pic, teamPic } from '../ui/components.mjs'
import { active, army, moored, over, standby } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { show } from '../ui/dialogs.mjs'

import { canAct } from '../runtime/mode.mjs'

/** @type {typeof import("../orders/commit.mjs").commit} */
let commit
export function bindMapScout(ports) {
  ;({ commit } = ports)
}

const canGroup = () =>
  session.game.style === 'dominion' && canAct() && session.game.round > 3 && army().length >= 4
const skies = ['Overhead', 'East', 'Southeast', 'Southwest', 'West', 'Northwest', 'Northeast']
function coveredCrews(a) {
  return army().filter(
    (u) => u.at !== a.i && !u.done && !u.moved && session.world.dist(a.aim, u.at) <= a.range
  )
}
function chooseFlight(u) {
  const options = G.winds(session.game, u)
  const score = (a) => a.count + coveredCrews(a).length * 9
  return options.sort((a, b) => score(b) - score(a))[0]
}
function scoutLink() {
  if (session.game.style !== 'dominion' || !canAct() || over()) return ''
  if (!Scouting.expedition(session.game, moored()).length) return ''
  return btn(
    'explore',
    ic('compass', 21) + '<span>Explore the fog</span>' + ic('next', 16),
    'wide main routeLink',
    'aria-haspopup="dialog"'
  )
}
const bearingName = (a, b) => {
  const x = session.world.C[b].X - session.world.C[a].X,
    y = session.world.C[b].Y - session.world.C[a].Y
  return ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'][
    (Math.round((Math.atan2(y, x) * 4) / Math.PI) + 8) % 8
  ]
}
function voyageSearch() {
  if (!canAct() || v.busy || over() || session.game.style !== 'dominion') return
  const turns = Scouting.expedition(session.game, moored()),
    seen = session.game.sides[session.player].seen,
    vis = G.sight(session.game, session.player)
  if (!turns.length) {
    const full = session.world.C.every((c) => seen[c.i])
    show(
      'expedition',
      'Explore the fog',
      '<p>' +
        (full
          ? 'Your coast is fully charted. Check the flags for known capitals.'
          : 'No clear route into new territory this turn. Move a fresh crew nearer the fog. Crews in combat, on watch or guarding a capital stay put.') +
        '</p>' +
        btn('chart:0', ic('map', 20) + ' Check the chart', 'main wide')
    )
    return
  }
  const choices = turns
    .map((q, j) => {
      const { a, reveal, keep, harvest } = q,
        u = G.unit(session.game, a.i),
        n = a.path.length
      const word = n + (n === 1 ? ' step ' : ' steps ') + bearingName(a.i, a.j)
      return btn(
        'routePick:' + j,
        pic(teamPic(u)) +
          '<span><strong>' +
          G.title(session.game, u) +
          '</strong><small>' +
          word +
          '</small></span><b>' +
          '+' +
          reveal.length +
          (reveal.length === 1 ? ' tile' : ' tiles') +
          '<small>' +
          (harvest ? 'Can gather' : keep ? 'Keeps action' : 'Move only') +
          '</small>' +
          '</b>',
        'track',
        'aria-pressed="false"'
      )
    })
    .join('')
  show(
    'expedition',
    'Explore the fog',
    '<div class="surveyPanel"><canvas width="900" height="465" id="surveyMap" role="img"></canvas><div id="routeList">' +
      choices +
      '</div><p id="routeFacts" aria-live="polite"></p><div id="routeGo"></div></div>'
  )
  let current = -1
  function selectRoute(j) {
    if (j === current || !turns[j]) return
    current = j
    const { a, keep, near, origin, reveal } = turns[j],
      u = G.unit(session.game, a.i),
      c = $('surveyMap'),
      x = c.getContext('2d')
    const points = turns
      .filter((o) => o.a.i === a.i)
      .flatMap((o) => [o.a.i, o.a.j, ...o.reveal, ...o.a.path].map((i) => session.world.C[i]))
    const edge = (k, m) => m(...points.map((c) => c[k])),
      cx = (edge('X', Math.min) + edge('X', Math.max)) / 2,
      cy = (edge('Y', Math.min) + edge('Y', Math.max)) / 2
    const zoom = Math.min(
      0.79,
      840 / (edge('X', Math.max) - edge('X', Math.min) + 170),
      423 / (edge('Y', Math.max) - edge('Y', Math.min) + 135)
    )
    const X = (i) => 450 + (session.world.C[i].X - cx) * zoom,
      Y = (i) => 232 + (session.world.C[i].Y - cy) * zoom,
      empty = new Set(reveal),
      el = $('routeList')
    const colors = [
      '#bed489',
      '#608b60',
      '#91897c',
      '#ddac52',
      '#1e758e',
      '#3ea8ad',
      '#ffca49',
      '#ae9781',
      '#cbaa77',
      '#d3c5a2',
    ]
    x.fillStyle = '#133f46'
    x.fillRect(0, 0, 900, 465)
    for (const { i } of session.world.C) {
      const left = X(i),
        top = Y(i)
      if (left < -60 || top < -60 || left > 960 || top > 525) continue
      if (!seen[i] && !empty.has(i)) {
        x.fillStyle = '#3b6669'
        x.beginPath()
        x.arc(left, top, 3, 0, 7)
        x.fill()
        continue
      }
      x.globalAlpha = vis.has(i) || empty.has(i) ? 1 : 0.57
      x.fillStyle = empty.has(i) ? '#ffd368' : colors[session.world.map[i]]
      x.strokeStyle = '#153d40'
      x.lineWidth = 1.7
      x.beginPath()
      for (let n = 0; n < 6; n++)
        x.lineTo(
          left + 57.7 * zoom * Math.sin((n * Math.PI) / 3),
          top + 50.6 * zoom * Math.cos((n * Math.PI) / 3)
        )
      x.closePath()
      x.fill()
      x.stroke()
      x.globalAlpha = 1
      if (empty.has(i)) {
        x.beginPath()
        x.arc(left, top, Math.max(2, 5 * zoom), 0, 7)
        x.fillStyle = '#865a0d'
        x.fill()
      }
    }
    for (const t of Object.values(session.game.sides[session.player].reports)) {
      x.strokeStyle = '#fffaee'
      x.lineWidth = 3
      x.fillStyle = t.p < 0 ? '#8c6236' : folk(t.p)[3]
      x.beginPath()
      x.rect(X(t.at) - 10, Y(t.at) - 10, 20, 20)
      x.fill()
      x.stroke()
    }
    const dot = (i, r, tone) => {
      x.beginPath()
      x.arc(X(i), Y(i), r, 0, 7)
      x.lineWidth = 4
      x.strokeStyle = '#fff7db'
      x.fillStyle = tone
      x.fill()
      x.stroke()
    }
    for (const t of session.game.units) if (vis.has(t.at) && t.at !== a.i) dot(t.at, 8, folk(t.p)[3])
    x.beginPath()
    x.moveTo(X(a.i), Y(a.i))
    for (const i of a.path) x.lineTo(X(i), Y(i))
    x.lineWidth = 19
    x.strokeStyle = '#0c383a'
    x.stroke()
    x.lineWidth = 9
    x.strokeStyle = 'white'
    x.stroke()
    dot(a.i, 15, '#133739')
    dot(a.j, 16, '#973617')
    dot(a.j, 5, '#fff9e0')
    const take = turns[j].harvest,
      benefit = take
        ? 'Can take ' + take[0] + ' ' + names[take[1]] + ' here. '
        : keep
          ? 'Keeps the action if an order is available. '
          : 'Uses the crew’s action. '
    const statement =
      (origin ? 'Leaves ' + origin + '. ' : '') +
      (near
        ? 'Closest visible rival is ' + near + (near === 1 ? ' tile' : ' tiles') + ' from the stop.'
        : 'No rival in sight within 4 tiles of the stop.')
    c.setAttribute(
      'aria-label',
      G.title(session.game, u) +
        ' heads ' +
        bearingName(a.i, a.j) +
        ' to ' +
        S.biomes[session.world.map[a.j]] +
        '. Gold marks ' +
        reveal.length +
        ' uncharted tiles. ' +
        benefit +
        statement
    )
    ;[...el.children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === j)))
    $('routeFacts').textContent = 'Move to reveal the gold tiles. ' + benefit + statement
    put(
      'routeGo',
      btn(
        'sendScout:' + j,
        (u.boat ? 'Sail ' : 'Move ') +
          G.title(session.game, u) +
          ' · ' +
          a.path.length +
          (a.path.length === 1 ? ' step' : ' steps'),
        'wide gold'
      )
    )
  }
  $('routeList').onclick = (e) => {
    const b = e.target.closest('button')
    if (b) selectRoute(Number(b.dataset.op.split(':')[1]))
  }
  $('routeGo').onclick = async (e) => {
    if (!e.target.closest('button') || v.busy || !canAct()) return
    const { a, reveal } = turns[current],
      now = Scouting.expedition(session.game, moored()).find((q) => G.same(q.a, a))
    if (!now || !G.legal(session.game, a)) return voyageSearch()
    const was = Object.keys(session.game.sides[session.player].reports)
    await commit(now.a, true)
    if (!G.unit(session.game, a.j) || over()) return
    const found = Object.values(session.game.sides[session.player].reports).find(
      (t) => t.p >= 0 && t.home === t.p && t.p !== session.player && !was.includes(String(t.at))
    )
    toast(
      found
        ? 'Capital spotted · ' + found.name
        : reveal.length +
            ' new ' +
            (reveal.length === 1 ? 'tile' : 'tiles') +
            ' charted · ' +
            (now.harvest ? 'Can gather' : now.keep ? 'Action kept' : 'Crew has moved'),
      2100
    )
  }
  selectRoute(0)
}

function kiteBrief() {
  if (!G.lastWatch(session.game) || !canAct() || session.game.settings?.options?.crewSearch) return ''
  const h = session.game.sides[session.player],
    up = army().find((u) => u.sky)
  if (up)
    return btn(
      'focus:' + up.sky.aim,
      ic('kite', 24) +
        '<strong>Kite aloft<small class="sub">March up to 2 extra steps inside the ring.</small></strong>' +
        ic('next', 19),
      'row windLink'
    )
  if (session.game.round < h.kiteReady)
    return '<p class="caption">Next kite ready in round ' + h.kiteReady + '.</p>'
  const a =
    (active()?.p === session.player && !standby(active()) && chooseFlight(active())) ||
    army()
      .filter((u) => !standby(u))
      .map(chooseFlight)
      .filter(Boolean)
      .sort((a, b) => b.count + 9 * coveredCrews(b).length - a.count - 9 * coveredCrews(a).length)[0]
  if (!a) return ''
  return btn(
    'wind:' + a.i,
    ic('kite', 28) +
      '<strong>Scout by kite<small class="sub">' +
      G.title(session.game, G.unit(session.game, a.i)) +
      ' · ' +
      (a.count ? a.count + ' new tiles' : 'Guide a march') +
      ' · 2 logs</small></strong>' +
      ic('next', 20),
    'row windLink'
  )
}
function windRose(i) {
  const u = G.unit(session.game, i)
  if (v.busy || !canAct() || u?.p !== session.player) return
  let a = chooseFlight(u)
  if (!a) return
  const dirs = G.winds(session.game, u),
    labels = ['Here', 'E', 'SE', 'SW', 'W', 'NW', 'NE']
  const tag = (dir) =>
    btn(
      'windDir:' + dir,
      labels[dir],
      '',
      'aria-label="' +
        skies[dir] +
        '" aria-pressed="false" ' +
        (dirs.some((o) => o.v === dir) ? '' : 'disabled')
    )
  show(
    'wind',
    'Scout by kite',
    '<div class="navigator"><div class="windChart"><canvas id="kiteMap" width="1080" height="616" aria-label="Kite view on your chart. Tap the map or choose a direction."></canvas></div>' +
      '<div id="windDir" role="group" aria-label="Wind direction">' +
      [5, 6, 4, 0, 1, 3, 2].map(tag).join('') +
      '</div>' +
      '<div id="windRead" aria-live="polite"></div></div><div id="windCommit"></div>' +
      '<p class="windRule">See through fog inside the ring until your next turn. Other crews can move up to 2 extra steps inside it this turn. Extra steps spend their action and cannot board or land.</p>' +
      '<details class="revealOrders"><summary>How flight works</summary><p>After the first capital falls or from round ' +
      Math.ceil(session.world.limit * 0.75) +
      ', fly one kite every three rounds. Launch from a ship, peak or Sunstone for a 7-tile radius instead of 6. The line breaks if you lose this crew. Terrain stays charted. Troops slip back into fog.</p></details>'
  )
  const chart = $('kiteMap'),
    x = chart.getContext('2d'),
    h = session.game.sides[session.player],
    sight = G.sight(session.game, session.player)
  const scale = Math.min(
      (chart.width - 56) / session.world.width,
      (chart.height - 40) / session.world.height
    ),
    ox = (chart.width - session.world.width * scale) / 2,
    oy = (chart.height - session.world.height * scale) / 2
  const X = (j) => ox + session.world.C[j].X * scale,
    Y = (j) => oy + session.world.C[j].Y * scale
  const water = [
    '#bbcd81',
    '#579573',
    '#bcb294',
    '#ebae64',
    '#2784a2',
    '#44bdb8',
    '#f8c854',
    '#bb9f7c',
    '#d7b388',
    '#d8c392',
  ]
  function draw() {
    const set = new Set(session.world.disk(a.aim, a.range)),
      land = session.world.C.filter((c) => h.seen[c.i])
    x.fillStyle = '#123f48'
    x.fillRect(0, 0, chart.width, chart.height)
    x.lineWidth = 1
    x.strokeStyle = '#ffffff16'
    x.beginPath()
    for (let n = 0; n < 1080; n += 48) {
      x.moveTo(n, 0)
      x.lineTo(n, 616)
      x.moveTo(0, n)
      x.lineTo(1080, n)
    }
    x.stroke()
    const hex = (j, r) => {
      x.beginPath()
      for (let k = 0; k < 6; k++) {
        const t = (k * Math.PI) / 3
        x.lineTo(X(j) + r * Math.sin(t) * scale * 59, Y(j) + r * Math.cos(t) * scale * 52)
      }
      x.closePath()
    }
    for (const { i: j } of land) {
      x.globalAlpha = sight.has(j) ? 1 : 0.7
      hex(j, 1.01)
      x.fillStyle = water[session.world.map[j]]
      x.fill()
    }
    x.globalAlpha = 1
    x.fillStyle = '#ffe27e52'
    for (const j of set) {
      hex(j, 1)
      x.fill()
    }
    x.beginPath()
    for (const j of set) {
      const c = session.world.C[j],
        e = c.y % 2
      for (let k = 0; k < 6; k++) {
        const dx = [e, 1, e, e - 1, -1, e - 1][k],
          dy = [1, 0, -1, -1, 0, 1][k]
        if (c.x + dx >= 0 && c.x + dx < session.world.w && set.has(j + dy * session.world.w + dx)) continue
        const pt = (v) => [X(j) + Math.sin(v) * scale * 57.74, Y(j) + Math.cos(v) * scale * 50.67]
        x.moveTo(...pt((k * Math.PI) / 3))
        x.lineTo(...pt(((k + 1) * Math.PI) / 3))
      }
    }
    x.lineJoin = 'round'
    x.lineWidth = 10
    x.strokeStyle = '#44341fbb'
    x.stroke()
    x.lineWidth = 6
    x.strokeStyle = '#ffdc68'
    x.stroke()
    function mark(j, fill, r, square = false) {
      x.fillStyle = fill
      x.beginPath()
      if (square) x.rect(X(j) - r, Y(j) - r, r * 2, r * 2)
      else x.arc(X(j), Y(j), r, 0, 7)
      x.fill()
      x.strokeStyle = '#fff9d9'
      x.lineWidth = 3
      x.stroke()
    }
    for (const t of Object.values(h.reports))
      if (t.p >= 0) mark(t.at, folk(t.p)[3], t.home === t.p ? 12 : 7, true)
    for (const v of session.game.units)
      if (sight.has(v.at)) mark(v.at, folk(v.p)[3], v.p === session.player ? 8 : 7, v.p !== session.player)
    x.strokeStyle = '#0b3639'
    x.lineWidth = 10
    x.beginPath()
    x.moveTo(X(i), Y(i))
    x.lineTo(X(a.aim), Y(a.aim))
    x.stroke()
    x.setLineDash([12, 8])
    x.strokeStyle = '#fff9d9'
    x.lineWidth = 5
    x.stroke()
    x.setLineDash([])
    mark(i, '#133943', 14)
    mark(i, '#fff4bb', 5)
    x.save()
    x.translate(X(a.aim), Y(a.aim))
    x.rotate(0.31)
    x.beginPath()
    x.moveTo(0, -33)
    x.lineTo(22, -8)
    x.lineTo(0, 31)
    x.lineTo(-22, -8)
    x.closePath()
    x.strokeStyle = '#092f34'
    x.lineWidth = 12
    x.stroke()
    x.fillStyle = '#f06432'
    x.fill()
    x.strokeStyle = '#fff6cf'
    x.lineWidth = 4
    x.stroke()
    x.beginPath()
    x.moveTo(0, -33)
    x.lineTo(0, 31)
    x.lineTo(-22, -8)
    x.closePath()
    x.fillStyle = '#ffd356'
    x.fill()
    x.restore()
  }
  function choose(dir) {
    const selected = dirs.find((o) => o.v === dir)
    if (!selected) return
    a = selected
    draw()
    for (const el of $('windDir').children)
      el.setAttribute('aria-pressed', String(el.dataset.op === 'windDir:' + a.v))
    const count = coveredCrews(a).length
    put(
      'windRead',
      '<strong>' +
        skies[a.v] +
        '</strong><b>' +
        (a.count ? a.count + (a.count === 1 ? ' new tile' : ' new tiles') : 'Check known tiles') +
        '</b><span>' +
        (count
          ? count + (count === 1 ? ' other crew' : ' other crews') + ' yet to move'
          : 'No other crews to guide') +
        '</span><small>Radius ' +
        a.range +
        ' tiles<br>Ready again in round ' +
        (session.game.round + 3) +
        '</small>'
    )
    put(
      'windCommit',
      G.afford(session.game, a)
        ? btn(
            'launchKite:' + i + ':' + a.v,
            '<b>Scout ' +
              (a.v ? skies[a.v].toLowerCase() : 'overhead') +
              ' · 2 Logs</b><small>' +
              G.title(session.game, u) +
              ' uses its action' +
              (G.field(session.game, u).some((o) => o.k === 'hit') ? ' instead of attacking' : '') +
              '</small>',
            'wide gold'
          )
        : '<p>Gather ' + (2 - h.stock[1]) + ' more ' + (h.stock[1] === 1 ? 'log' : 'logs') + ' to launch.</p>'
    )
  }
  $('windDir').onclick = (e) => {
    const b = e.target.closest('button')
    if (b) choose(Number(b.dataset.op.split(':')[1]))
  }
  chart.onclick = (e) => {
    const r = chart.getBoundingClientRect(),
      dx = ((e.clientX - r.left) / r.width) * chart.width,
      dy = ((e.clientY - r.top) / r.height) * chart.height
    const distance = (o) => Math.hypot(X(o.aim) - dx, Y(o.aim) - dy)
    choose(dirs.slice().sort((a, b) => distance(a) - distance(b))[0].v)
  }
  choose(a.v)
}

export { bearingName, canGroup, coveredCrews, kiteBrief, scoutLink, skies, voyageSearch, windRose }
