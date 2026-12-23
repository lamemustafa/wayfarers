'use strict'
// Runs the page's own attack code against the real rules, with a small stand-in for the DOM.
const test = require('node:test'),
  A = require('node:assert/strict')
const { G } = require('../server/app/engine.cjs'),
  Captain = require('../server/app/captain.cjs')
let createTap, createTactics
test.before(async () => {
  createTactics = (await import('../client/combat/tactics-controller.mjs')).createTactics
  createTap = (await import('../client/map/tap-controller.mjs')).createTap
})
// Play bots against each other until the first seat can strike exactly one unit.
function battle() {
  const s = G.start(1, 0, 0, 2, 0, 0, { mode: 'solo', style: 'dominion', rival: 1, roam: true })
  for (let turn = 0; turn < 60 && s.winner === null; turn++) {
    if (s.turn === 0)
      for (const u of G.army(s, 0)) {
        const hits = G.field(s, u).filter((a) => a.k === 'hit')
        if (hits.length === 1 && G.unit(s, hits[0].j)) return { s, u, hit: hits[0] }
      }
    for (const a of Captain.plan(s)) {
      A(G.execute(s, a))
      if (s.winner !== null) break
    }
    if (s.winner === null) G.end(s)
  }
  A.fail('No battle found')
}
function table({ room = null, planning = false, tutorial = null } = {}) {
  const { s, u, hit } = battle(),
    w = G.W(s),
    committed = [],
    aimed = []
  const area = () => ({ x: 0, y: 0, left: 0, top: 0, right: 390, bottom: 60, width: 390, height: 844 })
  const node = () => ({ innerHTML: '', focus() {}, getBoundingClientRect: area })
  const nodes = { toast: node(), decision: node(), fieldPins: node() }
  const box = {
    ...node(),
    dataset: {},
    open: false,
    firstChild: node(),
    addEventListener() {},
    setAttribute() {},
    querySelector: () => node(),
    showModal() {
      this.open = true
    },
    close() {
      this.open = false
    },
    replaceChildren() {
      this.innerHTML = ''
    },
  }
  const scope = {
    G,
    planning,
    v: {
      sel: u.at,
      mode: 'unit',
      opts: G.field(s, u),
      aim: null,
      busy: false,
      cam: { x: 0, y: 0, z: 1 },
      width: 390,
      height: 844,
    },
    panel: { open: false },
    Guide: { picked: () => false },
    SafeTap: { clear() {} },
    P: { actor: () => null },
    document: { createElement: () => box, body: { append() {}, classList: { add() {}, remove() {} } } },
    window: { addEventListener() {} },
    $: (id) => nodes[id],
    ic: () => '',
    pic: () => '',
    teamPic: () => '',
    house: () => '',
    battleLedger: () => '',
    canAct: () => true,
    over: () => false,
    looking: () => false,
    inView: () => true,
    active: () => G.unit(s, u.at),
    army: () => G.army(s, 0),
    rect: area,
    resize() {},
    paint() {},
    close() {},
    cancel() {},
    aim: (a) => aimed.push(a),
    commit: (a) => committed.push(a),
  }
  scope.session = { game: s, world: w, player: 0, room, tutorial, previewMoves: false, checkStep: false }
  const Tactics = createTactics(scope)
  const run = { Tactics, tap: createTap({ ...scope, Tactics }) }
  return {
    ...run,
    hit,
    box,
    committed,
    aimed,
    press: (tact) =>
      box.onclick({ target: { closest: () => ({ dataset: { tact } }) }, stopPropagation() {} }),
  }
}
for (const [name, how] of [
  ['Attack button', (t) => t.Tactics.open('attack')],
  ['enemy on the map', (t) => t.tap(t.hit.j)],
]) {
  test('Solo and pass & play: the ' + name + ' opens the strike and Strike commits it', () => {
    const t = table()
    how(t)
    A(t.box.open)
    A.match(t.box.innerHTML, /data-tact="commit"/)
    A.doesNotMatch(t.box.innerHTML, /Both sides plan at once/)
    t.press('commit')
    A(!t.box.open)
    A.deepEqual(t.committed, [t.hit])
  })
}
test('Online: a strike planned on an older round is dropped', () => {
  for (const [step, count] of [
    [0, 1],
    [1, 0],
  ]) {
    const room = { version: 4 },
      t = table({ room, planning: true })
    t.tap(t.hit.j)
    A.match(t.box.innerHTML, /Both sides plan at once/)
    room.version += step
    t.press('commit')
    A(!t.box.open)
    A.equal(t.committed.length, count)
  }
})
test('Practice voyage: tapping the rival previews the strike in the crew panel', () => {
  const t = table({ tutorial: {} })
  t.tap(t.hit.j)
  A(!t.box.open)
  A.deepEqual(t.aimed, [t.hit])
})
