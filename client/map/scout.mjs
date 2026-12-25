import { Scouting } from '../setup/scouting.mjs'
import { $, G, S, ic, put } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, folk, names, pic, teamPic } from '../ui/components.mjs'
import { army, moored, over } from '../runtime/selectors.mjs'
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

export { bearingName, canGroup, coveredCrews, scoutLink, skies, voyageSearch }
