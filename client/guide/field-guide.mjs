import { G, S, planning } from '../runtime/core.mjs'
import { trainingRule } from '../settlements/benefits.mjs'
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
function topic(title, body) {
  return '<details class="moreRules"><summary>' + title + '</summary><p>' + body + '</p></details>'
}
function guide() {
  if (session.game.style === 'dominion')
    return show(
      'guide',
      'How to play',
      '<p>' +
        objective() +
        '</p>' +
        (planning
          ? '<h3>Plan together</h3>' + PlanDesk.rules()
          : '<p>Select one crew, then tap a tile. A gold mark means a job waits there this turn. A green foot means you can still act. A number means move only. Tap an enemy in range to preview a strike. Rivals wait for you to end your turn.</p>') +
        btn('legend', 'Read the map symbols', 'wide main') +
        topic(
          'Where should I start?',
          S.lands[session.game.land] +
            ' · ' +
            terrainAdvice() +
            '</p><p>' +
            folk(session.player)[0] +
            ' · ' +
            benefit(G.clan(session.game, session.player), session.game.style)
        ) +
        topic(
          'Gather once or build?',
          'Take supplies to spend now. Or bring a crew onto a meadow near home and build a farm with Sowing. Food arrives every turn, even after the crew leaves. An enemy standing there stops the delivery. Caravans saves 1 Log per land soldier in a town with working crops.'
        ) +
        topic(
          'How do I grow a town?',
          'Take a new kind of resource near home for 2 growth. At 3 growth your hamlet becomes a Town. Pick one tradition in Research. At 7 growth, move a crew into your City to choose a Citadel or Academy. Tap a town name for its buildings and next milestone.'
        ) +
        topic(
          'Training, beds and replacements',
          'Everyone starts with 3 shared beds plus 1 in the capital. A regular crew uses one bed. Grow a town or build a port for more beds. Recruits are people ready to train. You can train in several towns this turn. Each usually trains once. Recruits and beds are shared across towns. A new crew acts next round. After heavy losses, open “How do I train more crews?” for replacement rules.' +
            (session.game.musterRule === 1
              ? '</p>' + trainingRule() + '<p>Emergency hires without a recruit still cost 2 extra Food.'
              : '') +
            (session.game.reliefRule === 1
              ? '</p><p>Enemies beside a town stop normal training. A crew on the gate shields the wall. Once per game, if your capital is under siege and empty, choose Defend gate in Towns to hire a Guard. You need a free bed, an unused capital and a replacement from losing two crews or your last crew. You have two turns after the loss.'
              : '')
        ) +
        topic(
          'Research and evolution',
          'Open Research and scroll the tree, or tap Goals to find a skill by what it does. Choose a discovery to see its cost and path. Pin it or spend Insight to learn it. You can learn one per round. Tap a crew’s name to compare evolutions. When you have the discoveries and supplies, Evolve appears on the crew.'
        ) +
        topic(
          'Exploring and moving together',
          'Move a crew to reveal nearby tiles. Open Map → Explore the fog to compare moves that reveal new ground. A long trip usually uses your action. Rivals beyond your sight stay hidden. When several crews can reach toward an explored tile, preview the march. Only confirm if you want the listed crews to move.'
        ) +
        topic(
          'Ports and landings',
          portRules() +
            '</p><p>Choose a Cutter near land and tap Choose landing. A one-step landing saves an action. Tidebound or Landing craft can extend this to two. A Galley cannot land.'
        ) +
        topic('Roads and towers', roadHelp + '</p><p>' + watchHelp) +
        topic(
          'Raids and town watch',
          'When a site is threatened, inspect it from Towns. A local watch costs 2 Food, 1 Log and the settlement’s training turn. It moves up to two land tiles, can strike once near a site and goes home at turn end.'
        ) +
        topic(
          'Attacks and sieges',
          'HP is a crew’s health. A shield shows wall strength. Two close fighters beside the same enemy wall each hit it for 2 more. A ship needs a coastal target unless it’s a Galley with Long guns. From round ' +
            G.fireAt(session.game) +
            ', hold a Sunstone for two round ends to help break a visible rival capital near your troops.'
        ) +
        topic(
          G.legacies[G.clan(session.game, session.player)][0] + ' · City benefit',
          'At 7 growth keep a working ' +
            G.legacies[G.clan(session.game, session.player)][1].toLowerCase() +
            ' here. ' +
            G.legacies[G.clan(session.game, session.player)][2]
        ) +
        btn('goal', 'Check capitals', 'wide')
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
