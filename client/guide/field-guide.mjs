import { G, S, planning } from '../runtime/core.mjs'
import { PlanDesk } from '../online/review.mjs'
import { session } from '../runtime/session.mjs'
import { btn, folk } from '../ui/components.mjs'
import { over } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { roadHelp, watchHelp } from '../settlements/benefits.mjs'
import { knownSide } from '../objectives/progress.mjs'
import { towerHelp } from '../objectives/lights.mjs'
import { portRules } from '../navy/ports.mjs'
import { benefit } from '../setup/opening.mjs'
import { formatNames } from '../setup/preset.mjs'
import { watching } from '../runtime/mode.mjs'
import { objective } from '../objectives/rules.mjs'

function terrainAdvice() {
  return [
    'The river cuts across the map. A port lets you cross, but a Galley can stop your trade. Keep a land route open.',
    'The capitals sit back from the water. Cross the ridges with Passes and bring two close fighters to the wall.',
    'Launch a Cutter to carry a Guard. Its first job is to find an open beach. A Galley can cover the landing but cannot land.',
    'Take an inland village before the other side does. A farm and Caravans make it cheaper to train troops close to the front.',
    'A Runner can slip past a defended crossing with Wildpaths. A Galley can shut a port from the next water tile.',
  ][session.game.land]
}
function guide() {
  if (session.game.style === 'dominion')
    return show(
      'guide',
      'How to win',
      '<h3>' +
        S.lands[session.game.land] +
        ' · ' +
        folk(session.player)[0] +
        '</h3><p>' +
        objective() +
        '</p><p>' +
        terrainAdvice() +
        '</p><p>' +
        benefit(G.clan(session.game, session.player), session.game.style) +
        '</p>' +
        (planning
          ? '<h3>Plan together</h3>' + PlanDesk.rules()
          : '<h3>Whose turn is it?</h3><p>Move your crews one at a time. A footprint keeps one action. Work here or attack once. Your rivals wait for End turn. They play in order, then your supplies arrive.</p>') +
        '<h3>What do the numbers mean?</h3><p>Health (HP) belongs to a crew. A shield shows a town’s wall. Beds tell you how many crews you can have. Recruits are people ready to train. Insight pays for research.</p><h3>Roads and towers</h3><p>' +
        roadHelp +
        '</p><p>' +
        watchHelp +
        '</p><h3>' +
        G.legacies[G.clan(session.game, session.player)][0] +
        '</h3><p>At 7 growth, keep a working ' +
        G.legacies[G.clan(session.game, session.player)][1].toLowerCase() +
        ' here. ' +
        G.legacies[G.clan(session.game, session.player)][2] +
        ' Check Growth in any settlement.</p>' +
        '<h3>Your first town</h3><p>Move onto a new resource and gather. A new kind gives 2 growth. At 3 growth your hamlet becomes a Town. Choose one tradition in Research.</p>' +
        '<h3>Food now or a farm?</h3><p>Take food once, or learn Sowing and build a farm on a meadow. Walk away and it still pays. Caravans saves 1 log per land soldier in a town with crops. An enemy standing on the farm stops both benefits.</p>' +
        '<h3>When a post goes quiet</h3><p>Tap Posts if a delivery fails or you spot a raider beside a site. Spend 2 Food, 1 Log and the settlement’s training turn to call a local watch. It can move two steps on land, then strike once near a post. It goes home at turn end. A strong garrison still matters.</p>' +
        '<h3>After a battle</h3><p>Tap Towns to check beds, recruits and training orders. Lose at least two crews in a turn cycle and the next two turns let you replace them. When recruits run out, pay 2 extra Food per replacement. Cities and Beacons can train twice. Lose two ships and one City port can launch an extra Cutter this turn for 1 more Log if clear water is available.</p>' +
        '<h3>Win the siege</h3><p>Two close fighters beside the same town each hit its walls for 2 more. A ship needs a coastal target unless it’s a Galley with Long guns. Hold a Sunstone for two round ends from round ' +
        G.fireAt(session.game) +
        ' to help break a visible capital within 3 tiles of your units.</p>' +
        '<h3>Find a coast</h3><p>Open Map, then Scout routes. Compare how much new ground each move uncovers. A longer trip can cost the crew its action. Rivals in the fog stay hidden until you arrive.</p>' +
        (session.game.count < 3 || session.game.settings?.options?.crewSearch
          ? ''
          : '<h3>Optional survey kite</h3><p>Once a capital falls, or in round ' +
            Math.ceil(session.world.limit * 0.75) +
            ' if sooner, choose a ready crew, open the objective and tap Scout by kite. Two logs and its action buy a view into the fog or a faster march through familiar land. You can launch again three rounds later.</p>') +
        '<h3>Build your first port</h3><p>' +
        portRules() +
        '</p><h3>Bring the fleet ashore</h3><p>Choose a Cutter near land and tap Beaches. Compare cover, enemy reach and any strike you could make. A one-step landing saves your action. Tidebound or Landing craft extends that to two. A Galley can support the attack with Landing craft but cannot take the final wall point.</p>' +
        '<h3>Give fewer orders</h3><p>Select an explored tile, preview the march, then confirm Move. Tap Ready next turn to continue. Gather nearby sends free Stewards to local resources. Check the group before moving. Tap a unit’s name to put it on watch.</p>' +
        '<h3>Pick a goal</h3><p>Upgrades shows what a unit needs. Evolve appears when you can upgrade. Tap a lock to find the right discovery. Pin a goal to return to it whenever you open Research.</p>' +
        btn('legend', 'Map key', 'wide main') +
        btn('goal', 'Capitals', 'wide')
    )

  if (G.wake(session.game))
    return show(
      'guide',
      'Starwake',
      '<h3>' +
        folk(session.player)[0] +
        '</h3><p>' +
        folk(session.player)[1] +
        ' ' +
        benefit(G.clan(session.game, session.player), session.game.style) +
        '</p><p>The flood erased the roads. Light the old towers to bring the skyfleet home.</p><h3>Two jobs</h3><p>Gather and build on fresh ground near home. At 7 growth, stand in the City to choose a perk. Send another crew to sea. ' +
        (G.has(session.game, session.player, 0) ? 'Use Sails' : 'Learn Sails') +
        ' to reach a shoal. Build a port, then board there or train a Cutter.</p><p>' +
        objective() +
        '</p>' +
        towerHelp() +
        btn('legend', 'Read the map', 'wide')
    )
  show(
    'guide',
    formatNames[session.game.style],
    '<p><b>' +
      objective() +
      '</b></p><h3>' +
      folk(session.player)[0] +
      '</h3><p>' +
      benefit(G.clan(session.game, session.player), session.game.style) +
      '</p><h3>Earn renown</h3><p>Hamlet 1 · Town 2 · City 4 · Beacon 6. Each port adds 1 and each occupied Sunstone adds 3. An enemy capital adds 2.</p><h3>Build a supply line</h3><p>Move a crew onto a resource near home. Gather now or build to receive supplies each turn. Taking a new kind of resource helps grow the town. At 7 growth, choose a City perk inside town.</p>' +
      btn('goal', 'See standings', 'wide main') +
      btn('legend', 'Movement and map key', 'wide')
  )
}
function charge(i) {
  const owner = session.game.fires[i]

  if (!over() && !watching() && !G.sight(session.game, session.player).has(i)) return 'Out of sight'
  if (session.game.style === 'dominion' && owner != null && knownSide(owner))
    return folk(owner)[0] + ' · charged last round'
  const u = G.unit(session.game, i)
  return u ? folk(u.p)[0] : 'Unoccupied'
}

export { charge, guide, terrainAdvice }
