import G from '../../server/app/round.cjs'

// What a crew can still do after each marked move, asked of the rules themselves.
// Only tiles and rivals already in sight count, so a mark never gives away the fog.
const goods = ['food', 'logs', 'ore', 'Insight']
const memo = new WeakMap()

function landed(s, u, step, rested) {
  const crew = {
    ...u,
    at: step.j,
    prev: u.at,
    moved: true,
    fast: !rested && step.path.length > 1 && !step.stride,
    done: !rested && !!step.guided,
    piloted: !!step.pilot,
    boat: !!step.board || !!(u.boat && step.wet),
  }
  const next = {
    ...s,
    units: s.units.map((x) => (x === u ? crew : x)),
    chart: s.chart && { ...s.chart, options: undefined },
  }
  return [next, crew]
}

function arrival(s, u, step, view) {
  const [next, crew] = landed(s, u, step, false)
  const all = G.field(next, crew),
    jobs = all.filter((o) => (o.k === 'hit' ? view.has(o.j) : G.afford(next, o)))
  const find = (...kinds) => jobs.find((o) => kinds.includes(o.k))
  if (find('settle')) return { kind: 'job', icon: 'flag', text: 'Settle here' }
  if (find('light')) return { kind: 'job', icon: 'star', text: 'Take the light' }
  if (find('salvage')) return { kind: 'job', icon: 'idea', text: 'Salvage here' }
  if (find('hit')) return { kind: 'job', icon: 'sword', text: 'Can attack' }
  const take = find('gather')
  if (take)
    return {
      kind: 'job',
      icon: ['food', 'wood', 'ore', 'idea'][take.stock],
      amount: take.amount,
      text: 'Gather ' + take.amount + ' ' + goods[take.stock],
    }
  if (find('port', 'charter')) return { kind: 'job', icon: 'anchor', text: 'Build a port' }
  if (find('build', 'upgrade', 'project')) return { kind: 'job', icon: 'hammer', text: 'Can build' }
  if (find('repair', 'perk')) return { kind: 'job', icon: 'hammer', text: 'Work on the town' }
  const site = G.town(s, step.j)?.p === -1
  if (crew.fast || crew.done) {
    const later = site && G.field(...landed(s, u, step, true)).some((o) => o.k === 'settle')
    return later
      ? { kind: 'stop', icon: 'flag', text: 'Move only · settle next turn' }
      : { kind: 'stop', text: 'Move only' }
  }
  if (site && all.some((o) => o.k === 'settle'))
    return { kind: 'free', icon: 'flag', text: 'Cannot pay to settle yet' }
  return { kind: 'free', icon: step.board ? 'ship' : 'foot', text: 'Can still act · no job here' }
}

// One answer per tile, worked out once for each fresh list of orders.
export function arrivals(s, u, opts) {
  if (memo.has(opts)) return memo.get(opts)
  const found = new Map(),
    steps = u ? opts.filter((o) => o.k === 'go') : []
  if (steps.length) {
    const view = G.sight(s, u.p)
    for (const step of steps) if (!found.has(step.j)) found.set(step.j, arrival(s, u, step, view))
  }
  memo.set(opts, found)
  return found
}
