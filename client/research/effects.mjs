import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { costText } from '../ui/components.mjs'
import { active } from '../runtime/selectors.mjs'
import { portPrice } from '../navy/ports.mjs'
import { portYield } from '../navy/yield.mjs'

// Each choice has a short purpose, an instruction and optional rule details.
// Names, prices, restrictions and map routes still come from the current campaign.
const purpose = [
  'Build a port',
  'Get Ore every turn',
  'Grow Food every turn',
  'Get Logs and ride farther',
  'Fish after sailing',
  'Cross mountains',
  'Start towns for less',
  'Shoot from a distance',
  'Sail farther',
  'Break walls faster',
  'Grow more Food',
  'Shoot farther and get more Logs',
  'See farther at sea',
  'Help troops from sea',
  'Get more Food per field',
  'Sink ships with Bows',
  'Act after landing',
  'Train stronger Guards',
  'Start with larger towns',
  'Hunt lone enemies',
  'Hit nearby enemies too',
  'Move and fight together',
  'Get recruits faster',
  'Move and shoot farther',
  'Launch a warship',
  'Stop fast attackers',
  'Get Food on open land',
  'See farther with Runners',
  'Earn supplies at sea',
  'Attack walls from afar',
  'Learn faster',
  'Train a healer',
  'Land and fight',
  'Protect an open tile',
  'Build a healing gate',
  'Fight from hills',
  'Fire farther inland',
  'Move and shoot',
  'Make room for troops',
  'Help a Bow hit harder',
]
const quickChange = [
  'Build ports',
  'Mine Ore',
  '+1 Food / farm',
  'Ride 2 → 3 tiles',
  'Fish by boat',
  'Cross peaks',
  'Settle for less',
  'Train Bows',
  'Sail 3 → 5 tiles',
  'Break walls',
  'Upgrade farms',
  'Bow range 3',
  'See farther',
  'Hit walls +2',
  '+1 per mill',
  'Burn ships',
  'Land and act',
  'Guard +1 XP',
  'Free first field',
  'Hunt lone foes',
  'Hit a group',
  'Move and fight',
  'More recruits',
  'Shoot after step',
  'Launch a Galley',
  'Stop Riders',
  '+2 Food',
  'Run 2 + hit',
  'Loot ships',
  'Break walls',
  '+1 Insight',
  'Train Banners',
  'Land and act',
  '+2 beds',
  'Heal nearby',
  'Cross hills',
  'Fire inland',
  'Move and fire',
  '+2 beds / City',
  'Help Bows',
]
const questions = [
  ['Food', [2, 10, 14, 26, 4, 8, 18]],
  ['Logs', [3, 11, 6, 28, 38]],
  ['Explore', [3, 5, 27, 12, 35, 19]],
  ['Heal', [31]],
  ['Defend', [25, 7, 31, 33, 34, 39, 21]],
  ['Attack', [7, 9, 29, 37, 15, 13, 17, 19, 20, 23, 24, 32, 35, 36, 39]],
  ['Ships', [0, 4, 8, 12, 16, 20, 24, 28, 32, 36]],
  ['Towns', [2, 6, 18, 22, 26, 30, 33, 34, 38]],
  ['Ore', [1, 9]],
  ['Train', [...new Set(G.unlock.filter((k) => k != null))]],
]
function discoveryBenefit(j, future) {
  const cl = G.clan(session.game, session.player),
    war = session.game.style === 'dominion',
    fee = 2 - Number(session.game.bonus[session.player] === 2)
  const site = (k) => G.rate(session.game, session.player, k, 2),
    fare = (g) =>
      costText({ cost: G.fare(g, session.player, active()?.p === session.player ? active() : null) })
  const next = fare(future),
    now = fare(session.game)
  const project = G.projects.find((y) => y[1] === j)
  const onLand = project
    ? 'Build on open ground near town. Pay ' +
      costText({ cost: project[2] }) +
      '. Adds ' +
      project[3] +
      ' growth.'
    : ''
  const lines = [
    [
      'Step onto shallow water near town. Build a port for ' + portPrice() + '.',
      'Use a free shoal within 2 tiles of a settlement with no port. The builder becomes a Cutter. The port adds up to 1 growth and sends ' +
        portYield() +
        '.',
    ],
    [
      'Build a mine on a peak or a quarry on a hill. Pay ' + fee + ' Logs for 1 Ore each turn.',
      (cl === 1 ? 'Your crews can already climb peaks.' : 'Learn Passes to climb peaks.') +
        (war && cl === 1 ? ' Each town’s first working mine or quarry adds 1 Insight per turn.' : ''),
    ],
    [
      'Farm a meadow or build a fruit stand in an orchard. ' +
        (G.has(session.game, session.player, 18) ? 'First field free, then ' : '') +
        fee +
        ' Logs → 1 Food each turn.',
      'Move onto the tile near town and choose Build. Pay once. Food starts next turn, even if the builder leaves.',
    ],
    [
      'Riders move 2 → 3 tiles. In a grove, spend ' + fee + ' Food on a Timber yard for 1 Log per turn.',
      'Riders can pass through groves. Build near town. Logs arrive from next turn.' +
        (cl === 3 && war ? ' Each town’s first working Timber yard also sends 1 Food each turn.' : ''),
    ],
    [
      'Stop a ship on an unused shoal after a long move. You can still take Food.',
      'Or pay ' +
        fee +
        ' Logs to build a fish rack for 1 Food per turn. A crew that has sailed before can board again by stepping into empty water away from ports.',
    ],
    [
      'Guards move 1 → 2 tiles. ' +
        (cl === 1 ? 'Your crews already climb peaks.' : 'Climb a peak to see 1 tile farther.'),
      cl === 1 && war
        ? 'Guards and Pikes can cross a peak or hill on a two-step move and still act.'
        : 'Use a ready land crew. A mountain can block shots.',
    ],
    [
      'Stewards move 1 → 2 tiles. ' +
        (next !== now
          ? 'Settle for ' + next + ' instead of ' + now + '.'
          : 'Next settlement costs ' + next + '.'),
      war
        ? 'A working farm or fruit stand saves its town 1 Log per land soldier.'
        : 'Choose a Steward or a close fighter on an empty village to settle.',
    ],
    [
      'Train a Bow. Shoot up to 2 tiles away. Hit Guards for 2 extra damage.',
      'A Bow can move 2 tiles or move 1 and shoot. Check Train in a town for the local price.',
    ],
    [
      'Cutters move 3 → 5 tiles and hit for 1 more. Fish racks can become smokehouses.',
      'Upgrade a fish rack to send 2 Food per turn.',
    ],
    [
      'Guards deal 3 more damage to walls if they stand still or have help.',
      'Bring another soldier beside the Guard or support it with a ship. Guards also hit troops outside groves, peaks and hills for 1 more. Upgrade a mine or quarry to a foundry for ' +
        site(2) +
        ' Ore each turn.',
    ],
    [
      'Farms and fruit stands can send 1 → ' + site(0) + ' Food per turn.',
      'Move a crew to a farm to build a windmill, or to a fruit stand to build a press.',
    ],
    [
      'Bows shoot 2 → 3 tiles if they stay still. Upgrade a yard to get ' + site(1) + ' Logs per turn.',
      'Move onto a Timber yard to build a sawmill. Night hunt lets a Bow keep the longer shot after a step.',
    ],
    ['Ships see at least 6 tiles away.', 'With Tidebound, they see 1 tile farther.'],
    [
      'Hit a wall for 2 extra damage with help from a ship.',
      'Move a friendly ship within 2 tiles of the target. Attack the wall with a close fighter.',
    ],
    [
      'Each working windmill or press sends 1 extra Food per turn.',
      'This also helps the ones you already built.',
    ],
    ['Bows hit ships for 2 more damage.', 'A ship with an Armoured hull blocks this bonus.'],
    ['Move 2 tiles from water onto land and still act. Ships see 1 tile farther.', 'Galleys stay at sea.'],
    [
      'New Guards trained on land start with 1 battle point.',
      'Guards and Pikes heal up to 2 health when they defeat a soldier next to a friendly crew.',
    ],
    [
      'New settlements start as Towns with 3 growth. The first field in each town is free.',
      'A first farm or fruit stand in a new settlement also adds 1 recruit if there is room.',
    ],
    [
      'Riders can act after 2 steps. Riders and Runners hit lone targets for 2 more.',
      'A lone target has no friend beside it. Bows fire from groves or peaks for 2 more. Runners can pass enemies. With Nets, Riders and Runners can board from shore.',
    ],
    [
      'Ship attacks hurt enemies next to the target too.',
      'Each visible enemy beside the target loses 1 health, or 2 against a Stormship. This extra hit leaves at least 1 health.',
    ],
    [
      'Guards can move 2 tiles and still act if they finish beside a friend.',
      'Turning a Guard into a Bastion now costs no Ore.',
    ],
    [
      'Get 1 recruit each turn while you have a working windmill or press.',
      'A Steward can become a Tidewright for just 1 Ore.',
    ],
    [
      'Bows shoot 3 tiles even after a step.',
      'A Sunbow costs no Ore to train and hits nearby enemies for 2 extra damage, leaving at least 1 health.',
    ],
    [
      'Launch a Galley from a port. It fires up to 3 tiles away.',
      'Hit ships and walls for 2 more damage. Sail next to a rival port to stop deliveries. A Galley cannot land.',
    ],
    [
      'Train a Pike. Deal 3 extra damage to Riders and Runners.',
      'A Pike on a peak or hill also takes 1 less damage from a Guard.',
    ],
    ['Build a cistern for 2 Food each turn.', onLand],
    [
      'Train a Runner. See 4 tiles away and attack after 2 steps.',
      'Run through groves. Hit Bows and Throwers for 2 more damage.',
    ],
    ['Sink a rival ship with your ship to earn 3 Logs and 2 Insight.', 'The last hit earns the reward.'],
    [
      'Train a Thrower. Stay still and fire at a wall from up to 3 tiles away.',
      'A normal shot deals 6 wall damage. Bring a close fighter to take the last point.',
    ],
    [
      'Build a sky court. Gain 1 Insight each turn and cut the cost of research.',
      'Each court removes 1 Insight from the extra cost of having several towns. ' + onLand,
    ],
    [
      'Train a Banner. At round end, it heals adjacent allies by up to 2 HP.',
      'Tap Heal to find wounded allies. A Banner cannot take a town.',
    ],
    [
      'Move 2 tiles from water onto land and still act.',
      'Close fighters deal 2 more wall damage if a friendly Galley is within 2 tiles of that wall.',
    ],
    [
      'Build a redoubt. Make room for 2 more crews and protect the tile.',
      'A crew here takes 2 less damage. ' + onLand,
    ],
    [
      'Build a Sun Gate. It makes room for 2 more crews and heals nearby friends.',
      'Once per realm. Friends within 2 tiles heal up to 2 health each turn. ' + onLand,
    ],
    [
      'Runners cross hills and peaks without stopping. Attack from either for 2 more damage.',
      'You still need an open path.',
    ],
    [
      'A Galley can fire inland and shoot 3 → 4 tiles if it stays still.',
      'Cutters also hit ships for 1 more damage. Peaks can block a shot.',
    ],
    ['Throwers can move 1 tile and fire.', 'Pikes hit for 1 more damage when beside a friendly crew.'],
    ['Each City or Beacon has room for 2 more crews.', 'Starting a settlement costs 1 less Log.'],
    [
      'Bows deal 2 more damage if a friend stands beside the target.',
      'Move another crew next to the enemy before the Bow fires. A temporary town watch does not count.',
    ],
  ]
  const [change, how] = lines[j] || [G.tech[j][3], 'Check the connected discoveries for unlocks.']
  return { change, how }
}

export { discoveryBenefit, purpose, questions, quickChange }
