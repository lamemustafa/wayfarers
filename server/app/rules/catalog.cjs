const roles = [
  ['Rider', 5, 2, 2, 1, [4, 2, 0, 0]],
  ['Guard', 8, 1, 3, 1, [4, 2, 1, 0]],
  ['Bow', 4, 1, 2, 2, [3, 4, 0, 0]],
  ['Cutter', 8, 3, 2, 2, [4, 3, 0, 0]],
  ['Steward', 4, 1, 1, 1, [3, 1, 0, 0]],
  ['Pike', 7, 2, 2, 1, [3, 3, 0, 0]],
  ['Thrower', 4, 1, 2, 3, [3, 5, 1, 0]],
  ['Runner', 5, 3, 3, 1, [3, 2, 0, 0]],
  ['Banner', 6, 2, 1, 1, [4, 2, 0, 0]],
  ['Galley', 9, 4, 3, 3, [3, 4, 0, 0]],
]

const tech = [
  ['Sails', 3, [], 'Wade onto shoals. Build a port there to launch a cutter.', 'ship'],
  ['Masonry', 3, [], 'Open mines and quarries on rock or high ground.', 'ore'],
  ['Sowing', 3, [], 'Plant farms or fruit stands for automatic food.', 'food'],
  ['Trails', 3, [], 'Riders move 3 and cross groves. Build timber yards.', 'wood'],
  ['Nets', 6, [0], 'Build fish racks. Cutters can fish after a long sail.', 'fish'],
  ['Passes', 6, [1], 'Climb peaks to see farther. Guards move 2.', 'peak'],
  [
    'Caravans',
    6,
    [2],
    'Stewards move 2. Found towns for less. In Domination, a farm or fruit stand saves 1 log per land soldier.',
    'town',
  ],
  ['Bowcraft', 6, [3], 'Train Bows. +2 vs Guards. Move 2 or step once and shoot.', 'bow'],
  ['Shipyards', 10, [4, 5], 'Cutters sail 5 and gain 1 attack. Upgrade fish racks.', 'anchor'],
  [
    'Forging',
    9,
    [5],
    'Build foundries. Guards gain +1 vs troops outside woods and hills. +3 vs walls when stationary or with nearby support.',
    'sword',
  ],
  ['Milling', 9, [6], 'Upgrade farms to windmills and orchards to presses.', 'mill'],
  ['Rangers', 10, [6, 7], 'Build sawmills. Stationary bows can shoot 3 tiles.', 'star'],
  ['Lookouts', 8, [8], 'Signal kites raise ship sight from 5 to 6. Tidebound adds 1 more.', 'ship'],
  ['Breach', 10, [9], 'A ship supporting a landing adds 2 to melee wall attacks within 2 tiles.', 'guard'],
  ['Irrigation', 9, [10], 'Every working windmill and press delivers one more food.', 'food'],
  ['Fire arrows', 10, [11], 'Bows inflict two extra damage against ships.', 'bow'],
  ['Tidebound', 5, [0], 'Land after sailing two tiles and still act. Cutters see one tile farther.', 'ship'],
  [
    'Iron oath',
    5,
    [1],
    'Land-trained Guards start with 1 XP. An infantry kill beside an ally heals 2 HP.',
    'guard',
  ],
  [
    'Seedkeepers',
    5,
    [2],
    'Found Towns at 3 growth. The first farm or fruit stand in each new settlement is free and gives 1 recruit if there’s room.',
    'food',
  ],
  [
    'Wildpaths',
    5,
    [3],
    'Riders act after 2 steps. Riders and Runners hit isolated targets for +2. Bows ambush from groves or peaks. Runners slip past enemies.',
    'bow',
  ],
  [
    'Chain shot',
    9,
    [16, 8],
    'Ship strikes also hit visible foes around the target for 1. Stormships splash for 2. Splash leaves 1 HP.',
    'anchor',
  ],
  [
    'Shield march',
    9,
    [17, 9],
    'March two steps and act if you end beside an ally. Bastions need no ore to evolve.',
    'sword',
  ],
  [
    'Free towns',
    9,
    [18, 10],
    'One recruit every turn with a working windmill or press. Stewards evolve for 1 ore.',
    'town',
  ],
  [
    'Night hunt',
    9,
    [19, 11],
    'Bows shoot 3 tiles even after a step. Sunbows splash for 2 and need no ore to evolve.',
    'star',
  ],
  [
    'Oar banks',
    6,
    [4],
    'Launch a Galley at a port. Range 3, +2 vs ships and walls. Block nearby ports.',
    'ship',
  ],
  [
    'Pike drill',
    5,
    [1],
    'Train Pikes. +3 vs Riders and Runners. Hold ridges against a Guard charge.',
    'guard',
  ],
  ['Cisterns', 5, [2], 'Build a cistern on open ground. +2 food each turn and 2 growth.', 'food'],
  [
    'Wayfinding',
    5,
    [3],
    'Train Runners. See 4 tiles and sprint through woods. Strike after 2 steps. +2 vs Bow or Thrower.',
    'compass',
  ],
  ['Prize law', 7, [24, 6], 'A ship that sinks another ship earns 3 timber and 2 insight.', 'anchor'],
  [
    'Counterweights',
    8,
    [5, 7],
    'Train Throwers. Shoot from rest for 6 against walls at range 3. No last hit.',
    'ore',
  ],
  [
    'Star tables',
    7,
    [26, 1],
    'Build a sky court on open ground for +1 insight each turn and 1 less research overhead.',
    'star',
  ],
  [
    'Standards',
    6,
    [7, 2],
    'Train Banners. Tap Heal to find nearby allies who can recover up to 2 HP after combat.',
    'town',
  ],
  [
    'Landing craft',
    9,
    [24, 5],
    'Land after 2 steps and act. A Galley supporting a wall attack adds 2 damage.',
    'ship',
  ],
  ['Palisades', 8, [25, 6], 'Build a redoubt on open ground. +2 beds and +2 cover on its tile.', 'guard'],
  [
    'Great works',
    10,
    [30, 10],
    'Build one Sun Gate per realm on open ground. +4 growth and +2 beds. Nearby units recover 2 HP.',
    'mill',
  ],
  [
    'Hill roads',
    8,
    [27, 5],
    'Runners cross rough ground without stopping. On a peak or foothill they deal +2.',
    'peak',
  ],
  [
    'Long guns',
    11,
    [28, 9],
    'Galleys can bombard inland walls and shoot 4 tiles from rest. Cutters deal +1 against ships.',
    'anchor',
  ],
  ['War train', 11, [29, 25], 'Throwers may fire after a step. Pikes in formation gain +1 attack.', 'sword'],
  [
    'Civic rolls',
    10,
    [30, 33],
    'New settlements cost 1 less timber. Every City or Beacon supplies two more beds.',
    'town',
  ],
  ['Crossfire', 10, [31, 11], 'Bows gain +2 damage against troops next to another friendly unit.', 'bow'],
]

const projects = [
  ['Cistern', 26, [0, 3, 0, 0], 2, '+2 food each turn'],
  ['Sky court', 30, [2, 3, 1, 0], 1, '+1 insight per turn and −1 expansion cost on research'],
  ['Redoubt', 33, [2, 2, 1, 0], 1, '+2 beds and +2 cover here'],
  ['Sun Gate', 34, [4, 5, 2, 0], 4, '+2 beds. Heal allies within 2 tiles by 2 each turn'],
]

const gifts = [
  ['Homelands', 'Use the people’s native skill.'],
  ['Pathfinders', 'All units see one tile farther.'],
  ['Carpenters', 'New improvements cost one less food or timber.'],
  ['Envoys', 'Found settlements for one less food.'],
  ['Vanguard', 'Recruits start with 1 battle XP.'],
]

const ascents = [
  ['Tiderider', [0, 6], [4, 2, 1, 0], 'After two steps, still strike, settle or work.'],
  ['Bastion', [1, 10], [4, 1, 2, 0], '+3 HP, +2 retaliation and +2 against walls.'],
  ['Sunbow', [7, 9], [1, 3, 2, 0], '+1 to the target. Scorch adjacent enemy troops for 1, down to 1 HP.'],
  ['Stormship', [8, 11], [2, 4, 2, 0], '+1 attack and range 3 at sea. The ship stays with its crew.'],
  ['Tidewright', [3, 4], [2, 2, 1, 0], '+1 step. Build basic improvements free. Repair 8 wall.'],
  ['Hedge', [25, 5], [3, 2, 1, 0], '+2 retaliation against adjacent attackers.'],
  ['Stonebreaker', [29, 9], [2, 3, 2, 0], '+2 damage against walls.'],
  ['Courser', [27, 6], [3, 2, 1, 0], 'Act after three steps and gain +1 attack against troops.'],
  ['Field surgeon', [31, 10], [3, 3, 1, 0], 'Heal adjacent friendly units by 4 each turn instead of 2.'],
  ['Dreadnought', [24, 8], [2, 4, 2, 0], '+2 damage against walls and ships.'],
]

const unlock = [null, null, 7, 0, null, 25, 29, 27, 31, 24]

const lines = [
  [
    'Outrider',
    'Vanguard',
    'Longshot',
    'Clipper',
    'Surveyor',
    'Forerunner',
    'Horse train',
    'Swiftfoot',
    'Herald',
    'Windlass',
  ],
  [
    'Cataphract',
    'Ironclad',
    'Pavise',
    'Bulwark',
    'Gatekeeper',
    'Phalanx',
    'Mantlet',
    'Shieldhand',
    'Protector',
    'Armoured hull',
  ],
  [
    'Raider',
    'Marine',
    'Harpooner',
    'Privateer',
    'Harbormaster',
    'Boarder',
    'Shore gun',
    'Reaver',
    'Seafarer',
    'Corsair',
  ],
  [
    'Pack rider',
    'Warden',
    'Forager',
    'Lifeboat',
    'Herbalist',
    'Sentinel',
    'Repair crew',
    'Pioneer',
    'Hospitaller',
    'Ark',
  ],
]

// Stable IDs keep the selected path on old campaigns. Pair each name with the
// actual discovery and an example of the opportunity cost of this choice.
const crafts = [
  [
    3,
    'See 2 farther. Ride through rough ground on home terrain.',
    'Reveal the far side of a pass before sending slow troops through.',
  ],
  [
    5,
    'Finish a two-step march beside any settlement and still act.',
    'Approach a wall from three tiles away. A second attacker still helps.',
  ],
  [
    11,
    'From rest on high or home ground, shoot 1 farther.',
    'Take the ridge first. Move the Bow and this extra range lapses.',
  ],
  [
    0,
    'Sail two tiles and still fire if you stay afloat.',
    'Come around a headland, then shoot. This does not help a landing.',
  ],
  [
    2,
    'A first harvest of a new kind gives its settlement 1 more growth.',
    'Look at the nearest settlement’s harvest list before moving.',
  ],
  [
    5,
    'Cross hills and peaks without stopping. After two steps to high or home ground, still act.',
    'Run ahead of the column and screen the pass against Riders.',
  ],
  [
    3,
    'Fire after a step. With War train, fire after two.',
    'Shift to a new firing lane. The extra step does not extend the shot.',
  ],
  [
    3,
    'Pass enemy lines without stopping. Ignore retaliation when you strike a Bow.',
    'Slip past a Guard and attack the Bow behind it. You still need an empty path.',
  ],
  [
    6,
    'Adjacent land allies gain 1 move while you stand beside them.',
    'Move this Banner first to escort a column. Two Heralds give the same bonus as one.',
  ],
  [
    11,
    'From rest, shoot over peaks. Long guns still unlocks inland walls.',
    'Keep the Galley behind the headland. A spotter can help you see across it.',
  ],

  [
    3,
    'After moving, lose no HP to retaliation from troops.',
    'Charge a Pike from the side. Its counter still applies if it attacks next turn.',
  ],
  [
    5,
    'Take 2 less from attacks at distance. In a settlement, take 1 less at close range too.',
    'Stand between siege weapons and the wall. Fighting in open ground at close range offers no protection.',
  ],
  [
    2,
    'Gain 2 cover on home ground or at a friendly work site.',
    'Defend a farm or hold a grove. Stepping off that ground loses the cover.',
  ],
  [
    0,
    'Take 1 less from ships. Screen adjacent land allies for 1 against ships while in enemy sight.',
    'Leave a Cutter beside a landing party. It cannot screen an ally from a Bow.',
  ],
  [
    1,
    'Repair 5 wall for free in person. Gain 2 cover inside your settlement.',
    'Stay on the gate when Logs are scarce. Leaving it exposes the wall.',
  ],
  [
    6,
    'While visible to the attacker, give adjacent allies 2 cover against Riders and Runners.',
    'Put a Bow next to this Pike. An enemy can still attack the Pike directly.',
  ],
  [
    29,
    'Take 2 less from Bows. Ignore the ground cover of troops inside settlements.',
    'Clear a garrison before breaking the wall. Personal armour still counts.',
  ],
  [
    3,
    'At full HP, survive a lethal adjacent strike with 1 HP.',
    'Draw one risky close attack. Distant shots and a second attacker can finish you.',
  ],
  [
    31,
    'Give adjacent allies 1 cover against shots from two or more tiles away while in enemy sight.',
    'Escort exposed troops. The Banner itself can still be targeted.',
  ],
  [
    15,
    'Cancel Fire arrows against this hull. In deep water take 1 less from ships.',
    'Fight Bows from the open sea. Shallows cost you the ship protection.',
  ],

  [
    7,
    'After moving, deal 2 more to troops from shore or home ground.',
    'Choose a launch tile before the strike. Standing still gives no bonus.',
  ],
  [
    9,
    'Land and act after two steps, or three with Landing craft. +1 against coastal walls.',
    'Train the Guard before boarding. The skill returns as you step ashore.',
  ],
  [
    15,
    'Deal 2 more to ships. From a shore, ignore 1 point of troop ground cover.',
    'Line up Fire arrows against ships, or shoot a dug-in crew from shore.',
  ],
  [
    8,
    'Deal 1 more to damaged ships. Sink one to recover 2 Logs and 1 Ore.',
    'Let an escort open the fight. Prize law pays separately.',
  ],
  [
    6,
    'Build ports for 1 Log and fish racks for free.',
    'Wade onto a shoal in reach. A port still uses the berth and turns you into a Cutter.',
  ],
  [
    5,
    'Deal 3 more to ships and take no retaliation from them.',
    'Guard the crossing against hulls. A Bow can still strike from beyond reach.',
  ],
  [
    29,
    'From shore, gain 1 range. Deal 2 more against ships.',
    'Set up by an inlet. Peaks still block shots and War train is needed to move and fire.',
  ],
  [
    27,
    'Deal 2 more on a target shoal, or 3 against troops on a port or coastal work site.',
    'Cut a supply dock. Inland settlements are better left to a wall breaker.',
  ],
  [
    31,
    'Heal allied ships within two tiles for 3 instead of the usual adjacent 2.',
    'Stay on land at the mouth of the harbour. Embarking pauses Banner skills.',
  ],
  [
    24,
    'With a friendly Cutter within two tiles of the target, deal 2 more to a port town or its garrison.',
    'Bring a Cutter ahead of a Galley. Removing the escort ends the bonus.',
  ],

  [
    6,
    'Found settlements for 2 less Food, down to zero.',
    'Keep the savings for recruits. The settlement still raises future research prices.',
  ],
  [
    1,
    'Restore 1 wall at turn end while garrisoned, or 2 with Palisades.',
    'Hold a damaged capital to restore its watch. Leaving the gate stops repairs.',
  ],
  [
    2,
    'Gather 2 extra Food on meadows, orchards and shoals. After two steps to a meadow or orchard, still act.',
    'Use a farm approach to shoot or collect. A working farm already delivers on its own.',
  ],
  [
    0,
    'On landing, restore 3 HP to the crew immediately.',
    'Cross to safety with a wounded crew. Leaving the boat pauses its regular recovery.',
  ],
  [
    2,
    'End on a grove, orchard or home ground to heal adjacent land allies for 2.',
    'Set a field hospital in the trees. Move wounded troops beside it before ending your turn.',
  ],
  [
    5,
    'From high or home ground or a Sunstone, see 2 farther and retaliate for 2 extra.',
    'Hold a narrow pass. A shot from two tiles away avoids retaliation.',
  ],
  [
    29,
    'At turn end restore 3 HP to adjacent friendly ships and Throwers.',
    'Cover a siege camp or a fleet in the shallows. Ordinary soldiers need a different healer.',
  ],
  [
    30,
    'Projects on open ground cost 2 fewer Logs and give 1 extra growth.',
    'Reserve an empty tile. You still need the project’s own discovery and other materials.',
  ],
  [
    31,
    'Also heal land allies exactly two tiles away for 1, or 2 with Great works.',
    'Cover both lines at once. A Field surgeon gives stronger care to the first line.',
  ],
  [
    24,
    'Heal adjacent land troops for 3 at turn end, including crews that just landed.',
    'Follow a landing party to shore. A deeper push leaves this ship behind.',
  ],
]

const paths = [
  [27, '+1 move. '],
  [25, ''],
  [4, ''],
  [26, 'Recover 2 HP at turn end. '],
]

for (const [n, names] of lines.entries())
  for (const [k, name] of names.entries()) {
    const [key, lead] = paths[n],
      [pair, detail, tip] = crafts[10 * n + k]
    const req = [...new Set([key, pair, unlock[k]].filter((j) => j != null))]
    ascents.push([
      name,
      req,
      [
        [3, 2, 0, 0],
        [2, 2, 1, 0],
        [2, 3, 0, 0],
        [4, 1, 0, 0],
      ][n],
      lead + detail,
      tip,
    ])
  }

const customs = {
  13: [0, 'Veyra', 'Sail three and fire when leaving a friendly port.'],
  25: [1, 'Keld', 'From high ground, also screen allies against Guards.'],
  14: [2, 'Orra', 'Earn 1 Insight when a new grain or fruit harvest adds growth.'],
  17: [3, 'Neris', 'Cross a grove on a three-step run and still act.'],
}

const homeNames = ['coast and water', 'peaks and foothills', 'meadows and orchards', 'groves']

const deeds = ['Recover a relic', 'Win a troop battle', 'Reach a Sunstone', 'Build two kinds of industry']

const worth = [1, 2, 4, 6]
module.exports = { roles, ascents, worth, tech, projects, unlock, customs, homeNames, gifts, deeds }
