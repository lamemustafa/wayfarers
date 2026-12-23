import { G, ic } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { folk } from '../ui/components.mjs'
import { over } from '../runtime/selectors.mjs'
import { gameTitle } from '../ui/notifications.mjs'
import { holdTitle, liveRival, progress } from './progress.mjs'
import { hotSide, wakeGoal } from './lights.mjs'

function raceBar() {
  if (G.wake(session.game)) return wakeGoal()
  if (session.game.style === 'dominion') {
    const home = G.town(session.game, session.world.homes[session.player]),
      found = Object.values(session.game.sides[session.player].reports).some(
        (t) => t.p === t.home && t.home >= 0 && t.p !== session.player && !session.game.sides[t.p].dead
      )
    if (over())
      return (
        '<span class="raceLine">Round ' +
        session.game.round +
        ' · Final map</span><span class="raceHint">' +
        (home.p !== session.player
          ? home.name + ' fell'
          : session.game.winner < 0
            ? 'Draw'
            : folk(session.game.winner)[0] + ' won') +
        '</span>'
      )
    const hint = G.siege(session.game, home)
      ? 'Defend your capital'
      : found
        ? 'Take rival capitals'
        : !G.chartered(session.game, session.player)
          ? 'Grow a Town · ' + home.grow + '/3'
          : G.oath(session.game, session.player) == null
            ? G.choices(session.game, session.player).some(
                (a) => a.v >= 16 && a.v <= 19 && G.afford(session.game, a)
              )
              ? 'Choose a Town bonus'
              : 'View Town bonuses'
            : session.game.count === 2
              ? 'Find the rival capital'
              : 'Find rival capitals'
    return (
      '<span class="raceLine">Round ' +
      session.game.round +
      ' · Capital wall ' +
      home.wall +
      '</span><span class="raceHint">' +
      hint +
      '</span>'
    )
  }
  const a = G.tally(session.game, session.player),
    p = liveRival(),
    r = p != null ? G.tally(session.game, p) : null
  if (session.game.style !== 'crown') {
    return (
      '<span class="raceLine">Round ' +
      session.game.round +
      '/' +
      session.game.limit +
      ' · ' +
      a.total +
      ' renown</span><span class="raceHint">' +
      (r ? 'Rival ' + r.total + ' · Scores' : 'Most renown wins') +
      '</span>'
    )
  }
  const hot = r && r.eligible && r.held,
    done = over()
  const icon = a.capitals ? 'flag' : 'stone',
    n = a.capitals || a.rocks
  const showMe = a.held || a.eligible,
    showR = r && (r.held || r.eligible)
  const msg = done
    ? gameTitle()
    : hot
      ? 'Rival hold 1/2'
      : showMe
        ? holdTitle(a)
        : showR
          ? 'Rival ' + (r.held ? 'at risk' : 'eligible')
          : holdTitle(a)
  return (
    '<span class="raceLine"><small>Turn ' +
    session.game.round +
    '</small><b>' +
    ic('crown', 17) +
    a.total +
    '/' +
    session.world.goal +
    '</b><b>' +
    ic(icon, 16) +
    n +
    '</b>' +
    progress(a) +
    (r
      ? '<span class="bar"></span><b style="color:' +
        folk(p)[3] +
        '">' +
        ic('guard', 16) +
        r.total +
        '</b>' +
        progress(r)
      : '') +
    '</span>' +
    (msg ? '<span class="raceHint ' + (hot ? 'hot' : '') + '">' + msg + '</span>' : '')
  )
}
function threatText() {
  if (G.wake(session.game))
    return hotSide() != null
      ? 'Rival held once. Occupy a light before dusk.'
      : 'A rival can begin a hold this dusk.'
  const p = liveRival()
  if (p == null) return 'Check the crown before ending.'
  const r = G.tally(session.game, p)
  return (
    folk(p)[0] +
    (r.held && r.eligible ? ' held 1/2. Break their claim this round.' : ' can start a hold this round.')
  )
}

export { raceBar, threatText }
