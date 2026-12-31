import { Plates } from '../assets/images.mjs'
import { G, ic } from '../runtime/core.mjs'
import { btn } from '../ui/components.mjs'
import { atlasKeys } from '../ui/panning.mjs'
import { purpose } from './effects.mjs'
import { paths, seats, tradition } from './paths.mjs'
import { subject } from './route.mjs'

// The same miniature scenery as the board, kept clear of the routes and
// hidden from assistive technology. Only labeled destinations are interactive.
const headlands = [
  ['country4', 'harbor4'],
  ['woods7', 'country1'],
  ['habitat8', 'cove10'],
  ['woods4', 'woods1'],
]
const landscape = (a) =>
  headlands[a]
    .map(
      (key) => `<span class="headland" aria-hidden="true"><img draggable="false" src="${Plates[key]}"></span>`
    )
    .join('')

function fullAtlas(pan, { graph, selected, art, earned, price, ready, plan, open, offset }) {
  const wide = graph.ids.length > 16
  const parents = graph.parents(selected),
    next = graph.children(selected)
  const trail = graph.trail(selected),
    onPath = new Set(trail.all),
    steps = !graph.blocked(selected) && trail.remaining.length > 1 ? trail.remaining : []
  const title = (k) => G.tech[k][0]
  const lane = (k) => subject(graph, k)
  const picture = (k) => `<img alt="" draggable="false" src="${Plates[art[k] || art[lane(k)] || 'trades4']}">`

  const renderNode = (k) => {
    const known = earned(k),
      closed = graph.blocked(k),
      open = !known && !closed && !graph.pending(k) && graph.parents(k).every(earned)
    const state = known
      ? 'Learned'
      : closed
        ? 'Closed'
        : graph.pending(k)
          ? 'Town needed'
          : ready(k)
            ? 'Available'
            : open
              ? 'Cost'
              : 'Locked'
    const cost = known || closed ? '' : price(k)
    // Requirements from this path are already drawn as lines.
    const elsewhere = closed || known ? [] : graph.parents(k).filter((a) => !earned(a) && lane(a) !== lane(k))
    const words =
      (steps.includes(k) ? 'Step ' + (steps.indexOf(k) + 1) + ' of ' + steps.length + '. ' : '') +
      (plan === k ? 'Pinned. ' : '') +
      title(k) +
      ' · ' +
      (purpose[k] || G.tech[k][3]) +
      ' · ' +
      state +
      (cost ? ' · ' + cost + ' Insight' : '') +
      (elsewhere.length ? ' · Also needs ' + elsewhere.map(title).join(' and ') : '')
    const [row, column] = seats[k] || []
    return btn(
      'node:' + k,
      `<span class="islandArt"><span class="shoal"><img alt="" draggable="false" src="${Plates.woods8}"></span>${picture(k)}<span class="fee">${known ? ic('check', 15) : closed ? ic('lock', 15) : ic(open ? 'idea' : 'lock', 13) + cost}</span></span>
       <span class="islandName">${k === plan ? ic('flag', 14) : ''}${title(k)}${closed ? '<small>Closed</small>' : ''}${elsewhere.map((a) => `<small data-path="${lane(a)}">+ ${title(a)}</small>`).join('')}</span>
       ${steps.includes(k) ? '<i class="stepNumber">' + (steps.indexOf(k) + 1) + '</i>' : ''}`,
      'island' +
        (known ? ' learned' : closed ? ' excluded' : ready(k) ? ' available' : open ? ' within' : ' locked') +
        (onPath.has(k) ? ' onPath' : '') +
        (k === selected ? ' selected' : ''),
      `data-island="${k}" data-kind="${parents.includes(k) ? 'parents' : next.includes(k) ? 'next' : 'option'}"` +
        (wide && row ? ` style="grid-row:${row};grid-column:${column}/span 2"` : '') +
        ` aria-label="${words.replaceAll('"', '&quot;')}" aria-pressed="${k === selected}"`
    )
  }

  const current = lane(selected)
  const members = paths.map((_, a) => graph.ids.filter((k) => lane(k) === a))
  // A path tab opens the first discovery that still matters there.
  const entry = (ids) =>
    ids.find(ready) ??
    ids.find((k) => !earned(k) && !graph.blocked(k) && !graph.pending(k) && graph.parents(k).every(earned)) ??
    ids[0]
  const map = pan.querySelector('.routes')
  map.classList.toggle('short', !wide)
  map.innerHTML = members
    .map((ids, a) => {
      const line = ids.filter((k) => !tradition(k)),
        vows = ids.filter(tradition)
      return `<section class="path${a === current ? ' current' : ''}" data-path="${a}" aria-label="${paths[a]} path">
      <h3>${paths[a]}<span>${ids.filter(earned).length} of ${ids.length}</span></h3>
      ${wide ? landscape(a) : ''}
      <div class="pathCards">${line.map(renderNode).join('')}</div>
      ${vows.length ? `<div class="vows"><b>Tradition <small>pick one of four</small></b>${vows.map(renderNode).join('')}</div>` : ''}
      <svg class="pathLinks" aria-hidden="true"></svg></section>`
    })
    .join('')
  const tabs = document.querySelector('.pathTabs')
  if (tabs)
    tabs.innerHTML = members
      .map((ids, a) => {
        const needed = steps.filter((k) => lane(k) === a && a !== current)
        const badge = needed.length
          ? '<i class="stepNumber">' +
            (steps.indexOf(needed[0]) + 1) +
            (needed.length > 1 ? '+' + (needed.length - 1) : '') +
            '</i>'
          : picture(a)
        return btn(
          'node:' + (a === current ? selected : (needed[0] ?? entry(ids))),
          `${badge}<span><b>${paths[a]}</b><small>${ids.filter(earned).length}/${ids.length}</small></span>`,
          'pathTab',
          `data-path="${a}" aria-pressed="${a === current}" aria-label="${paths[a]} path, ${ids.filter(earned).length} of ${ids.length} learned${needed.length ? '. Also needed: ' + needed.map(title).join(', ') : ''}"`
        )
      })
      .join('')

  const draw = () => {
    if (!pan.isConnected) return
    for (const path of map.querySelectorAll('.path')) {
      if (!path.clientWidth) continue
      const origin = path.getBoundingClientRect()
      const box = new Map(
        Array.from(path.querySelectorAll('[data-island]'), (el) => {
          const r = el.getBoundingClientRect()
          const label = el.querySelector('.islandName').getBoundingClientRect()
          return [
            Number(el.dataset.island),
            { x: r.x + r.width / 2 - origin.x, top: r.y - origin.y + 14, foot: label.bottom - origin.y - 3 },
          ]
        })
      )
      let lines = ''
      for (const [k, to] of box)
        for (const a of graph.parents(k)) {
          const from = box.get(a)
          if (!from || tradition(k)) continue
          const turn = from.foot + (to.top - from.foot) * 0.45
          const kind = onPath.has(k) && onPath.has(a) ? 'trail' : earned(a) ? 'known' : ''
          const d = `M${from.x} ${from.foot} C${from.x} ${turn + 7} ${to.x} ${turn - 7} ${to.x} ${to.top}`
          lines += `<path class="wake" d="${d}"/><path class="${kind}" d="${d}"/>`
        }
      path.querySelector('.pathLinks').innerHTML = lines
    }
  }
  atlasKeys(
    pan,
    () => {
      open(graph.roots[0])
      document.querySelector('#panAtlas .selected')?.focus({ preventScroll: true })
    },
    (path) => {
      for (const el of map.children) el.classList.toggle('current', el === path)
      for (const tab of tabs?.children || [])
        tab.setAttribute('aria-pressed', tab.dataset.path === path.dataset.path)
      draw()
    }
  )
  new ResizeObserver(draw).observe(map)
  draw()
  if (offset != null) pan.scrollTop = offset
  const chosen = map.querySelector('.selected')
  const path = chosen.closest('.path')
  const top = path.getBoundingClientRect().top - pan.getBoundingClientRect().top
  if (top >= pan.clientHeight || (top < 0 && graph.roots.includes(selected))) pan.scrollTop += top
  chosen.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

export { fullAtlas }
