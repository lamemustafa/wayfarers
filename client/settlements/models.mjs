/* Town art is a projection of a visible settlement or a stored report.
   No orders, ages, reveal state or prices live in this file. */
const Civic = (() => {
  const stops = [0, 2, 3, 5, 7, 12]
  const route = [
    ['Footpath', 'Dock planks', 'Boardwalk', 'Shell inlay', 'Tideway', 'Lantern walk'],
    ['Snow track', 'Timber steps', 'Slate stairs', 'Flagstones', 'Winter road', 'Fire road'],
    ['Earth path', 'Orchard walk', 'Brick lane', 'Tiled walk', 'Mosaic way', 'Sun court'],
    ['Leaf trail', 'Split cane', 'Forest walk', 'Rope rails', 'Canopy walk', 'Lantern boughs'],
  ]
  const jobs = [
    ['Net tender and egret', 'Ferry pilot and reed pony', 'Pilot with a cargo pony'],
    ['Mason and lamb', 'Pass keeper and ibex', 'Winter watch with a pack ibex'],
    ['Grower and foal', 'Fruit seller and orchard mule', 'Pear caravan'],
    ['Fruit gatherer and forest bird', 'Courier and forest stag', 'Forest post with a mail stag'],
  ]
  const landmarks = [
    [
      'A red-roofed fishing house',
      'A second roof and a plank yard',
      'The first signal mast',
      'A higher watch above the market',
      'The tide light',
      'A lantern gate',
    ],
    [
      'A snow-roofed lodge',
      'A stone yard and storehouse',
      'A watch above the pass',
      'A high winter watch and market',
      'The clock tower',
      'A fire above the pass',
    ],
    [
      'A house in the pear trees',
      'A second dome and a fruit stall',
      'The first bell tower',
      'A market under the bells',
      'The glazed orchard court',
      'A star globe above the court',
    ],
    [
      'A house on roots',
      'A raised deck and two leaf roofs',
      'A canopy lookout',
      'A rope crossing between the trees',
      'The high canopy exchange',
      'A lantern gate in the branches',
    ],
  ]
  const grain = (t) => Math.min(12, Math.max(0, t.grow ?? [0, 3, 7, 12][t.lvl] ?? 0))
  function phase(t) {
    const n = grain(t)
    return n >= 12 ? 5 : n >= 7 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : n >= 2 ? 1 : 0
  }
  function model(c, t) {
    const n = grain(t)
    if (n < 4) return 'cove' + (4 * n + c)
    if (n < 7 || (n < 12 && !t.perk)) return 'spire' + (4 * (Math.min(n, 7) - 4) + c)
    if (n >= 12 && !t.perk) return 'procession' + c
    return 'crown' + ((n >= 12 ? 8 : 0) + 4 * (t.perk - 1) + c)
  }
  function attire(c, k, up, level) {
    if (k >= 5 && k <= 8 && level >= 1)
      return (up ? 'cityLineElite' : level >= 2 ? 'cityLine' : 'townLine') + (c * 4 + k - 5)
    if (level < 1 || ![0, 1, 2, 4].includes(k)) return null
    return (level >= 2 ? 'city' : 'town') + (up ? 'Elite' : 'Dress') + (c * 4 + (k === 4 ? 3 : k))
  }
  function citizen(c, t) {
    return 'procession' + (4 + 4 * Math.min(2, t.lvl) + c)
  }
  function note(c, t) {
    const a = phase(t)
    return [
      grain(t) === 1
        ? ['Striped fish stall', 'Pass-side stall', 'Fruit stall', 'Forest stall'][c]
        : landmarks[c][a],
      route[c][a],
      jobs[c][Math.min(2, t.lvl)],
    ]
  }
  return { model, attire, citizen, note, grain, phase, stops, route }
})()

export { Civic }
