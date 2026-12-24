import { Civic } from './models.mjs'
import { Kin } from '../people/customs.mjs'
import { $, G, P, panel } from '../runtime/core.mjs'

import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { pic } from '../ui/components.mjs'
import { seat } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { townPowers } from './benefits.mjs'
import { lineage } from '../guide/opening-plans.mjs'
import { watching } from '../runtime/mode.mjs'

/** @type {typeof import("../guide/coach.mjs").Guide} */
let Guide
export function bindSettlementsGrowth(ports) {
  ;({ Guide } = ports)
}

// Preview a single settlement against its own coast. Only painted information
// changes. Always restore the map's caches before the next animation frame.
function growthStudy() {
  const t = seat()
  if (!t || t.p !== session.player) return
  const now = Civic.grain(t),
    cl = G.clan(session.game, session.player),
    home = session.world.C[t.at],
    artboard = () => document.createElement('canvas')
  show(
    'growth',
    'Preview · ' + t.name,
    Guide.landmark(t) +
      `<div class="townStudy">
  <p class="growthIntro"><b>${t.grow} growth</b> · ${t.lvl < 3 ? G.milestone(t) - t.grow + ' more for ' + G.tiers[t.lvl + 1] : 'Final stage'}. ${t.lvl < 3 ? 'Gather or build nearby to grow this settlement. ' : ''}Growth stays here. Food is yours to spend.</p>
  <div class="look"><canvas id="lookout" width="960" height="624" role="img"></canvas><div id="ageName"></div></div>
  <div class="scaleLine"><label for="year">Growth <output id="ageValue" for="year"></output></label><button class="key" id="asBuilt">Reset to ${now}</button></div>
  <input type="range" min="0" max="12" step="1" value="${now}" id="year">
  <div class="epochs">${[0, 3, 7, 12].map((n) => `<button data-age="${n}">${G.tiers[G.tierAt(n)]}<small>${n}</small></button>`).join('')}</div>
  <div id="districts" aria-label="Preview city buildings" role="group">${['No perk', 'Citadel', 'Academy'].map((d, j) => `<button data-district="${j}">${d}</button>`).join('')}</div>
  <div id="hearthStory" aria-live="polite"></div>
  <div id="powers" aria-live="polite"></div>
  <details id="outfits"><summary>How the crews change</summary>
   <div id="uniforms"></div>
   <small class="studyTip">Your largest settlement sets the dress of these four crews. Town and City outfits change their look. Evolving a unit changes its abilities.</small>
  </details>
  <small class="studyTip">This preview won’t build anything or spend resources. ${now < 12 ? 'Gather or build to grow.' : 'This is the final stage.'}</small>
 </div>`
  )
  const canvas = $('lookout'),
    layer = artboard(),
    slider = $('year'),
    ctx = canvas.getContext('2d')
  layer.width = canvas.width
  layer.height = canvas.height
  let district = t.perk || 0
  function update() {
    const n = +slider.value,
      lvl = G.tierAt(n),
      m = { ...t, grow: n, lvl, perk: n < 7 ? 0 : district }
    const live = now === n && m.perk === (t.perk || 0),
      title = G.tiers[lvl],
      status = live ? 'Now' : 'Preview'
    $('ageName').textContent = status + ' · ' + title
    $('ageValue').value = n + ' / 12'
    slider.setAttribute('aria-valuetext', n + ' growth, ' + title + ', ' + status)
    for (const b of panel.querySelectorAll('[data-age]'))
      b.setAttribute('aria-pressed', G.tierAt(+b.dataset.age) === lvl)
    $('districts').hidden = lvl < 2
    for (const b of panel.querySelectorAll('[data-district]'))
      b.setAttribute('aria-pressed', +b.dataset.district === m.perk)
    $('powers').innerHTML =
      townPowers(t, n, !live) + (t.home === session.player ? lineage(t, m, lvl, !live) : '')
    const [landmark, road, people] = Civic.note(cl, m)
    const dress = (k, e) =>
      Kin.clothes(cl, k, e, lvl, G.has(session.game, session.player, Kin.study(session.game, cl))) ||
      (k === 4 ? (e ? 'summits' + (cl + 4) : 'craft' + cl) : (e ? 'guild' : 'fleet') + (4 * cl + k))
    $('uniforms').innerHTML =
      [0, 1, 2, 4]
        .map(
          (k) =>
            '<div><strong>' +
            G.roles[k][0] +
            '</strong>' +
            pic(dress(k, false)) +
            pic(dress(k, true)) +
            '</div>'
        )
        .join('') + '<span>Standard above · Evolved below</span>'
    const street = P.hasStreet(t.at) ? road : 'No land route yet'
    const detail = landmark + (m.perk ? ' · ' + ['', 'Citadel', 'Academy'][district] : '')
    canvas.setAttribute(
      'aria-label',
      status + ' of ' + t.name + ', ' + title + ' at ' + n + ' growth. ' + detail + '. ' + street
    )
    $('hearthStory').innerHTML =
      pic(Civic.citizen(cl, m)) +
      '<div><strong>' +
      detail +
      '</strong><br>' +
      people +
      '<br>' +
      street +
      '</div>'
    try {
      P.prepare(session.game, session.player, watching(), m)
      P.draw({
        ...v,
        s: session.game,
        ctx,
        refreshArt: () => {
          if (canvas.isConnected && panel.open) update()
        },
        sky: layer.getContext('2d'),
        width: 320,
        height: 208,
        dpr: 3,
        cam: { x: home.X, y: home.Y - 21, z: 1.56 },
        study: true,
        grid: false,
        opts: [],
        sel: -1,
        mode: 'land',
        aim: null,
        target: null,
        cursor: null,
        arrival: null,
        fx: null,
        motion: null,
        still: true,
      })
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(layer, 0, 0)
    } finally {
      P.prepare(session.game, session.player, watching())
      P.draw(v)
    }
  }
  slider.oninput = update
  for (const b of panel.querySelectorAll('[data-age]'))
    b.onclick = () => {
      slider.value = b.dataset.age
      update()
    }
  for (const b of panel.querySelectorAll('[data-district]'))
    b.onclick = () => {
      district = +b.dataset.district
      update()
    }
  $('asBuilt').onclick = () => {
    slider.value = now
    district = t.perk || 0
    update()
  }
  update()
}

export { growthStudy }
