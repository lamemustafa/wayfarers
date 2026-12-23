import { $, G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { banner, btn, cost, folk, names, stat } from '../ui/components.mjs'
import { over } from '../runtime/selectors.mjs'
import { toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { paint } from './camera.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { knownSide, wallReport } from '../objectives/progress.mjs'
import { beKnown, lamps } from '../objectives/lights.mjs'
import { scoutLink } from './scout.mjs'
import { watching } from '../runtime/mode.mjs'
import { charge } from '../guide/field-guide.mjs'

function chart(layer = 0) {
  const tabs = [G.wake(session.game) ? 'Lights' : 'Towns', 'Income', 'Enemies'],
    known = G.sight(session.game, session.player),
    seeAll = over() || watching()
  const ledger = G.ledger(session.game, session.player),
    near = (i) => session.world.dist(v.sel, i)
  const row = (i, head, desc, right) =>
    btn(
      'focus:' + i,
      '<strong>' +
        head +
        '<small class="sub">' +
        desc +
        '</small></strong><b>' +
        right +
        '</b>' +
        ic('center', 18),
      'row chartJump'
    )
  let trail = ''
  if (layer === 1) {
    const paid = ledger.out
      .slice()
      .sort((a, b) => Number(b.blocked) - Number(a.blocked) || near(a.i) - near(b.i))
    trail =
      btn('purse', 'Next delivery ' + cost(ledger.total), 'wide main') +
      (paid.length
        ? paid
            .map((o) =>
              row(
                o.i,
                o.source,
                G.town(session.game, o.town).name,
                o.blocked ? 'Blocked' : '+' + stat(o.stock, o.n)
              )
            )
            .join('')
        : '<p>Build at a site to open your first supply line.</p>')
  } else if (layer === 2) {
    const army = session.game.units
      .filter((u) => u.p !== session.player && (seeAll || known.has(u.at)))
      .sort((a, b) => near(a.at) - near(b.at))
    trail = army.length
      ? army
          .map((u) =>
            row(
              u.at,
              banner(u.p),
              G.title(session.game, u) + ' · ' + u.hp + ' HP · range ' + G.reach(session.game, u),
              near(u.at) + ' away'
            )
          )
          .join('')
      : '<p class="caption">No rivals in sight.</p>'
    trail +=
      '<h3>From your selection</h3>' +
      session.world.stones.map((i, j) => row(i, 'Sunstone ' + (j + 1), charge(i), near(i) + ' away')).join('')
  } else {
    trail = session.game.sides
      .map((h, p) => {
        if (!knownSide(p)) return ''
        const i = session.world.homes[p],
          seen = seeAll || session.game.sides[session.player].seen[i],
          title =
            session.game.style === 'dominion'
              ? wallReport(p) + ' wall'
              : G.raceValue(session.game, p) + ' ' + ic('crown', 17)
        return seen && G.town(session.game, i)
          ? row(i, banner(p), h.dead ? 'Eliminated' : G.town(session.game, i).name, title)
          : '<div class="row">' + banner(p) + '<small>Uncharted</small><b>' + title + '</b></div>'
      })
      .join('')
    if (G.wake(session.game)) trail += lamps()
    trail += btn('goal', session.game.style === 'dominion' ? 'Siege report' : 'Standings', 'wide main')
  }
  show(
    'chart',
    'World map',
    '<div class="filters">' +
      tabs.map((t, i) => btn('chart:' + i, t, layer === i ? 'main' : '')).join('') +
      '</div>' +
      `<canvas id="chart" width="${session.world.w * 32 + 16}" height="${session.world.h * 24 + 12}"></canvas><p class="caption">${['Flags mark capitals, stars mark lights, diamonds mark Sunstones. Tap the map or a known capital to jump.', 'Food is gold, timber brown and ore blue. A cross means delivery is blocked. Tap a row to jump to the tile.', 'Circles are yours, squares are rivals. Rings show range before terrain and movement. Distances are in tiles.'][layer]}</p>` +
      (layer === 0 ? scoutLink() : '') +
      trail
  )
  const el = $('chart'),
    x = el.getContext('2d'),
    all = over() || watching(),
    vis = G.sight(session.game, session.player),
    sx = el.width / session.world.width,
    sy = el.height / session.world.height,
    q = el.width / el.getBoundingClientRect().width
  x.fillStyle = '#3f787b'
  x.fillRect(0, 0, el.width, el.height)
  function spot(i, r, col, square = false, line = '#fff9da') {
    let c = session.world.C[i]
    x.beginPath()
    if (square) x.roundRect(c.X * sx - r * q, c.Y * sy - r * q, r * 2 * q, r * 2 * q, 1.6 * q)
    else x.arc(c.X * sx, c.Y * sy, r * q, 0, 6.29)
    x.fillStyle = col
    x.fill()
    x.lineWidth = 1.25 * q
    x.strokeStyle = line
    x.stroke()
  }
  for (const c of session.world.C) {
    if (!session.game.sides[session.player].seen[c.i] && !all) continue
    x.globalAlpha = all || vis.has(c.i) ? 1 : 0.61
    x.fillStyle = [
      '#cbdc89',
      '#608d56',
      '#888371',
      '#dfb85e',
      '#117da2',
      '#30b3bd',
      '#eed064',
      '#a49f80',
      '#cbb482',
      '#d9d599',
    ][session.world.map[c.i]]
    x.beginPath()
    for (let n = 0; n < 6; n++)
      x.lineTo((c.X + 60 * Math.sin((n * Math.PI) / 3)) * sx, (c.Y + 55 * Math.cos((n * Math.PI) / 3)) * sy)
    x.closePath()
    x.fill()
  }
  x.globalAlpha = 1
  for (const t of all ? session.game.towns : Object.values(session.game.sides[session.player].reports)) {
    const a = session.world.C[t.at],
      col = t.p < 0 ? '#fff2c6' : folk(t.p)[3]
    spot(t.at, t.home >= 0 ? 7 : t.p < 0 ? 2.5 : 4.2, col, false, t.p < 0 ? '#6a674a' : '#fff8eb')
    if (t.home >= 0) {
      x.save()
      x.translate(a.X * sx, a.Y * sy)
      x.scale(q, q)
      x.fillStyle = '#fffae6'
      x.fillRect(-2, -4, 1, 8)
      x.fillRect(-1, -4, 5, 4)
      x.restore()
    }
  }
  if (layer === 1)
    for (const o of G.ledger(session.game, session.player).out) {
      spot(o.i, 5, o.blocked ? '#8f270d' : ['#ffcc29', '#904320', '#3260c3', '#b677db'][o.stock], true)
      if (o.blocked) {
        const c = session.world.C[o.i]
        x.font = 'bold ' + 11 * q + 'px sans-serif'
        x.fillStyle = 'white'
        x.fillText('×', c.X * sx - 3 * q, c.Y * sy + 3 * q)
      }
    }
  if (layer !== 1)
    for (const u of session.game.units)
      if (all || vis.has(u.at)) {
        const c = session.world.C[u.at]
        if (layer === 2) {
          x.beginPath()
          x.arc(c.X * sx, c.Y * sy, G.reach(session.game, u) * sx * 93, 0, 6.29)
          x.strokeStyle = folk(u.p)[3]
          x.lineWidth = q * 1.1
          x.stroke()
        }
        spot(u.at, layer ? 5 : 3, folk(u.p)[3], u.p !== session.player)
      }
  if (session.game.lights && layer !== 1)
    for (const b of session.game.lights) {
      const c = session.world.C[b.at]
      spot(b.at, 8, beKnown(b) && b.p >= 0 ? folk(b.p)[3] : '#123741')
      x.fillStyle = '#ffda55'
      x.textAlign = 'center'
      x.font = 'bold ' + 13 * q + 'px system-ui'
      x.fillText('★', c.X * sx, c.Y * sy + 4.4 * q)
    }
  for (const [j, i] of session.world.stones.entries()) {
    const c = session.world.C[i]
    x.save()
    x.translate(c.X * sx, c.Y * sy)
    x.rotate(Math.PI / 4)
    x.lineWidth = 1.3 * q
    x.strokeStyle = '#834413'
    x.fillStyle = '#ffda55'
    x.fillRect(-4 * q, -4 * q, 8 * q, 8 * q)
    x.strokeRect(-4 * q, -4 * q, 8 * q, 8 * q)
    x.restore()
  }
  x.lineWidth = 1.45 * q
  x.strokeStyle = '#fff'
  x.strokeRect(
    (v.cam.x - v.width / 2 / v.cam.z) * sx,
    (v.cam.y - v.height / 2 / v.cam.z) * sy,
    (v.width * sx) / v.cam.z,
    (v.height * sy) / v.cam.z
  )
  el.onclick = (e) => {
    const r = el.getBoundingClientRect(),
      xx = ((e.clientX - r.x) / r.width) * session.world.width,
      yy = ((e.clientY - r.y) / r.height) * session.world.height
    v.cam = { x: xx, y: yy, z: Math.max(0.94, v.cam.z) }
    close()
    paint()
    save()
    if (layer === 1) {
      const row = G.ledger(session.game, session.player).out.find(
        (o) => Math.hypot(xx - session.world.C[o.i].X, yy - session.world.C[o.i].Y) < 55
      )
      if (row)
        toast(
          row.source + ' · ' + (row.blocked ? 'Occupied' : '+' + row.n + ' ' + names[row.stock] + '/turn')
        )
    }
  }
}

export { chart }
