import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { army } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { missingTip } from '../economy/budget.mjs'
import { canAct } from '../runtime/mode.mjs'

// The report uses receipts and visible enemies only. Never centre a
// hidden attacker. A receipt identifies the player's own place of work.
function response(t, r) {
  const h = session.game.sides[session.player],
    unit = army().find((u) => u.patrol != null),
    call = G.watch(session.game, t, r)
  if (unit?.patrol === t.at)
    return btn('select:' + unit.at, unit.done ? 'Watch has acted' : 'Select town watch', 'wide main')
  if (!call && G.city(session.game, t).some((a) => a.reliefGuard))
    return btn('cities', 'View gate defence', 'wide main')
  if (!call)
    return (
      '<p class="caption">' +
      (h.watchUsed
        ? 'One watch per turn.'
        : G.siege(session.game, t)
          ? 'Under siege. Clear the town first.'
          : t.used
            ? 'Town already used.'
            : t.watchRound === session.game.round - 1
              ? 'Watch rests this turn.'
              : 'No free ground by town.') +
      '</p>'
    )
  const targets = r.foes.length ? r.foes : r.missed,
    steps = Math.min(...targets.map((k) => session.world.dist(call.j, k)))
  const caution =
    steps > 3
      ? 'The nearest report is too far for a strike this turn.'
      : steps > 1
        ? 'Terrain and crews may block the approach.'
        : 'In range of the report.'
  return (
    '<p class="caption">' +
    caution +
    '</p>' +
    (G.afford(session.game, call)
      ? btn('sendWatch:' + t.at, 'Call watch · 2 Food + 1 Log', 'wide main')
      : '<p class="caption">Watch costs 2 Food and 1 Log. ' + missingTip(call) + '</p>')
  )
}
function defences(i) {
  if (!canAct()) return
  const vis = G.sight(session.game, session.player),
    towns = G.mine(session.game, session.player).sort((a, b) => Number(b.at === i) - Number(a.at === i))
  const rows = towns
    .map((t) => {
      const report = G.alarm(session.game, t, vis)
      if (!report) return ''
      const { missed, foes } = report
      const list = report.posts.filter(
        (k) => missed.includes(k) || foes.some((j) => session.world.dist(j, k) <= 1)
      )
      const sites = list
        .map((k) => {
          const asset = session.game.works[k],
            type =
              k === t.port
                ? 'Port'
                : asset?.project != null
                  ? G.projects[asset.project][0]
                  : G.industries[session.world.map[k]][asset.level - 1]
          const status = missed.includes(k) ? 'Missed delivery' : 'Threat nearby'
          return btn(
            'dock:' + k,
            ic(k === t.port ? 'anchor' : 'foot', 20) +
              '<strong>' +
              type +
              '<small class="sub">' +
              status +
              ' · ' +
              session.world.dist(k, t.at) +
              (session.world.dist(k, t.at) === 1 ? ' tile' : ' tiles') +
              ' from town</small></strong>' +
              ic('center', 20),
            'row'
          )
        })
        .join('')
      return (
        '<h3>' +
        t.name +
        '</h3>' +
        sites +
        '<p>' +
        (foes.length
          ? foes
              .map(
                (k) =>
                  G.title(session.game, G.unit(session.game, k)) + ' · ' + G.unit(session.game, k).hp + ' HP'
              )
              .join(' · ') + ' in sight.'
          : 'No raider in sight. A missed payment tells you where to look.') +
        '</p>' +
        response(t, report) +
        btn('town:' + t.at, 'Go to ' + t.name, 'wide')
      )
    })
    .join('')
  show(
    'posts',
    'Protect your posts',
    '<p class="caption">Spend this town’s training turn. Move up to two land tiles and strike once near a post. The watch leaves at turn end.</p>' +
      (rows || '<p>No missed deliveries or visible threats at your posts.</p>') +
      '<details><summary>When to call the watch</summary><p>Use one watch per turn, even at full beds. This town rests from watch duty next turn. A siege stops the call. A strong raider may need regular troops. Distant posts and ships can be out of reach. Lost income stays lost.</p></details>'
  )
}
function watchInfo() {
  show(
    'watch',
    'Town watch',
    '<p>Move up to two steps on land. Finish on or beside a local post. Strike one visible enemy on or beside a post. The watch cannot take towns, board ships or work tiles.</p><p>At turn end the volunteers go home. They use no bed or recruit. You can train here next turn, but the watch must rest.</p>' +
      btn('close', 'Back to the map', 'wide main')
  )
}

export { defences, watchInfo }
