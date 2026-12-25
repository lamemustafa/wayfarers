import { Plates } from '../assets/images.mjs'
import { AtlasSea } from '../render/atlas.mjs'
import { G, ic } from '../runtime/core.mjs'
import { btn } from '../ui/components.mjs'
import { atlasKeys } from '../ui/panning.mjs'
import { quickChange, purpose } from './effects.mjs'

// One scrollable tree. Each group of four shows a generation of related
// skills. All arrows come from catalog prerequisites, including other paths.
export function fullAtlas(pan, { graph, selected, art, earned, price, ready, plan, open, offset }) {
  const parents = graph.parents(selected),
    next = graph.children(selected)
  const onPath = new Set(graph.trail(selected).all)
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
       <span class="islandName">${k === plan ? ic('flag', 15) : ''}${title(k)}<small>${closed ? 'Closed' : quickChange[k] || purpose[k] || ''}</small></span>`,
      'island' +
        (ready(k) ? ' available' : '') +
        (onPath.has(k) ? ' onPath' : '') +
        (known ? ' learned' : '') +
        (closed ? ' excluded' : '') +
        (chosen ? ' selected' : ''),
      `data-island="${k}" data-kind="${kind}" aria-label="${alt.replaceAll('"', '&quot;')}" aria-pressed="${chosen}"`
    )
  }
  const map = pan.querySelector('.routes'),
    sea = pan.querySelector('canvas')
  // Keep related discoveries together and defer exclusive traditions to the
  // end. Hidden game modes have only the first four rows.
  const ids = [...graph.ids.filter((i) => i < 16 || i >= 24), ...graph.ids.filter((i) => i >= 16 && i < 24)]
  map.insertAdjacentHTML(
    'beforeend',
    ids
      .map((id) => renderNode(id, parents.includes(id) ? 'parents' : next.includes(id) ? 'next' : 'option'))
      .join('')
  )
  const draw = () => {
    if (!pan.isConnected || !map.clientWidth || !map.clientHeight) return
    const origin = map.getBoundingClientRect()
    const points = Array.from(map.querySelectorAll('[data-island]'), (el) => {
      const k = Number(el.dataset.island),
        r = el.querySelector('.islandArt').getBoundingClientRect()
      return {
        id: k,
        x: r.x + r.width / 2 - origin.x,
        y: r.y + r.height * 0.72 - origin.y,
        size: r.width,
        group: graph.group(k),
        focus: k === selected,
        parents: graph.parents(k),
        path: onPath.has(k),
        done: earned(k),
      }
    })
    AtlasSea.chart(sea, origin.width, origin.height, points)
  }
  atlasKeys(pan, () => {
    open(graph.roots[0])
    document.querySelector('#panAtlas .selected')?.focus({ preventScroll: true })
  })
  const observer = new ResizeObserver(draw)
  observer.observe(map)
  if (offset != null) pan.scrollTop = offset
  const el = map.querySelector('.selected')
  if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
