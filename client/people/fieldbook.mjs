import Game from '../../server/app/round.cjs'

/* Read-only descriptions. No generated names or story text is stored in a match. */
const Fieldbook = (() => {
  const G = Game
  const houses = [
    ['Ila Sef Ovi Kea Tava Rio Elan Alya Ruo Sen Mira Oren', 'Reed Shell Ebb Keel Gull Buoy Shale Oar'],
    ['Bryn Halli Eld Asa Noll Fen Jora Torv Enna Velda Bir Gert', 'Flint Fell Ash Vale Cairn Horn Pike Fir'],
    ['Piri Amal Noor Adi Rima Eda Tavi Rana Deni Emel Olin Sira', 'Pear Clay Rye Bell Bloom Loam Gold Reed'],
    ['Yen Tevi Sola Aren Lio Nima Suri Isa Elio Kiri Osa Renn', 'Vine Leaf Fern Rain Root Kite Moss Elm'],
  ].map((a) => a.map((s) => s.split(' ')))
  function name(s, u) {
    const p = G.clan(s, u.p),
      [names, by] = houses[p],
      n = (((s.seed ?? 809) % 96) + u.id * 37 + p * 17) % 96
    return (
      names[n % 12] + ' ' + by[Math.floor(n / 12)] + (u.id >= 96 ? ' ' + (1 + Math.floor(u.id / 96)) : '')
    )
  }
  // Each crew keeps its own story at sea. A ship built as a Galley has its own voice.
  const voices = [
    [
      'My pony stops when she smells a reef. I listen.',
      'The ferry left with every seat full. I held the plank.',
      'I learned my aim cutting ropes from a running deck.',
      'Keep one berth free. We may come back with passengers.',
      'I keep the passenger roll. Iri signed hers with a fish.',
      'The poles that saved the ferry are pikes now.',
      'My first sling threw a line to a wreck.',
      'The tide leaves a path long enough for one of us.',
      'My flag says there is room on the last boat.',
      'I count the oars aloud when the fog comes in.',
    ],
    [
      'An ibex thinks a cliff is a shortcut.',
      'My brother lit the hearth last winter. This watch is mine.',
      'You can hear a bowstring across the whole pass.',
      'The bell is louder on the water.',
      'We keep a coal alive inside a clay pot. One is enough.',
      'I plant the butt of my pike between two stones.',
      'I know which way a stone will split before it lands.',
      'A fresh boot print can save a whole patrol.',
      'My cloak has carried more wounded than snow.',
      'I steer by the last fire on the ridge.',
    ],
    [
      'I can ride all night if I give the mule a pear.',
      'I stood outside the palace while Dara took the cuttings.',
      'We hang wind bells at the far end of the range.',
      'I keep the roots damp with the last of our water.',
      'Every cutting has a name. Mine came from the north wall.',
      'My shaft grew on the palace side of the fence.',
      'The press and the sling use the same counterweight.',
      'One twig in each sleeve, in case I lose a bag.',
      'The little bells are for anyone lost in the tall grain.',
      'My oar is pearwood. It flowers in my dreams.',
    ],
    [
      'My stag knows which bridges have lost a plank.',
      'Someone has to hold the foot of the ladder.',
      'I read the wind in the backs of the leaves.',
      'A wet letter is better than no letter.',
      'I keep a dry pouch for the letters nobody has claimed.',
      'The old causeway is down there. Hold the steps.',
      'My sling started as a basket for sending parcels across.',
      'I can tell which branch is hollow by the sound of rain.',
      'The green flag tells a courier where to find a healer.',
      'We read the treetops for news of the river.',
    ],
  ]
  const towns = [
    [
      'Iri’s first ferry had no bell. Each family brought a spoon to strike against the rail.',
      'The mast carries a red cloth. Pull twice and a pilot comes down to the strand.',
      'The children learn the shoals by walking a map of shells pressed into the square.',
      'At night, boats line up on the light that once hung from Iri’s bow.',
    ],
    [
      'An iron key hangs beside the hearth. Each winter a different family takes it.',
      'The keeper cuts a notch above the door for every traveller brought down alive.',
      'At noon the clock stops for one minute while the watch changes hands.',
      'The high fire burns in a bowl made from the old families’ keys.',
    ],
    [
      'A cutting from Dara’s pear tree travels here in a cracked blue cup.',
      'The first fruit goes to the bell maker. A bronze pear hangs above the market.',
      'Once a year the court gives a new tree to anyone who brings an empty pot.',
      'From the globe above the court, the keepers count orchards where there used to be walls.',
    ],
    [
      'A courier knots a sack of letters above the flood line.',
      'Three taps on a hollow branch bring the next runner to the lookout.',
      'The post sorts its letters by birdsong. Each district answers to a different call.',
      'When the lanterns swing, the last letter of the day is on its way home.',
    ],
  ]
  // In row order by evolution line, column order by role.
  const plays = [
    'Ride two tiles into an empty hamlet and settle before a rival arrives.',
    'Stand at a breach. A surviving Bastion hits back for 4 at close range.',
    'Aim at the middle of a group. A second crew must finish the scorched neighbours.',
    'Bombard from three tiles out. Chain shot can catch escorts beside the target.',
    'Send this Steward ahead to build new sites. Upgrades still cost supplies.',
    'Block a ridge between Riders and your Bows. Adjacent attackers risk 4 in return.',
    'Strike a full wall first. A Thrower ignores its tower but cannot take the last point.',
    'Run through a grove to reach a Bow. Keep a Pike away from the landing tile.',
    'End beside several wounded allies. A second Banner cannot stack its healing.',
    'Hold off enemy hulls while a Cutter carries the landing party.',
    ...G.ascents.slice(10).map((a) => a[4]),
  ]
  // Optional second step, with a real node in the same graph.
  const pair = [
    [4, 'Fish after a long crossing. Save an empty shoal if you still need a port.'],
    [5, 'A mine needs a crew on the peak. A quarry on a foothill is easier to reach.'],
    [6, 'One working crop cuts the Log cost of each land soldier trained in its town.'],
    [11, 'Build the yard now. Return with a crew to turn it into a sawmill.'],
    [8, 'Fish racks stay put while the fleet moves on. Upgrade one for more Food.'],
    [9, 'Send a Guard across the pass and hold for the next strike against the wall.'],
    [38, 'Plan a new settlement before paying the expansion surcharge on research.'],
    [11, 'Find a clear lane through the peaks and fire from rest.'],
    [20, 'Send a Cutter after grouped targets. The blast cannot finish the escorts.'],
    [13, 'An escort near the wall can preserve the Forging bonus after a charge.'],
    [14, 'Upgrade existing farms before investing in the extra harvest.'],
    [39, 'Place a friendly crew beside the target, then shoot from the rear.'],
    [16, 'Watch more of the water before you put a crew ashore.'],
    [32, 'Bring a Galley close to the wall. The landing party must still take it.'],
    [10, 'A basic farm gets no irrigation bonus. Build a windmill first.'],
    [7, 'Keep the Bow on land. Aboard a Cutter it uses the ship’s attack.'],
    [20, 'Splash the escorts before you land. A crew cannot fire and land in the same move.'],
    [21, 'Train a Guard and fight beside an ally. Earn one more XP for a promotion.'],
    [22, 'The first field is free. Turn it into a windmill to feed recruitment.'],
    [23, 'Shoot from a grove after one step and still reach a target three tiles away.'],
    [28, 'Use the first burst to weaken the group. A direct hit must sink a ship.'],
    [9, 'March a Guard to a friendly crew beside the wall to keep the strike.'],
    [10, 'Protect one working windmill or press. Another one will not double the draft bonus.'],
    [39, 'Move an ally beside a target before taking your long shot.'],
    [36, 'Keep the Galley still to reach beyond the near shore.'],
    [37, 'Guard the next tile with a second crew for formation damage.'],
    [30, 'Keep a second open tile free. A cistern and a sky court cannot share a site.'],
    [35, 'Try the ridge above a Bow. Its escort can spoil the run.'],
    [36, 'Use a Cutter to finish an enemy ship after a Galley softens it.'],
    [37, 'Bring a Guard to take the last wall point after the stone lands.'],
    [38, 'Place a sky court before your next expansion to soften the research increase.'],
    [39, 'Bring a Banner beside the target to set up a Bow and heal the front.'],
    [24, 'Lead with a Galley and put the second crew ashore within two tiles.'],
    [25, 'Place a Pike inside a redoubt on the approach to your capital.'],
    [31, 'End within two tiles of the gate and beside a Banner for both heals.'],
    [27, 'A Runner on a foothill can hit a Bow hard. A Pike can answer it.'],
    [28, 'Use the longer reach to finish damaged ships and recover supplies.'],
    [29, 'Step once out of cover, fire the Thrower and keep a Pike beside it.'],
    [6, 'Check the new settlement price against the cost of another City first.'],
    [11, 'Get an ally into position first. Peaks can still block the shot.'],
  ]
  const land = [
    'Harvest grain once or grow Food here every turn. The first new kind of harvest helps the nearest town more.',
    'Groves give 1 cover and stop most marches. Runners pass through. Riders need Trails to keep going.',
    'A peak gives 2 cover and 1 extra sight. Peaks between a shooter and a target can block the shot.',
    'An orchard can supply fruit now or a regular harvest. A press raises output.',
    'Deep water is a route for ships. Galleys can blockade an adjacent port. Only Cutters can land.',
    'Wade here with Sails. A fish rack supplies Food. A port opens construction and boarding instead.',
    'Standing here claims the stone. Leaving it ends control.',
    'Foothills give 1 cover. A Pike defending here gains 1 more against a Guard.',
    'A relic can be recovered once. The nearest settlement can earn a deed for the discovery.',
    'Open ground has no harvest. A permanent project can change what this settlement provides.',
  ]
  function combat(s, a) {
    const u = G.unit(s, a.i),
      e = G.unit(s, a.j),
      k = G.kind(s, u),
      p = u.p
    const rows = [],
      add = (text, n) => {
        if (n) rows.push([text, n])
      }
    const title = G.title(s, u)
    add(G.roles[k][0] + ' attack', G.roles[k][3])
    add('Edge', 2 * (u.might || 0))
    add(
      [
        'Charge',
        'Matchup',
        'Bow against Guard',
        '',
        '',
        'Brace against cavalry',
        'Stone against wall',
        'Runner advantage',
        '',
        'Naval guns',
      ][k] || 'Matchup',
      a.counter
    )
    if (G.sig(s, u)) add(title, [0, e ? 0 : 2, 1, 1, 0, 0, e ? 0 : 2, e ? 1 : 0, 0, !e || e.boat ? 2 : 0][k])
    add('Forging', a.forge)
    add('Shipyards', Number(k === 3 && G.has(s, p, 8)))
    add(
      'Mobile siege',
      Number(
        k === 5 &&
          G.has(s, p, 37) &&
          G.army(s, p).some((v) => v !== u && v.patrol == null && G.W(s).dist(v.at, u.at) === 1)
      )
    )
    add('Long guns', Number((k === 3 && e?.boat && G.has(s, p, 36)) || false))
    for (const [flag, text] of [
      ['isolated', 'Isolated target'],
      ['assault', 'Two attackers at the wall'],
      ['ambush', 'Wildpaths ambush'],
      ['support', 'Naval support'],
      ['fire', 'Fire arrows'],
      ['flank', 'Crossfire'],
    ])
      if (a[flag]) add(text, 2)
    for (const [label, n] of a.bonuses || []) add(label, n)
    if (e) {
      const terrain = G.W(s).map[a.j],
        armour = (a.shields || []).reduce((sum, r) => sum + r[1], 0),
        brace = Number(G.kind(s, e) === 5 && [7, 2].includes(terrain) && k === 1)
      add('Terrain or shelter', -(a.cover - armour - brace))
      for (const [label, n] of a.shields || []) add(label, -n)
      add('Pike on high ground', -brace)
      add('Bulwark rank', -(e.ward || 0))
    }
    add('Full wall', -a.tower)
    if (a.saved) add('Shieldhand survives', a.hit - rows.reduce((total, r) => total + r[1], 0))
    const subtotal = rows.reduce((sum, x) => sum + x[1], 0)
    if (a.hit !== subtotal)
      add(
        a.hit > subtotal
          ? 'Minimum hit'
          : a.wall && a.hp0 - a.hit === 1
            ? 'Last wall point protected'
            : 'Remaining health',
        a.hit - subtotal
      )
    return rows
  }
  // Compare the same current, legal shot with one extra trait. Never ask
  // a longer sight radius to supply another target or a splash count.
  function compare(s, u, k) {
    const n = Math.floor(k / 10),
      r = G.kind(s, u)
    if (k % 10 !== r || G.evolved(s, u) || u.done || u.fast || u.p !== s.turn) return
    const choices = G.field(s, u).filter((o) => o.k === 'hit')
    if (!choices.length) return
    const v = u.boat ? { ...u, storm: true, deckPath: n } : { ...u, evo: true, path: n }
    if (k === 1) v.hp += 3
    const seen = G.sight(s, u.p),
      copy = {
        ...s,
        units: s.units.filter((o) => o.p === u.p || seen.has(o.at)).map((o) => (o === u ? v : o)),
      }
    const hits = G.field(copy, v).filter((o) => o.k === 'hit')
    let example,
      top = 0
    for (const a of choices) {
      const b = hits.find((x) => x.j === a.j)
      if (!b || (b.hit <= a.hit && b.back >= a.back)) continue
      const value = (b.kill ? 20 : 0) + (b.hit - a.hit) + (a.back - b.back)
      if (value <= top) continue
      top = value
      example = { target: a.j, old: a.hit, hit: b.hit, was: a.back, back: b.back, hp: a.hp0 }
    }
    return example
  }
  return { name, voices, towns, plays, pair, land, combat, compare }
})()

export { Fieldbook }
