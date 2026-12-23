import { G } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'

const skills = [
  ['Ride, then act', 'Move 2 tiles and still attack, settle or work.'],
  ['Fight at the wall', 'Gain 3 health. Hit walls for 2 more. Hit back for 2 more when attacked up close.'],
  [
    'Hit a group',
    'Deal 1 more damage to your target. Enemies beside it lose 1 health but cannot die from this extra hit.',
  ],
  [
    'Shoot farther',
    'At sea, hit for 1 more damage and shoot up to 3 tiles. This crew keeps the ship upgrade.',
  ],
  ['Build for free', 'Move 1 tile farther. Build basic sites for free. Repair up to 8 wall points.'],
  ['Hit back harder', 'When attacked from the next tile, hit back for 2 more damage.'],
  ['Break walls', 'Deal 2 more damage to walls.'],
  ['Run, then strike', 'Move 3 tiles and still act. Hit troops for 1 more damage.'],
  ['Heal friends', 'Adjacent allies recover up to 4 HP instead of 2 after combat.'],
  ['Sink ships', 'Deal 2 extra damage to ships and walls.'],
  ['Scout ahead', 'See 2 tiles farther. Pass through rough ground on home terrain.'],
  ['Rush a town', 'Move 2 steps and end beside a settlement to keep your action.'],
  ['Shoot from a ridge', 'Stay still on high ground or home terrain to shoot 1 tile farther.'],
  ['Sail, then shoot', 'Sail 2 tiles and still shoot if you stay on water.'],
  ['Grow a town', 'Gather a new kind of resource near town for 1 extra growth.'],
  [
    'Cross hills',
    'Pass through hills and peaks. Move 2 steps onto high ground or home terrain and still act.',
  ],
  ['Move and fire', 'Move 1 tile and still fire. With War train, move 2 and fire.'],
  ['Chase Bows', 'Run past enemies. A Bow cannot hit back when you attack it.'],
  ['Help friends move', 'Land crews next to you move 1 tile farther.'],
  ['Fire over peaks', 'Stay still to shoot over peaks. You still need Long guns to hit inland walls.'],
  ['Avoid a return hit', 'Move before you attack. The enemy soldier cannot hit back.'],
  ['Block shots', 'Take 2 less damage from a distance. In a settlement, take 1 less up close too.'],
  ['Use home terrain', 'Take 2 less damage on home terrain or at a friendly work site.'],
  [
    'Guard the coast',
    'Take 1 less damage from ships. If the attacker sees you, land crews next to you get the same help.',
  ],
  [
    'Fix town walls',
    'Stand inside your damaged settlement. Tap Repair to restore up to 5 wall points for free. Inside, you take 2 less damage.',
  ],
  [
    'Protect friends',
    'Friends beside you take 2 less damage from Riders and Runners if the attacker can see you.',
  ],
  [
    'Fight defenders',
    'Take 2 less damage from Bows. Ignore the ground cover of troops defending a settlement.',
  ],
  [
    'Survive a close hit',
    'At full health, a single attack from the next tile cannot kill you. You keep at least 1 health.',
  ],
  [
    'Block distant shots',
    'If the attacker sees you, friends beside you take 1 less damage from shots fired 2 or more tiles away.',
  ],
  ['Block fire arrows', 'Ignore the Fire arrows bonus. In deep water, take 1 less damage from ships.'],
  ['Raid the shore', 'Move onto shore or home terrain. Attack troops from there for 2 more damage.'],
  [
    'Land and attack',
    'Land after 2 steps and still act. With Landing craft, make it 3. Hit coastal walls for 1 more damage.',
  ],
  ['Hunt ships', 'Hit ships for 2 more damage. Shoot from shore to ignore 1 point of ground cover.'],
  ['Loot a sinking ship', 'Hit damaged ships for 1 more. Sink a ship to earn 2 Logs and 1 Ore.'],
  ['Build cheap ports', 'Build a port for 1 Log or a fish rack for free.'],
  ['Attack ships', 'Hit ships for 3 more damage. They cannot hit back.'],
  ['Fire from shore', 'Shoot 1 tile farther from shore. Hit ships for 2 more damage.'],
  [
    'Raid ports',
    'Hit troops on a shoal for 2 more damage. At a port or coastal work site the bonus is 3 instead.',
  ],
  ['Heal ships', 'Heal friendly ships within 2 tiles for up to 3 health instead of 2 on the next tile.'],
  [
    'Attack a port town',
    'Hit its wall or defenders for 2 more damage if a friendly Cutter is within 2 tiles of the town.',
  ],
  ['Settle for less', 'Starting a settlement costs 2 less Food, down to zero.'],
  ['Mend walls', 'End your turn in your settlement to fix 1 wall point, or 2 with Palisades.'],
  [
    'Gather more Food',
    'Take 2 extra Food from grain, fruit or fish. Move 2 tiles to a meadow or orchard and still act.',
  ],
  ['Heal on landing', 'Heal up to 3 health as soon as you land.'],
  [
    'Heal in the woods',
    'End on a grove, orchard or home terrain. Land crews beside you heal up to 2 health.',
  ],
  [
    'Stand lookout',
    'On a hill, peak, Sunstone or home terrain, see 2 tiles farther and hit back for 2 more damage.',
  ],
  ['Fix ships and Throwers', 'At turn end, ships and Throwers beside you heal up to 3 health.'],
  ['Build on open land', 'Projects on empty land cost 2 fewer Logs and give 1 extra growth.'],
  ['Heal from farther away', 'Land crews exactly 2 tiles away heal 1 health, or 2 with Great works.'],
  [
    'Support a landing',
    'At turn end, land crews next to your ship heal up to 3 health, even if they just landed.',
  ],
]
function evolutionText(k) {
  if (k === 0 && G.has(session.game, session.player, 19))
    return 'Move all 3 tiles and still attack, settle or work.'
  if (k === 2 && G.has(session.game, session.player, 23))
    return 'Deal 1 more damage to your target. Enemies beside it lose 2 health but keep at least 1.'
  const text = skills[k][1]
  return (
    text +
    (k >= 10 && k < 20
      ? ' Move 1 tile farther.'
      : k >= 40
        ? ' This crew also recovers up to 2 HP each round.'
        : '')
  )
}

export { evolutionText, skills }
