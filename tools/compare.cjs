'use strict'
// Play the same seeded games on an older commit and on the working tree.
// node tools/compare.cjs [commit=HEAD] [timing passes=5]
// Exits with 1 when any board, report or seat's view differs. A rules change should
// differ; a clean-up or a speed change should not.
const child = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path')
const { createHash } = require('node:crypto')
const { promisify } = require('node:util')
const { load, orders, random, room, ticket } = require('./random-play.cjs')
const repo = path.join(__dirname, '..')

function play(root, kind) {
  const timing = kind === 'timing'
  const server = load(root)
  const { engine: E, view, captain } = server
  const G = E.G
  const marks = [],
    times = { bots: [], solo: [] }
  let hash
  // Timing passes skip the checksums, so they measure the rules alone.
  const add = (x) => timing || hash.update(JSON.stringify(x) ?? 'none')
  const timed = (kind, fn) => {
    const at = performance.now()
    const out = fn()
    times[kind].push(performance.now() - at)
    return out
  }
  function record(name, fn) {
    if (!timing && !name.startsWith(kind)) return
    hash = createHash('sha256')
    const rounds = []
    const each = () => rounds.push(hash.copy().digest('hex').slice(0, 12))
    try {
      fn(each)
    } catch (e) {
      add(e.message)
      each()
    }
    marks.push({ name, rounds })
  }
  for (let g = 0; g < 4; g++)
    record('bots ' + g, (each) => {
      const options = { mode: 'room', humans: 1, rival: 1, tribes: [0, 1, 2, 3] }
      Object.assign(options, { style: 'dominion', limit: 40, gift: 2, roam: true })
      let s = E.open(G.start(1000 + g * 77, 2 + (g % 3), g % 4, 4, g % 4, -1, options))
      for (let i = 0; i < 24 && s.winner === null; i++) {
        const out = timed('bots', () => E.resolve(s, { 0: [] }))
        add(out)
        each()
        s = out.s
      }
    })
  for (let g = 0; g < 10 && !timing; g++)
    record((g % 2 ? 'room b' : 'room a') + g, (each) => {
      const r = random(4000 + g)
      const box = room(server, r, {
        humans: 1 + (g % 4),
        bots: g % 4 === 0 ? 3 : g % 4 === 3 ? 0 : 1,
        secure: false,
        size: g % 3,
        land: g % 5,
      })
      for (let i = 0; i < 24 && box.t.s.winner === null; i++) {
        const s = box.t.s
        for (const p of E.people(s)) {
          const x = structuredClone(s)
          x.turn = p
          const moves = (r.next() < 0.5 ? run(x, captain.plan(x)) : orders(G, x, r, 12)).map(E.simple)
          const request = { op: 'end', ticket: ticket(p), version: box.t.version, moves }
          const reply = box.run(request)
          if (reply) add(view.response(box.t, request, reply))
        }
        add(box.t.s)
        for (let p = 0; p < s.humans; p++) {
          const look = { op: 'look', ticket: ticket(p) }
          add(view.response(box.t, look, box.run(look)))
        }
        each()
        if (box.t.s === s) break
      }
    })
  function run(s, plan) {
    const done = []
    for (const a of plan) if (s.winner === null && G.execute(s, a)) done.push(a)
    return done
  }
  for (let g = 0; g < 8; g++)
    record('solo ' + g, (each) => {
      const r = random(9000 + g)
      const style = ['dominion', 'crown', 'season', 'wake'][g % 4]
      const s = G.start(500 + g * 31, g % 4, g % 5, 2 + (g % 3), g % 4, 0, { style, roam: g % 2 === 0 })
      for (let i = 0; i < 80 && s.winner === null; i++) {
        if (timing || i % 3) timed('solo', () => run(s, captain.plan(s)))
        else orders(G, s, r, 10)
        if (s.winner === null) G.end(s)
        add(s)
        each()
      }
    })
  return { marks, times }
}

async function compare() {
  const rev = process.argv[2] || 'HEAD',
    passes = Number(process.argv[3] || 7)
  const git = (...a) =>
    child.execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 })
  const commit = git('rev-parse', '--verify', '--end-of-options', rev + '^{commit}').trim()
  const old = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarers-compare-'))
  try {
    for (const file of git('ls-tree', '-r', '--name-only', commit, '--', 'server').trim().split('\n')) {
      fs.mkdirSync(path.dirname(path.join(old, file)), { recursive: true })
      fs.writeFileSync(path.join(old, file), git('show', commit + ':' + file))
    }
    const run = async (root, kind) => {
      const { stdout } = await promisify(child.execFile)(
        process.execPath,
        [__filename, '--play', root, kind],
        { maxBuffer: 1 << 28 }
      )
      return JSON.parse(stdout)
    }
    // Checksums do not depend on speed, so these eight runs share the computer.
    const kinds = ['bots', 'room a', 'room b', 'solo']
    const [before, after] = await Promise.all(
      [old, repo].map(async (root) =>
        (await Promise.all(kinds.map((kind) => run(root, kind)))).flatMap((r) => r.marks)
      )
    )
    let differ = 0
    before.forEach(({ name, rounds }, i) => {
      const now = after[i].rounds
      const at = rounds.findIndex((h, k) => h !== now[k])
      if (at < 0 && rounds.length === now.length) return
      differ++
      console.log('DIFFERENT', name, 'from step', at < 0 ? rounds.length : at)
    })
    const steps = before.reduce((n, m) => n + m.rounds.length, 0)
    console.log(
      differ
        ? `${differ} of ${before.length} games differ from ${commit.slice(0, 7)}`
        : `Same as ${commit.slice(0, 7)} in ${steps} steps of ${before.length} games`
    )
    if (differ) process.exitCode = 1

    // Time one process at a time. Swap the order, so a busy moment slows both.
    const sides = { old: [], now: [] }
    for (let i = 0; i < passes; i++)
      for (const side of i % 2 ? ['now', 'old'] : ['old', 'now'])
        sides[side].push((await run(side === 'old' ? old : repo, 'timing')).times)
    const mid = (a) => a.toSorted((x, y) => x - y)[a.length >> 1]
    for (const kind of passes ? ['bots', 'solo'] : []) {
      const sums = (side) => sides[side].map((r) => r[kind].reduce((n, t) => n + t, 0))
      const text = (a) =>
        `${mid(a).toFixed(0)} ms (${Math.min(...a).toFixed(0)} to ${Math.max(...a).toFixed(0)})`
      const a = sums('old'),
        b = sums('now')
      const change = Math.round((mid(b) / mid(a) - 1) * 100)
      console.log(`${kind}: old ${text(a)}, now ${text(b)}, ${change > 0 ? '+' : ''}${change}%`)
    }
  } finally {
    fs.rmSync(old, { recursive: true, force: true })
  }
}

if (process.argv[2] === '--play') process.stdout.write(JSON.stringify(play(process.argv[3], process.argv[4])))
else compare()
