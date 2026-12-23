import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { clamp } from '../ui/notifications.mjs'
import { paint } from '../map/camera.mjs'

// This turn's approved steps only. Unseen land and crews never enter the ink.
function sailChart(orders, to) {
  const ships = orders.filter((a) => G.unit(session.game, a.i).boat)
  if (session.game.land !== 2 || !ships.length) return ''
  const points = [to, ...ships.flatMap((a) => [a.i, ...a.path])].map((i) => session.world.C[i])
  const low = (k) => Math.min(...points.map((c) => c[k])),
    high = (k) => Math.max(...points.map((c) => c[k]))
  const scale = Math.min(300 / (high('X') - low('X') + 370), 130 / (high('Y') - low('Y') + 280), 0.24)
  const X = (i) => 160 + (session.world.C[i].X - (low('X') + high('X')) / 2) * scale,
    Y = (i) => 68 + (session.world.C[i].Y - (low('Y') + high('Y')) / 2) * scale
  const view = G.sight(session.game, session.player),
    palette = [
      '#b2bc7b',
      '#749868',
      '#b6a27f',
      '#d8ad5a',
      '#2c7991',
      '#4daba8',
      '#e3af56',
      '#baa078',
      '#ccab78',
      '#c5b481',
    ]
  let ink = ''
  for (const { i } of session.world.C)
    if (session.game.sides[session.player].seen[i] && X(i) > -16 && X(i) < 336 && Y(i) > -16 && Y(i) < 152) {
      const x = X(i),
        y = Y(i),
        r = 51 * scale,
        h = 52 * scale
      ink += `<path opacity="${view.has(i) ? 1 : 0.58}" fill="${palette[session.world.map[i]]}" d="M${x} ${y - h}l${r} ${h / 2}v${h}l${-r} ${h / 2}l${-r} ${-h / 2}v${-h}Z"/>`
    }
  for (const a of ships) {
    const line = [a.i, ...a.path].map((j) => X(j) + ',' + Y(j)).join(' ')
    ink += `<polyline points="${line}" stroke="#102f36" stroke-width="5" fill="none"/><polyline points="${line}" stroke="#fff8d8" stroke-width="2.3" fill="none"/><circle cx="${X(a.i)}" cy="${Y(a.i)}" r="3.6" fill="#134155" stroke="#fff8d8" stroke-width="1.6"/><circle cx="${X(a.j)}" cy="${Y(a.j)}" r="4" stroke="#193f3d" stroke-width="1.5" fill="#ffe073"/>`
  }
  const x = X(to),
    y = Y(to)
  return `<figure class="sailChart"><svg viewBox="0 0 320 136" role="img" aria-label="This turn’s sailing routes. Gold dots mark the stops. The flag is your destination.">${ink}<path d="M${x} ${y + 4}v-16l12 4-12 4" stroke="#1d3335" stroke-width="3" fill="#ffcd5c"/><path d="M${x} ${y + 4}v-16l12 4-12 4" stroke="#ffeba3" fill="#ffc84b" stroke-width="1.4"/></svg><figcaption>Gold dots show where ships stop this turn.</figcaption></figure>`
}
function legText(a, to) {
  const [from, left] = a.seaLeg || [session.world.dist(a.i, to), session.world.dist(a.j, to)]
  return from + ' → ' + left + (a.seaLeg ? ' tiles by coast' : ' tiles from flag')
}
// Follow a sighting only after the committed step and only inside live sight.
function showContact(out) {
  const j = out.contact
  if (j == null || !G.sight(session.game, session.player).has(j)) return
  const e = G.unit(session.game, j),
    a = session.world.C[out.orders.at(-1).j],
    b = session.world.C[j]
  const z = clamp(
    Math.min(
      v.cam.z,
      (v.width - 105) / (Math.abs(a.X - b.X) || 1),
      (v.height - 232) / (Math.abs(a.Y - b.Y) || 1)
    ),
    0.32,
    1.15
  )
  v.cam = { x: (a.X + b.X) / 2, y: (a.Y + b.Y) / 2 - 28 / z, z }
  paint()
  return (e ? G.title(session.game, e) : G.town(session.game, j).name) + ' sighted · Group stopped'
}
export { sailChart, legText, showContact }
