import { G, ic, planning } from '../runtime/core.mjs'
import { Compass } from '../guide/strategy.mjs'
import { session } from '../runtime/session.mjs'
import { banner, btn, folk, pic } from '../ui/components.mjs'
import { army, over } from '../runtime/selectors.mjs'
import { gameTitle } from '../ui/notifications.mjs'
import { show } from '../ui/dialogs.mjs'
import { holdTitle, knownSide, publicShots, wallReport } from './progress.mjs'
import { wakeScore } from './lights.mjs'
import { canContinue, watchOption } from '../spectate/continuation.mjs'
import { challenge } from '../setup/share.mjs'
import { scoutLink } from '../map/scout.mjs'
import { formatNames } from '../setup/preset.mjs'
import { canAct, watching } from '../runtime/mode.mjs'
import { charge, terrainAdvice } from '../guide/field-guide.mjs'
import { objective } from './rules.mjs'

function reign() {
  const win = session.game.winner,
    side = session.game.sides[win],
    cl = side.clan,
    op = G.oath(session.game, win)
  const goal = G.town(session.game, session.world.homes[session.player]),
    final = G.town(session.game, session.game.fall?.at)
  const result =
    win === session.player && session.game.mode === 'solo'
      ? 'The coast is yours'
      : session.game.reason === 'exile'
        ? goal.name + ' fell'
        : folk(win)[5] + ' rules the coast'
  const line = final
    ? folk(session.game.fall.p ?? win)[0] +
      ' took ' +
      final.name +
      (session.game.fall?.role != null ? ' with a ' + session.game.fall.title : '') +
      '.'
    : folk(win)[0] + ' took the last capital.'
  const body = `<div class="coronation">${pic('summits' + cl)}<div><small>Round ${session.game.round}${op != null ? ' · ' + G.tech[op][0] : ''}</small><strong>${line}</strong></div></div>`
  if (session.room?.shared && session.room.report?.table)
    return show(
      'score',
      win === session.player ? 'You won' : folk(win)[0] + ' won',
      body + Compass.board(session.room.report.table) + btn('close', 'See the map', 'wide')
    )
  show(
    'score',
    result,
    body +
      watchOption(session, btn) +
      (session.room || session.defeatWatch
        ? ''
        : btn('repeat', 'Rematch', canContinue(session.game, session.room) ? 'wide' : 'wide main') +
          btn('new', 'New coast', 'wide')) +
      challenge() +
      '<details><summary>Final standings</summary>' +
      (final
        ? '<p>' +
          final.name +
          ' now belongs to ' +
          folk(final.p)[0] +
          '. Wall after capture · ' +
          final.wall +
          '/' +
          G.maxwall(final) +
          '. Captured walls reset to 55%, rounded up.</p>'
        : '') +
      session.game.sides
        .map(
          (h, p) =>
            '<div class="standing"><div>' +
            banner(p) +
            '<b>' +
            (p === win ? 'Winner' : h.dead ? 'Fallen' : 'Standing') +
            '</b></div><small>' +
            (G.oath(session.game, p) != null ? G.tech[G.oath(session.game, p)][0] + ' · ' : '') +
            G.tech.filter((t, k) => G.has(session.game, p, k)).length +
            (G.tech.filter((t, k) => G.has(session.game, p, k)).length === 1
              ? ' discovery'
              : ' discoveries') +
            '</small></div>'
        )
        .join('') +
      '</details>' +
      btn('close', 'See the map', 'wide')
  )
}
function score() {
  if (session.game.reason === 'noHumans')
    return show(
      'score',
      'The last human capital fell',
      '<p>Only computer players remain. The match ends here.</p>' +
        Compass.board(session.room?.report?.table) +
        btn('close', 'Final map', 'wide main')
    )
  if (over() && session.game.style === 'dominion') return reign()
  if (G.wake(session.game)) return wakeScore()
  if (session.game.style === 'dominion') {
    const known = session.game.sides.flatMap((h, p) => {
      if (!knownSide(p)) return []
      const i = session.world.homes[p],
        report = session.game.sides[session.player].reports[i],
        visible = watching() || G.sight(session.game, session.player).has(i)
      const tag =
        visible && G.town(session.game, i)
          ? G.town(session.game, i).wall + ' wall'
          : report
            ? 'Last seen'
            : 'Uncharted'
      const row = banner(p) + '<b>' + tag + '</b>'
      return [report || visible ? btn('focus:' + i, row, 'row') : '<div class="row">' + row + '</div>']
    })
    const capital = G.town(session.game, session.world.homes[session.player]),
      firstTown = G.chartered(session.game, session.player),
      vow = G.oath(session.game, session.player)
    const need = Math.max(0, 3 - capital.grow)
    const target = session.signal?.kind === 'flag' ? G.town(session.game, session.signal.i) : null
    const n = target
      ? army().filter((u) => G.melee(G.kind(session.game, u)) && session.world.dist(u.at, target.at) === 1)
          .length
      : 0
    const brief = !canAct()
      ? ''
      : session.signal?.kind === 'sword'
        ? btn('focus:' + session.signal.i, ic('sword', 20) + session.signal.desc, 'wide attack')
        : target
          ? btn(
              'focus:' + session.signal.i,
              ic('flag', 18) +
                target.name +
                ' · ' +
                (n >= 2 ? 'Paired attack +2' : n === 1 ? 'Bring a second melee unit' : 'Scout the walls'),
              'wide main'
            )
          : !firstTown
            ? btn(
                (planning && session.room ? 'guide:town:' : 'town:') + capital.at,
                (planning && session.room ? 'Find growth for ' : 'Show ') +
                  capital.name +
                  ' · ' +
                  need +
                  ' growth to Town',
                'wide main'
              )
            : vow == null
              ? btn('pledges', 'Compare 4 traditions', 'wide main')
              : ''
    return show(
      'score',
      'Last capital standing',
      '<p>' +
        objective() +
        '</p><p>' +
        capital.name +
        ' · your capital has ' +
        capital.wall +
        ' of ' +
        G.maxwall(capital) +
        ' wall points. A rival who captures it eliminates you.</p>' +
        brief +
        (target || session.signal?.kind === 'sword' ? '' : scoutLink()) +
        '<p class="caption">' +
        (!firstTown
          ? 'Take a new kind of wild resource near home for 2 growth. '
          : target
            ? 'Station two melee troops beside the same wall for +2 damage each. '
            : '') +
        (!firstTown ? '' : terrainAdvice()) +
        '</p><h3>Known capitals</h3>' +
        known.join('') +
        '<details class="moreRules"><summary>Sunstone fire · round ' +
        G.fireAt(session.game) +
        '</summary><p>Hold a stone for two round ends. It strikes a visible rival capital within 3 tiles of your troops for up to 3 wall damage.</p>' +
        session.world.stones
          .map((i, j) => btn('focus:' + i, 'Sunstone ' + (j + 1) + ' · ' + charge(i), 'wide'))
          .join('') +
        '</details>' +
        btn('guide', 'How to play', 'wide')
    )
  }
  const done = over(),
    rank = session.game.sides
      .map((h, p) => ({ ...G.tally(session.game, p), p }))
      .filter((r) => knownSide(r.p))
      .sort((a, b) => b.total - a.total),
    winner = session.game.winner
  const title = done
    ? {
        crown:
          folk(Math.max(0, winner))[0] +
          ' held through rounds ' +
          (session.game.round - 1) +
          ' and ' +
          session.game.round +
          '. ' +
          (rank[0].total > G.points(session.game, winner)
            ? 'A higher score without both holds cannot win the crown.'
            : 'Only completed holds qualify.'),
        conquest: session.game.style === 'dominion' ? 'One capital remains.' : 'One realm remains.',
        time: winner < 0 ? 'Tied for highest renown at the deadline.' : 'Highest renown at the deadline.',
        exile: 'Your last settlement fell.',
      }[session.game.reason]
    : objective()
  const details = rank
    .map((r) => {
      const cap = G.town(session.game, session.world.homes[r.p]),
        status = session.game.sides[r.p].dead
          ? 'Eliminated'
          : session.game.style === 'dominion'
            ? 'Capital wall ' +
              wallReport(r.p) +
              ' · ' +
              r.rocks +
              ' stones' +
              (r.p !== session.player &&
              session.game.sides[session.player].seen[cap.at] &&
              G.invade(session.game, session.player, cap.at)
                ? ' · In range'
                : '')
            : session.game.style === 'season'
              ? 'Ranked by renown'
              : done && session.game.reason === 'crown'
                ? r.eligible
                  ? r.held === 2
                    ? 'Completed · 2/2'
                    : 'First hold · 1/2'
                  : 'Did not qualify'
                : holdTitle(r)
      return `<div class="standing"><div>${banner(r.p)}<b>${ic('crown', 18)} ${r.total}${session.game.style === 'crown' ? '/' + session.world.goal : ''}</b></div><strong>${status}</strong><small>Settlements ${r.settlements} · Ports ${r.ports} · Stones ${r.rocks * 3} · Rival capitals ${r.capitals * 2}</small></div>`
    })
    .join('')
  show(
    'score',
    done ? gameTitle() : formatNames[session.game.style],
    `<div class="caption">Round ${session.game.round}${session.game.style !== 'dominion' ? ' / ' + session.game.limit : ''} · Map ${session.game.seed}</div><p><b>${title}</b></p>` +
      (session.game.style === 'dominion' && !done
        ? '<p class="caption">' +
          muster() +
          '. ' +
          (G.harvest(session.game, session.player)
            ? 'Free towns replenishes recruits each turn.'
            : 'One new recruit every two rounds through round ' +
              session.world.limit +
              ', then every three.') +
          ' A final Steward is always free.</p>'
        : '') +
      (done ? watchOption(session, btn) : '') +
      (done && !session.room && !session.defeatWatch
        ? btn('repeat', 'Rematch', canContinue(session.game, session.room) ? 'wide' : 'wide main') +
          btn('new', 'New world', 'wide')
        : '') +
      details +
      (session.game.style === 'dominion' && publicShots().length
        ? '<h3>Last bombardment</h3>' +
          publicShots()
            .map(
              ([i, p, j, n]) =>
                '<p>Stone ' +
                (session.world.stones.indexOf(i) + 1) +
                ' · ' +
                folk(p)[0] +
                ' hit ' +
                G.town(session.game, j).name +
                (n ? ' for ' + n + '.' : ' but lacked nearby troops.') +
                '</p>'
            )
            .join('')
        : '') +
      (session.game.style === 'dominion'
        ? session.world.stones
            .map((i, j) => btn('focus:' + i, 'Sunstone ' + (j + 1) + ' · ' + charge(i), 'wide'))
            .join('')
        : '') +
      '<p class="caption">Hamlet 1 · Town 2 · City 4 · Beacon 6<br>Port +1 · Sunstone +3 · Rival capital +2</p><p class="caption">Guards, Riders, Pikes and Runners take the last wall point. A realm without settlements falls.</p>' +
      btn('close', 'See the coast', 'wide')
  )
}

export { score }
