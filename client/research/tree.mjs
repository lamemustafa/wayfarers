import { Plates } from '../assets/images.mjs'
import { Kin } from '../people/customs.mjs'
import { AtlasSea } from '../render/atlas.mjs'
import { $, G, ic, panel } from '../runtime/core.mjs'
import { Sail } from '../online/planning.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, pic } from '../ui/components.mjs'
import { active, pin } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { myInsight } from '../online/access.mjs'
import { craft } from '../orders/labels.mjs'
import { comboNote } from './combinations.mjs'
import { kitNames } from '../guide/opening-plans.mjs'
import { atlasKeys } from '../ui/panning.mjs'
import { roleArt } from '../setup/preset.mjs'
import { canAct } from '../runtime/mode.mjs'
import { discoveryBenefit, purpose, quickChange } from './effects.mjs'
import { quote } from './route.mjs'

function research(j) {
  const h = session.game.sides[session.player],
    study = G.choices(session.game, session.player),
    war = session.game.style === 'dominion',
    vow = G.oath(session.game, session.player)
  if (!war && session.focusTech >= 16) session.focusTech = 0
  const plan = pin(),
    planOpen =
      plan != null &&
      !G.has(session.game, session.player, plan) &&
      !(vow != null && plan >= 16 && plan < 24 && plan % 4 !== vow % 4)
  if (j == null && planOpen) j = plan
  if (j == null) {
    const front = [
      [2, 3, 0, 1],
      [1, 3, 2, 0],
      [0, 4, 2, 3],
      [3, 2, 1, 0],
      [0, 3, 2, 1],
    ][session.game.land]
    const list = study.filter(myInsight)
    j =
      list.find((a) => a.v >= 16 && a.v < 24)?.v ??
      front.find((k) => list.some((a) => a.v === k)) ??
      list[0]?.v ??
      study[0]?.v ??
      session.focusTech
  }
  session.focusTech = j
  const earned = (n) => G.has(session.game, session.player, n),
    links = new Set([j]),
    trace = (n) =>
      G.tech[n][2].forEach((p) => {
        links.add(p)
        trace(p)
      })
  trace(j)
  const cl = G.clan(session.game, session.player)
  const art = [
    roleArt(session.player, 3),
    'trade8',
    'trades4',
    'woods0',
    'craft9',
    'woods6',
    'craft0',
    roleArt(session.player, 2),
    'town' + (12 + cl),
    'trade9',
    craft(0, 2),
    roleArt(session.player, 0),
    'guild3',
    roleArt(session.player, 1),
    'craft12',
    roleArt(session.player, 2, true),
    'fleet3',
    'fleet5',
    'town6',
    'fleet14',
    'guild3',
    'guild5',
    'summits2',
    'guild14',
    roleArt(session.player, 9),
    roleArt(session.player, 5),
    'invention8',
    roleArt(session.player, 7),
    'trades15',
    roleArt(session.player, 6),
    'invention9',
    roleArt(session.player, 8),
    'harbor' + (4 + cl),
    'invention10',
    'invention11',
    'woods7',
    'invention' + cl,
    'battalion' + (4 * cl + 1),
    'invention' + (12 + cl),
    roleArt(session.player, 2, true),
  ]
  art[Kin.study(session.game, cl)] = 'guilds' + (4 + cl)
  const blocked = (k) => k >= 16 && k < 24 && vow != null && 16 + (k % 4) !== vow
  const pending = (k) => k >= 16 && k < 24 && !G.chartered(session.game, session.player) && vow == null
  const dia = war ? 1480 : 1392,
    r = dia / 2
  const limit = war ? 40 : 16
  const pos = (k) => {
    const tier = Math.floor(k / 4),
      [d, offset] = war
        ? [
            [112, 0],
            [278, 0],
            [448, 0],
            [624, 0],
            [278, -31],
            [448, -29],
            [278, 31],
            [448, 29],
            [624, -23],
            [624, 23],
          ][tier]
        : [
            [112, 0],
            [278, 0],
            [448, 0],
            [624, 0],
          ][tier]
    const a = (((k % 4) * 90 - 135 + offset) * Math.PI) / 180
    return [r + Math.cos(a) * d, r + Math.sin(a) * d]
  }
  let edges = '',
    nodes = '',
    route = '',
    dots = ''
  G.tech.slice(0, limit).forEach(([title, base, parents, what, icon], k) => {
    const ready = parents.every(earned) && !blocked(k) && !pending(k),
      done = earned(k),
      hot = links.has(k),
      [x, y] = pos(k),
      n = G.price(session.game, session.player, k)
    dots += `<circle cx="${x}" cy="${y}" r="${k === j ? 43 : 25}" fill="${k === j ? '#ffba48' : done ? '#8ef8ba' : hot ? '#ffe6a9' : ready ? '#fff1c6' : '#61918f'}"/>`
    for (const t of parents.length ? parents : [-1]) {
      const [a, b] = t < 0 ? [r, r] : pos(t)
      if (t >= 0 && t % 4 !== k % 4 && !hot) continue
      const l = Math.hypot(x - a, y - b),
        f = (t < 0 ? 44 : 36) / l,
        g = 38 / l
      const d = `M${a + (x - a) * f} ${b + (y - b) * f} Q${(a + x) * 0.5 + (b - y) * 0.087} ${(y + b) * 0.5 + (x - a) * 0.087} ${x + (a - x) * g} ${y + (b - y) * g}`
      if (hot) route += `<path class="track" d="${d}"/><path class="wire pathOn" d="${d}"/>`
      else edges += `<path class="wire ${t >= 0 && earned(t) ? 'pathDone' : ''}" d="${d}"/>`
    }
    const priceTag = done ? ic('check', 15) : blocked(k) ? '×' : (ready ? ic('idea', 15) : ic('lock', 13)) + n
    nodes += btn(
      'node:' + k,
      `<span class="seal"><span class="cameo model${k}"><img alt="" draggable="false" src="${Plates[art[k]]}"></span><i>${priceTag}</i></span><span class="name">${plan === k ? '⚑ ' : ''}${title}<small>${quickChange[k]}</small></span>`,
      'node ' +
        (done ? 'got' : ready ? 'available' : 'locked') +
        (k === j ? ' active' : hot ? ' route' : '') +
        (k >= 16 && k < 24 ? ' vow' : '') +
        (blocked(k) ? ' closed' : ''),
      `style="left:${x}px;top:${y}px" aria-label="${title} · ${quickChange[k]} · ${done ? ' learned' : blocked(k) ? ' excluded' : (ready ? ' ' : ' locked ') + n + ' insight'}" aria-pressed="${k === j}"`
    )
  })
  const [title, base, parents, what] = G.tech[j],
    n = G.price(session.game, session.player, j),
    chosen = study.find((a) => a.v === j),
    missing = parents.filter((i) => !earned(i))

  const next = G.tech.map((t, k) => (t[2].includes(j) ? k : -1)).filter((k) => k >= 0 && (k < 16 || war))
  const total = [...links].reduce(
    (sum, k) => sum + (earned(k) ? 0 : G.price(session.game, session.player, k)),
    0
  )
  const label = earned(j)
    ? 'Already learned'
    : blocked(j)
      ? 'Closed by ' + G.tech[vow][0]
      : pending(j)
        ? 'Reach 3 growth in any hamlet first.'
        : !canAct()
          ? 'Study on your turn'
          : h.study
            ? 'Already learned one this round.' +
              (h.stock[3] < n ? ' Need ' + (n - h.stock[3]) + ' more Insight.' : '')
            : h.stock[3] < n
              ? 'Need ' + (n - h.stock[3]) + ' more Insight'
              : ''
  let keys = blocked(j)
    ? '<div class="statusNote">' + label + '</div>'
    : missing.length
      ? '<div class="needs">Needs ' +
        missing.map((k) => btn('node:' + k, G.tech[k][0], 'key')).join(' + ') +
        '</div>'
      : label
        ? '<div class="statusNote">' + label + '</div>'
        : btn(
            'study:' + j,
            (j >= 16 && j < 20 ? 'Choose ' : 'Learn ') +
              title +
              '<small>Pay ' +
              n +
              ' Insight · ' +
              (h.stock[3] - n) +
              ' left</small>',
            'wide main payStudy'
          )
  const future = {
    ...session.game,
    sides: session.game.sides.map((h, p) =>
      p !== session.player
        ? h
        : j >= 31
          ? { ...h, extra: [...(h.extra || []), j] }
          : { ...h, learned: h.learned | (1 << j) }
    ),
  }
  const { change, how } = discoveryBenefit(j, future)
  const u = active(),
    moveCount = (g) => G.field(g, u).filter((a) => a.k === 'go').length
  const delta =
    !earned(j) && !missing.length && u?.p === session.player && !u.done && !u.moved
      ? moveCount(future) - moveCount(session.game)
      : 0
  const chain = [],
    visit = (i) => {
      if (!earned(i) && !chain.includes(i)) {
        G.tech[i][2].forEach(visit)
        chain.push(i)
      }
    }
  visit(j)
  const nextStep = chain[0],
    firstCost = G.price(session.game, session.player, nextStep ?? j),
    shortfall = Math.max(0, firstCost - h.stock[3])
  const income = G.income(session.game, session.player)[3],
    wait = Math.max(Number(!!h.study), Math.ceil(shortfall / Math.max(1, income)))
  const planText = wait === 1 ? 'next turn' : 'in ' + wait + ' turns'
  if (missing.length && !blocked(j)) {
    const forward = G.tech[nextStep][0]
    keys =
      '<div class="needs">Needs ' +
      missing.map((k) => btn('node:' + k, G.tech[k][0], 'key')).join(' + ') +
      '</div>' +
      btn('node:' + nextStep, 'View ' + forward + ' ' + ic('next', 17), 'wide main')
  }
  const follow =
    !earned(j) && !blocked(j) && (!session.room || Sail.enabled())
      ? btn(
          'pin:' + j,
          ic('flag', 16) + (plan === j ? 'Pinned' : 'Pin goal'),
          'pinButton',
          'aria-pressed="' + (plan === j) + '"'
        )
      : ''
  if (Sail.enabled() && missing.length && !blocked(j)) keys = Sail.steps(chain)
  if (Sail.enabled() && earned(j)) keys = Sail.learned(j) || keys
  const estimate = quote(j),
    other = planOpen && plan !== j ? quote(plan) : null
  const summary =
    blocked(j) || earned(j)
      ? ''
      : missing.length
        ? Sail.enabled()
          ? 'Path · ' + estimate.sum + ' Insight · ' + estimate.line.split(' · ')[1]
          : chain.length + ' discoveries · ' + estimate.line
        : wait && !pending(j)
          ? estimate.line
          : ''
  const compareGoal = other
    ? btn(
        'node:' + plan,
        ic('flag', 17) + '<strong>' + G.tech[plan][0] + '<small>' + other.line + '</small></strong>',
        'wide trackGoal'
      )
    : ''

  const unlock = next.length
    ? '<div class="leads">Leads to ' +
      next
        .map((k) =>
          btn('node:' + k, G.tech[k][0] + ' · ' + G.price(session.game, session.player, k) + ' Insight')
        )
        .join('') +
      '</div>'
    : ''
  const group = v.mode === 'unit' && u?.p === session.player ? G.kind(session.game, u) : 0
  const combos = G.ascents
    .map((a, k) =>
      (war ? k % 10 === group && v.mode === 'unit' && u?.p === session.player : k < 5) && a[1].includes(j)
        ? btn('guild:' + k, a[0] + ' ↗', 'quick')
        : null
    )
    .filter(Boolean)
    .join('')
  const warning =
    j >= 16 && j < 20 && !blocked(j) && !earned(j)
      ? '<div class="trade">Choose carefully. This locks the other three traditions.</div>'
      : ''
  const compare =
    war && vow == null && G.chartered(session.game, session.player)
      ? btn('pledges', 'Compare all 4 traditions', 'wide compare')
      : ''
  const overhead = G.burden(session.game, session.player, j)
  const coords = `0 0 ${dia} ${dia}`
  const cross = `<path d="M 20 ${r} H ${dia - 20} M ${r} 20 V ${dia - 20}" stroke="#efdda8" opacity=".15"/>`
  const box = `<div class="folio"><div class="reserve"><svg id="finder" viewBox="${coords}" aria-label="Jump to a discovery" role="img">${cross}${dots}<rect id="windowBox" fill="#ffde9222" stroke="#ffedb4" stroke-width="22" rx="30"/></svg>
 ${btn('centerAtlas', ic('center', 18) + 'Center', 'atlasButton', 'aria-label="Center map"')}
 ${btn('findTech', 'By goal', 'atlasButton byGoal', 'aria-label="Find research by goal"')}
 ${btn('overview', 'All ' + limit + ' ›', 'atlasButton allTech', 'aria-label="Browse all ' + limit + ' discoveries and the research key"')}
 ${btn('guild', v.mode === 'unit' && u?.p === session.player ? G.roles[group][0] + ' skills' : 'Evolutions', 'toGuild')}</div>
 <div class="mapFrame"><span class="dragResearch" aria-hidden="true">↔ Drag for more</span><div id="panAtlas" tabindex="0" aria-label="Drag the islands to explore. Select a discovery to trace its route.">
 <div class="tree canopy" style="width:${dia}px;height:${dia}px"><svg viewBox="${coords}" aria-hidden="true">${edges}${route}</svg>${nodes}</div></div>
 </div></div>
 <div class="study">
 <div class="techTitle"><strong>${title}</strong><b>${earned(j) ? 'Learned' : n + ' Insight'}</b>${follow}</div>
 <div class="benefit">${pic(art[j])}<div><strong>${purpose[j]}</strong><span>${change}</span></div></div>
 ${delta > 0 ? '<div class="canReach">Your ' + G.title(session.game, u) + ' can reach ' + delta + ' more ' + (delta === 1 ? 'tile' : 'tiles') + ' from here.</div>' : ''}
 ${summary ? '<div class="studyWait">' + summary + '</div>' : ''}${warning}${keys}${compareGoal}
 <details class="howStudy"><summary>How to use ${title}</summary><p>${how}</p>${j === Kin.study(session.game, cl) ? '<p>Your Riders and Stewards also wear ' + kitNames[cl] + '. Their clothes show your progress.</p>' : ''}<p>Spend Insight on one discovery per turn. You keep any left over. A new town can raise the price.</p></details>
 ${summary || compareGoal ? '<small class="estimate">Estimate for the whole path at current prices and income.</small>' : ''}
 ${war && overhead ? '<div class="atlasTax">Your extra towns add ' + overhead + ' Insight to the price.</div>' : ''}
 ${comboNote(j)}${compare}${unlock}${combos ? '<div class="leads">For this ' + G.roles[group][0] + ' ' + combos + '</div>' : ''}</div>`
  show('tree', 'Research', box)
  $('topic').insertAdjacentHTML(
    'afterend',
    '<div class="insight">' + h.stock[3] + ' Insight <span>+' + income + '/turn</span></div>'
  )
  panel.querySelector('.canopy').prepend(
    AtlasSea.chart(
      dia,
      Array.from({ length: limit }, (_, k) => pos(k))
    )
  )
  const pan = $('panAtlas'),
    eye = $('windowBox')
  atlasKeys(
    pan,
    Array.from({ length: limit }, (_, k) => pos(k)),
    j,
    research
  )
  const locate = () => {
    for (const [key, n] of Object.entries({
      x: pan.scrollLeft,
      y: pan.scrollTop,
      width: pan.clientWidth,
      height: pan.clientHeight,
    }))
      eye.setAttribute(key, n)
  }
  const centerAt = ([x, y]) => {
    pan.scrollLeft = x - pan.clientWidth / 2
    pan.scrollTop = y - pan.clientHeight / 2
    locate()
  }
  pan.onscroll = locate
  centerAt(G.tech[j][2].length ? pos(j) : [r, r + 11])
  panel.querySelector('[data-op=centerAtlas]').onclick = () => centerAt([r, r + 11])
  $('finder').onclick = (e) => {
    const b = e.currentTarget.getBoundingClientRect(),
      x = ((e.clientX - b.left) * dia) / b.width,
      y = ((e.clientY - b.top) * dia) / b.height
    centerAt([x, y])
  }
  let grab = null,
    drag = false
  pan.onpointerdown = (e) => {
    drag = false
    if (e.pointerType === 'mouse' && e.button === 0)
      grab = [e.clientX, e.clientY, pan.scrollLeft, pan.scrollTop]
  }
  pan.onpointermove = (e) => {
    if (!grab || !e.buttons) return
    const [x, y, a, b] = grab
    if (Math.abs(x - e.clientX) + Math.abs(y - e.clientY) > 6) {
      drag = true
      pan.setPointerCapture(e.pointerId)
    }
    if (drag) {
      pan.scrollLeft = a + x - e.clientX
      pan.scrollTop = b + y - e.clientY
    }
  }
  pan.onpointerup = pan.onpointercancel = () => (grab = null)
  pan.addEventListener(
    'click',
    (e) => {
      if (drag) {
        drag = false
        e.stopPropagation()
        e.preventDefault()
      }
    },
    true
  )
}

export { research }
