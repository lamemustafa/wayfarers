import { Plates } from '../assets/images.mjs'
import { AtlasSea } from '../render/atlas.mjs'
import { G, ic } from '../runtime/core.mjs'
import { btn } from '../ui/components.mjs'
import { atlasKeys } from '../ui/panning.mjs'
import { quickChange, purpose } from './effects.mjs'

// A selection shows its direct neighbours. A wide fork consumes another
// page in its own row, never another tier of tiny overlapping targets.
export function islands(pan, { graph, selected, art, earned, price, ready, plan, open }) {
  const start = graph.roots
  const parents = graph.parents(selected),
    next = graph.children(selected)
  const first = !parents.length
  const title = (k) => G.tech[k][0]
  const renderNode = (k, kind) => {
    const known = earned(k),
      chosen = k === selected,
      closed = graph.blocked(k)
    const cost = price(k)
    const state = known
      ? 'Learned'
      : closed
        ? 'Closed'
        : graph.pending(k)
          ? 'Town needed'
          : ready(k)
            ? 'Available'
            : graph.parents(k).every(earned)
              ? 'Cost'
              : 'Locked'
    const status = known
      ? ic('check', 16)
      : closed
        ? 'Closed'
        : (state === 'Locked' || graph.pending(k) ? ic('lock', 14) : ic('idea', 14)) + cost
    const main = art[k] || art[graph.group(k)] || 'trades4'
    const alt =
      title(k) +
      ' · ' +
      (purpose[k] || G.tech[k][3]) +
      ' · ' +
      state +
      (closed || known ? '' : ' · ' + cost + ' Insight')
    return btn(
      'node:' + k,
      `<span class="islandArt"><img alt="" draggable="false" src="${Plates[main]}"><span class="fee">${status}</span></span>
       <span class="islandName">${k === plan ? ic('flag', 15) : ''}${title(k)}<small>${known ? 'Learned' : closed ? 'Closed' : quickChange[k] || purpose[k] || ''}</small></span>`,
      'island' + (known ? ' learned' : '') + (closed ? ' excluded' : '') + (chosen ? ' selected' : ''),
      `data-island="${k}" data-kind="${kind}" aria-label="${alt.replaceAll('"', '&quot;')}" aria-pressed="${chosen}"`
    )
  }
  const pages = { parents: 0, next: 0, start: Math.max(0, Math.floor(start.indexOf(selected) / 4)) }
  const row = (ids, kind, label) => {
    const page = pages[kind] || 0
    const count = kind === 'start' ? 4 : 3
    const visible = ids.slice(page * count, (page + 1) * count)
    const more =
      ids.length > count
        ? `<button type="button" class="forkPage" data-fork="${kind}" aria-label="Show more ${label.toLowerCase()}">${page * count + 1}–${page * count + visible.length} of ${ids.length} · ${(page + 1) * count >= ids.length ? 'First' : 'More'}</button>`
        : ''
    return `<section class="islandRow ${kind}" aria-label="${label}"><div class="rowTitle"><span>${label}</span>${more}</div><div class="islandGroup" style="--count:${visible.length}">${visible.map((k) => renderNode(k, kind)).join('')}</div></section>`
  }
  const map = pan.querySelector('.routes'),
    sea = pan.querySelector('canvas')
  const draw = () => {
    if (!pan.isConnected || !map.clientWidth || !map.clientHeight) return
    const origin = map.getBoundingClientRect()
    const points = Array.from(map.querySelectorAll('[data-island]'), (el) => {
      const k = Number(el.dataset.island),
        r = el.querySelector('.islandArt').getBoundingClientRect()
      return {
        x: r.x + r.width / 2 - origin.x,
        y: r.y + r.height * 0.72 - origin.y,
        size: r.width,
        group: graph.group(k),
        focus: k === selected,
        parent: el.dataset.kind === 'parents',
        connected: ['parents', 'next'].includes(el.dataset.kind),
        done: earned(k),
      }
    })
    AtlasSea.chart(sea, origin.width, origin.height, points)
  }
  function render() {
    map.classList.toggle('threeRows', !first && !!next.length)
    map.innerHTML =
      (first
        ? row(start, 'start', 'Starting discoveries')
        : row(
            parents,
            'parents',
            parents.length === 1 ? 'Requires' : parents.length === 2 ? 'Requires both' : 'Requires all'
          ) + row([selected], 'focus', 'Selected')) +
      (next.length ? row(next, 'next', 'Paths from ' + title(selected)) : '')
    map.prepend(sea)
    draw()
  }
  pan.onclick = (e) => {
    const button = e.target.closest('[data-fork]')
    if (!button) return
    e.stopPropagation()
    const k = button.dataset.fork
    if (k === 'start') {
      open(start[(pages[k] + 1) * 4 >= start.length ? 0 : (pages[k] + 1) * 4])
      return
    }
    pages[k] = (pages[k] + 1) % Math.ceil((k === 'next' ? next : parents).length / 3)
    render()
    map.querySelector('[data-fork="' + k + '"]').focus({ preventScroll: true })
  }
  atlasKeys(pan, () => {
    open(graph.group(selected))
    document.querySelector('#panAtlas .selected')?.focus({ preventScroll: true })
  })
  render()
  const observer = new ResizeObserver(() => {
    if (!pan.closest('dialog[open]') || !pan.isConnected) {
      observer.disconnect()
      sea.width = sea.height = 1
    } else draw()
  })
  observer.observe(map)
}
