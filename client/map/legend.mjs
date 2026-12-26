import { G, ic, planning } from '../runtime/core.mjs'
import { rivalXp } from '../combat/spoils.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, pic } from '../ui/components.mjs'
import { active } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { roadHelp, watchHelp } from '../settlements/benefits.mjs'
import { portPrice } from '../navy/ports.mjs'
import { portYield } from '../navy/yield.mjs'
import { battleLedger } from '../combat/ledger.mjs'

function legend() {
  show(
    'legend',
    'Read the coast',
    btn(
      'routeToggle',
      session.previewMoves ? 'Return to one-tap moves' : 'Use two taps to move',
      'wide main',
      'aria-pressed="' + session.previewMoves + '"'
    ) +
      '<p>Each crew moves once. Marks show moves. Tap Attack to see enemies in range. Pick one to check damage, then Strike once. A Banner heals nearby allies at round end. Plan healing shows who benefits. Other crews do not attack automatically. With two taps on, tap a tile to mark it, then tap it again to move. Keyboard users can press Shift + Enter on a tile.</p>' +
      `<div class="keyList">
 <div>${ic('foot')}<span><b>Foot · move, then act</b><br>This crew keeps its action. Nothing to do on that tile yet. Hold it to see your route.</span></div>
 <div><b class="jobMark">${ic('wood')}+2</b><span><b>Gold · a job waits there</b><br>Move there and do it this turn. The picture names the job: gather, settle, attack, build or take a light.</span></div>
 <div><b class="stopMark">2</b><span><b>Number · move only</b><br>The walk uses the whole turn. The number counts steps. A flag beside it means settle next turn. Fog can hide nearby rivals.</span></div>
 ${session.game.charters ? '<div>' + ic('anchor') + '<span><b>Gold anchor</b> · a mast anchor marks an available port upgrade. Sail two steps from a Pilot station and gather on landing. An enemy next to the beach blocks the bonus.</span></div>' : ''}
 <div>${ic('anchor')}<span><b>Port site</b> · move a ready crew onto a free shoal. While wading, choose Build port for ${portPrice()}. ${portYield()}.</span></div>
 <div>${pic('trade0')}<span><b>Working land</b> · dark tunnels mark mines, stepped stone marks quarries. Select a town to see its sites. ${session.game.style === 'dominion' ? '' : 'Paths show deliveries.'}</span></div>
 ${session.game.style === 'dominion' ? '<div>' + ic('map') + '<span><b>Roads at 3 growth</b><br>' + roadHelp + '</span></div><div>' + ic('guard') + '<span><b>Tower</b><br>' + watchHelp + '</span></div>' : ''}
 <div>${ic('next')}<span><b>Ready</b> · check marks mean spent. A clock marks a new recruit.</span></div>
 <div>${ic('star')}<span><b>Stars</b> · a filled star is a promotion earned. A hollow star means one is ready to choose on that crew’s own turn.</span></div>
 <div>${ic('sword')}<span><b>Target</b> · preview damage, then tap the target’s name for combat details.</span></div>
 <div>${ic('guard')}<span><b>Rival shield</b> · a broken line means the location is outside current sight. No unseen troops are marked.</span></div>
 ${
   G.wake(session.game)
     ? '<div>' +
       ic('star') +
       '<span><b>Light</b> · tap the compass for a course. A sword on a light means occupied by a rival. The shield by your score counts a known rival’s lights.</span></div><div>' +
       ic('crown') +
       '<span><b>Crowned City</b> · at 7 growth stand inside and choose Academy or Citadel. Keep one and three lights at two dusks to win.</span></div>'
     : `<div>${ic('stone')}<span><b>Compass</b> · tap to jump. A sword warns of a visible threat within three of home or a town. A flag points to a charted capital, an anchor to a visible port site. A diamond points to a Sunstone. Distances count hexes from your selection. Routes can take longer.</span></div>
 ${session.game.style === 'dominion' ? '<div>' + ic('guard') + '<span><b>Capitals</b> · scouts reveal their position. Ships soften walls. A Rider, Guard, Pike or Runner takes the capital.</span></div>' : session.game.style === 'crown' ? '<div>' + ic('crown') + '<span><b>Hold markers</b> · gold means eligible, green means a round counted.</span></div>' : ''}`
 }</div>` +
      btn('chart', 'Open chart', 'wide main') +
      btn('grid', v.grid ? 'Hide terrain grid' : 'Show terrain grid', 'wide')
  )
}
function battleInfo() {
  const a = v.aim
  if (!a) return
  const u = active(),
    e = G.unit(session.game, a.j),
    guard = G.kind(session.game, u) === 1
  const extra = (a.splash || [])
    .map((i) => {
      const other = G.unit(session.game, i)
      return (
        '<div class="row"><b>' +
        G.title(session.game, other) +
        ' · burst</b><strong>' +
        other.hp +
        ' → ' +
        Math.max(1, other.hp - a.splashPower) +
        ' HP</strong></div>'
      )
    })
    .join('')
  const xp = a.wall ? 0 : a.kill ? 2 : 1
  show(
    'forecast',
    'Strike forecast',
    `${planning ? '<p>Estimate only. A moving target can escape. If it attacks you too, you take its strike instead of retaliation.</p>' : ''}<p>Your strike deals <b>${a.hit}</b> ${a.wall ? 'wall damage' : 'damage'}. ${a.back ? 'They hit back. You lose ' + a.back + ' health.' : 'They cannot hit back.'}</p><div class="row"><b>Your ${G.title(session.game, u)}</b><strong>${u.hp} → ${a.left} HP</strong></div><div class="row"><b>${e ? G.title(session.game, e) : G.town(session.game, a.j).name}</b><strong>${a.hp0} → ${a.hp0 - a.hit}</strong></div>
 ${extra}${battleLedger(a)}${a.wall && session.game.style === 'dominion' && G.town(session.game, a.j).lvl ? '<p class="caption">' + watchHelp + '</p>' : ''}<p>${a.left === 0 ? 'Your unit will fall.' : a.kill && a.wall ? 'You capture the settlement and advance.' + (session.game.musterRule === 1 ? ' The town, its sites and its port now count toward your army’s normal training price.' : '') : a.advance ? 'You advance onto the tile.' : 'You stay here.'}</p>
 <p>${a.wall ? 'Riders, Guards, Pikes and Runners can take the town. A Guard charging two steps needs support.' : !a.left ? 'Your crew won’t survive to earn a promotion.' : '+' + xp + ' battle XP' + (u.rank < 2 && u.xp + xp >= 2 ? ' · promotion available' : '')}</p>${a.wall ? '' : rivalXp(a, e)}` +
      btn('close', 'Back to target', 'wide main')
  )
}

export { battleInfo, legend }
