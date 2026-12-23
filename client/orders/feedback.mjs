import { Sound } from '../audio/effects.mjs'
import { G, P, S } from '../runtime/core.mjs'
import { pause, v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { names } from '../ui/components.mjs'
import { paint } from '../map/camera.mjs'
import { label } from './labels.mjs'
import { crewName } from '../units/summary.mjs'
import { skies } from '../map/scout.mjs'
import { watching } from '../runtime/mode.mjs'

function snapshot() {
  return {
    s: JSON.stringify(session.game),
    routes: { ...session.routes },
    notes: session.notes.length,
    sel: v.sel,
    target: v.target,
    mode: v.mode,
    cam: { ...(v.aim ? session.previewCam : v.cam) },
  }
}
function effect(a) {
  if (a.k === 'watch') return ['Town watch · on duty', 'train']
  if (a.k === 'signal') return ['Kite · ' + skies[a.v], 'lift']
  if (a.rescue) return ['Ashore · Lifeboat +' + a.rescue + ' HP', 'water']
  if (a.special >= 0) return [G.ascents[a.special][0] + ' · action ready', a.wet || a.land ? 'water' : 'go']
  if (a.road) return [a.stop ? 'Road · action spent' : 'Road · action ready', 'go']
  if (a.guided) return ['Kite march · ' + a.path.length + ' steps', 'go']
  if (a.k === 'fly') return [a.name + (a.raid ? ' · cut off' : ' · landed'), 'lift']
  if (a.k === 'light')
    return [a.name + (a.v === 2 ? ' · Skylift' : a.bonus ? ' · +2 growth' : ' · Hearth'), 'chimes']
  if (a.k === 'project') return [G.projects[a.v][0] + ' built', 'up']
  if (a.k === 'evolve') return [crewName(G.unit(session.game, a.i)) + ' · ' + G.ascents[a.v][0], 'up']
  if (a.k === 'charter') return [G.harborNames[a.v], 'up']
  const u = G.unit(session.game, a.i),
    t = G.town(session.game, a.i),
    r = u ? G.kind(session.game, u) : 0,
    k = session.world.map[a.j]
  if (a.k === 'go') {
    const site = G.lamp(session.game, a.j)
    if (site)
      return [
        site.name +
          (site.p === u.p
            ? ' · defended'
            : site.p >= 0
              ? ' · blocked'
              : a.stop
                ? ' · next turn'
                : ' · relight'),
        'chimes',
      ]
    const got = k === 8 && !session.game.taken[a.j]
    return [
      a.pilot
        ? 'Pilot · gather now'
        : a.board
          ? 'Embarked'
          : a.land
            ? 'Ashore'
            : k === 5 && !u.boat
              ? 'Wading'
              : got
                ? 'Barrow'
                : k === 6
                  ? session.game.style === 'dominion'
                    ? 'Sunstone held'
                    : '+3 crowns'
                  : G.town(session.game, a.j)?.name || G.title(session.game, u),
      S.water(k) || a.land ? 'water' : got ? 'study' : 'go',
    ]
  }
  if (a.haul) return ['Sunk · +2 Logs +1 Ore' + (a.prize ? ' + Prize' : ''), 'ship']
  if (a.saved) return ['Shieldhand holds · 1 HP', 'sword']
  if (a.k === 'hit')
    return [
      a.tower
        ? '−' + a.hit + ' wall · Tower blocked ' + a.tower
        : a.splash?.length
          ? (r === 3 || r === 9 ? 'Chain shot ×' : 'Sunburst ×') + (1 + a.splash.length)
          : a.kill
            ? a.wall
              ? 'Captured'
              : 'Defeated'
            : '−' + a.hit + (a.wall ? ' wall' : ' HP'),
      r === 3 || r === 9
        ? 'ship'
        : a.wall || r === 6
          ? 'siege'
          : r === 2
            ? 'bow'
            : r === 5
              ? 'point'
              : r === 7
                ? 'knife'
                : 'sword',
    ]
  if (a.k === 'gather')
    return [
      '+' +
        a.amount +
        ' ' +
        names[a.stock] +
        (a.insight ? ' · +1 Insight' : '') +
        (a.stored ? ' incl. +2' : '') +
        (a.drift ? ' · +2 logs' : '') +
        (session.game.style === 'dominion' && G.gains(session.game, a)?.amount
          ? ' · +' + G.gains(session.game, a).amount + ' growth'
          : session.game.style !== 'dominion' && G.gains(session.game, a)?.renown
            ? ' · +' + G.gains(session.game, a).renown + ' renown'
            : ''),
      a.tile === 5 ? 'water' : 'work',
    ]
  if (['build', 'upgrade'].includes(a.k))
    return [
      label(a) + (a.enlist ? ' · +1 recruit' : ' · +' + G.rate(session.game, u.p, a.tile, a.v) + '/turn'),
      'up',
    ]
  return {
    settle: [t?.name + ' founded', 'up'],
    train: [
      G.roles[a.v]?.[0] + (a.boon ? ' · ' + a.boon : '') + ' · acts on turn ' + (session.game.round + 1),
      'train',
    ],
    study: [G.tech[a.v]?.[0], 'study'],
    port: [
      G.clan(session.game, session.game.turn) === 0
        ? 'Port · +1 food, +1 log/turn'
        : session.game.style === 'dominion'
          ? 'Port open · +1 log/turn'
          : 'Port · +' + (1 + (G.gains(session.game, a)?.renown || 0)) + ' renown',
      'water',
    ],
    salvage: ['+3 insight · +2 ore', 'work'],
    promote: [a.v === 1 ? 'Edge · +2 attack' : 'Bulwark · +3 HP', 'up'],
    repair: ['Wall +' + a.restore, 'work'],
    perk: [a.v === 1 ? 'Citadel' : 'Academy', 'up'],
  }[a.k]
}
function strikeFx(a, shown = true) {
  if (a.k !== 'hit') return null
  return {
    water: S.water(session.world.map[a.j]),
    guarded: !!a.tower,
    wall: a.wall,
    kill: a.kill,
    back: shown ? a.back : 0,
    from: shown ? a.i : null,
  }
}
async function motion(a) {
  if (v.still || session.skip || !['go', 'hit', 'fly'].includes(a.k)) return
  const u = G.unit(session.game, a.i),
    m = P.actor(session.game, u.at, u),
    dest = session.world.C[a.j],
    origin = session.world.C[a.i]
  let path, duration, fight
  if (a.k === 'fly') {
    path = [
      m,
      { x: origin.X + 50, y: origin.Y - 109 },
      { x: dest.X - 50, y: dest.Y - 110 },
      { x: dest.X, y: dest.Y },
    ]
    duration = 640
    m.key = 'lights' + (12 + G.clan(session.game, u.p))
    m.k = 1.08
  } else if (a.k === 'go') {
    path = [m, ...a.path.map((i) => ({ x: session.world.C[i].X, y: session.world.C[i].Y + 26 }))]
    duration = 125 + Math.min(240, a.path.length * 67)
  } else {
    const role = G.kind(session.game, u),
      victim = G.unit(session.game, a.j),
      other = victim && P.actor(session.game, a.j, victim)
    const target = other ? { x: other.x, y: other.y - 29 * other.k } : { x: dest.X, y: dest.Y - 17 }
    fight = { source: m, target, role, fire: !!a.fire }
    path = [m, target]
    duration = [314, 303, 351, 357, 273, 291, 413, 282, 285, 391][role]
    if (!watching() && session.game.turn !== session.player) duration *= 0.78
    Sound.play(['gallop', 'draw', 'release', 'fuse', 'draw', 'shaft', 'winch', 'dash', 'shaft', 'fuse'][role])
  }
  if (watching()) duration /= session.castSpeed
  v.motion = {
    id: u.id,
    key: m.key,
    k: m.k,
    path,
    fight,
    duration,
    time: performance.now(),
    clan: a.k === 'go' ? G.clan(session.game, u.p) : null,
    wet: G.isShip(session.game, u) || a.wet,
    mount: G.kind(session.game, u) === 0,
  }
  paint()
  await pause(duration)
  v.motion = null
}

export { effect, motion, snapshot, strikeFx }
