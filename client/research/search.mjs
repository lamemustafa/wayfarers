import { roleArt } from '../setup/preset.mjs'
import { $, G, ic, panel } from '../runtime/core.mjs'
import { FirstPlay } from '../guide/first-round.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { Plates } from '../assets/images.mjs'
import { pin } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { purpose, questions } from './effects.mjs'
import { quote, currentGraph, subject } from './route.mjs'
import { researchArt } from './art.mjs'

function discoveryIndex({ returnToMap = false } = {}) {
  const graph = currentGraph(),
    income = G.income(session.game, session.player)[3],
    learned = (k) => G.has(session.game, session.player, k)
  const labels = ['Sea & ships', 'Armies & stone', 'Towns & harvests', 'Scouts & forests']
  const player = session.player
  const goalArt = {
    Food: 'plot2',
    Logs: 'woods5',
    Explore: roleArt(player, 0),
    Heal: roleArt(player, 8),
    Defend: roleArt(player, 1),
    Attack: roleArt(player, 2),
    Ships: roleArt(player, 3),
    Towns: 'town' + (8 + G.clan(session.game, player)),
    Ore: 'trade8',
    Train: roleArt(player, 5),
  }
  const art = researchArt()
  const artFor = (id) => {
    const family = ['fleet3', 'guild3', 'town6', 'woods7'][subject(graph, id)]
    return Plates[art[id] || family || 'trades4']
  }
  const goalNote = {
    Food: 'Farms & fish',
    Logs: 'Timber yards',
    Explore: 'Go farther',
    Heal: 'Help allies',
    Defend: 'Hold a town',
    Attack: 'Win fights',
    Ships: 'Sail & land',
    Towns: 'Grow faster',
    Ore: 'Mines & tools',
    Train: 'New crews',
  }
  // Saved turn notes can still refer to these discoveries by an earlier name.
  const former = {
    13: 'Breach',
    24: 'Oar banks',
    25: 'Pike drill',
    26: 'Cisterns',
    27: 'Wayfinding',
    28: 'Prize law',
    29: 'Counterweights',
    30: 'Star tables',
    31: 'Standards',
    33: 'Palisades',
    34: 'Great works',
    37: 'War train',
    38: 'Civic rolls',
  }
  const tags = {
    31: 'healer healing wounded injured doctor medic medicine health hp support restore recover cure flag banner',
    26: 'dry farm',
    30: 'science insight faster',
    0: 'ocean water boat fleet launch harbor harbour dock naval',
    1: 'mountains mining stone',
    2: 'grain fruit orchard food farm farming crop field wheat',
    3: 'road wood logs lumber tree timber yard forest grove',
    4: 'fishing food voyage',
    5: 'mountains highlands',
    6: 'settle colony trade cheaper',
    7: 'archer arrows ranged',
    8: 'boats fleet naval upgrade',
    9: 'siege defense',
    10: 'food grain mill',
    11: 'range logs',
    15: 'fleet ship counter',
    18: 'growth army draft',
    22: 'growth army draft',
    24: 'warships galleys ship boat fleet naval artillery siege blockade port',
    25: 'spear cavalry horse counter',
    27: 'explore scout fog',
    29: 'siege artillery',
    32: 'boat fleet ship beach',
    33: 'wall defence defense fort',
    36: 'guns cannon siege fleet naval',
    38: 'army space capacity beds troops',
  }
  const norm = (q) =>
    q
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean)
      .map((t) => t.replace(/ies$/, 'y').replace(/s$/, ''))
  const goal = pin(),
    returnTo = returnToMap ? session.focusTech : null
  const pinned =
    goal == null
      ? ''
      : btn(
          'node:' + goal,
          ic('flag', 18) +
            '<strong>' +
            G.tech[goal][0] +
            '<small>' +
            quote(goal, graph, income).line +
            '</small></strong>',
          'wide trackGoal'
        )
  const tracks = graph.roots
    .map((g) => {
      const label = labels[g] || G.tech[g][0]
      const route = graph.ids.filter((i) => subject(graph, i) === g)
      return (
        '<section><h3>' +
        label +
        '</h3>' +
        route
          .map((i) => {
            const [name, price, parents, desc, icon] = G.tech[i],
              done = learned(i),
              off =
                i >= 16 &&
                i < 24 &&
                G.oath(session.game, session.player) != null &&
                i % 4 !== G.oath(session.game, session.player) % 4
            const text = done
              ? 'Known'
              : off
                ? 'Closed'
                : parents.some((j) => !learned(j))
                  ? 'Needs ' +
                    parents
                      .filter((j) => !learned(j))
                      .map((j) => G.tech[j][0])
                      .join(' + ')
                  : i >= 16 && i < 20 && !G.chartered(session.game, session.player)
                    ? 'Grow a Town'
                    : FirstPlay.learn(i)
            const path = quote(i, graph, income)
            const priceText = done ? 'Learned' : off ? 'Tradition closed' : path.line
            const crew = G.unlock.indexOf(i)
            const recruit = crew < 0 ? '' : 'train recruit ' + G.roles[crew][0]
            const caption = crew < 0 ? name : name + ' · ' + G.roles[crew][0]
            const summary =
              done || path.closed
                ? priceText
                : path.eta + (path.next !== i ? ' · ' + G.tech[path.next][0] + ' first' : '')
            const marker =
              done || path.closed
                ? ic(done ? 'check' : 'lock', 20)
                : '<span class="goalCost" title="' +
                  path.sum +
                  ' Insight for the full path">' +
                  ic('idea', 16) +
                  path.sum +
                  '</span>'
            const terms = norm(
              [name, former[i] || '', purpose[i] || name, desc, tags[i] || '', label, recruit].join(' ')
            ).join(' ')
            return btn(
              'node:' + i,
              '<span class="discoveryArt"><img alt="" draggable="false" src="' +
                artFor(i) +
                '"></span>' +
                '<strong>' +
                (purpose[i] || name) +
                '<small class="sub">' +
                caption +
                ' · ' +
                summary +
                '</small></strong>' +
                marker,
              'row discoveryRow',
              'data-tech="' +
                i +
                '" data-text="' +
                terms +
                '" aria-label="' +
                (purpose[i] || name) +
                ' · ' +
                caption +
                ' · ' +
                priceText +
                ' · ' +
                text +
                '"'
            )
          })
          .join('') +
        '</section>'
      )
    })
    .join('')
  const topics = questions
    .map(([label, ids], i) => {
      if (!ids.some((id) => graph.ids.includes(id))) return ''
      return (
        '<button data-want="' +
        i +
        '" aria-label="' +
        label +
        '" aria-description="' +
        goalNote[label] +
        '"><img alt="" draggable="false" src="' +
        Plates[goalArt[label]] +
        '"><span><strong>' +
        label +
        '</strong><small>' +
        goalNote[label] +
        '</small></span></button>'
      )
    })
    .join('')
  const focus = returnTo ?? goal ?? session.focusTech ?? graph.ids[0]
  show(
    'index',
    'Research',
    '<div class="routeSearch"><div class="goalSearch"><input id="seek" type="search" autocomplete="off" placeholder="Search research" aria-label="Find research">' +
      btn(
        'node:' + focus,
        ic('tree', 18) + 'Tech tree',
        'researchMap',
        'id="researchMap" aria-label="Open the research map"'
      ) +
      '</div><button type="button" id="showGoals" hidden>‹ All goals</button><small class="goalHint" id="goalHint" hidden>◆ Total Insight</small>' +
      '</div><div id="goalStart">' +
      pinned +
      '<h3>What do you need?</h3><div id="goals">' +
      topics +
      '</div></div><div id="entries" hidden>' +
      tracks +
      '</div><p id="noMatch" hidden>Try a shorter word, like heal, farm or ship.</p>'
  )
  $('topic').insertAdjacentHTML(
    'afterend',
    '<div class="insight">' +
      ic('idea', 17) +
      ' ' +
      session.game.sides[player].stock[3] +
      ' Insight <span>+' +
      income +
      '/turn</span></div>'
  )
  const seek = $('seek')
  if (matchMedia('(pointer:fine)').matches) seek.focus({ preventScroll: true })
  const allRows = [...$('entries').querySelectorAll('button')]
  // Keep goal results in the order of the actions a player can take.
  // Keep the same controls for keyboard navigation, including the complete list.
  const parent = allRows.map((el) => el.parentElement)
  let topic = -1
  const filter = () => {
    for (let i = 0; i < allRows.length; i++) parent[i].append(allRows[i])
    $('entries').querySelector('.goalList')?.remove()
    if (topic >= 0) {
      const ordered = document.createElement('section')
      ordered.className = 'goalList'
      for (const id of questions[topic][1]) {
        const el = allRows.find((row) => Number(row.dataset.tech) === id)
        if (el) ordered.append(el)
      }
      $('entries').prepend(ordered)
    }
    const terms = norm(seek.value)
    for (const b of $('goals').children)
      b.setAttribute('aria-pressed', +b.dataset.want === topic ? 'true' : 'false')
    const browsingGoals = topic < 0 && !terms.length
    $('entries').hidden = browsingGoals
    $('goalStart').hidden = !browsingGoals
    $('topic').textContent = topic < 0 ? 'Research' : questions[topic][0]
    $('showGoals').hidden = $('goalHint').hidden = browsingGoals
    for (const b of $('entries').querySelectorAll('button'))
      b.hidden =
        topic >= 0
          ? !questions[topic][1].includes(+b.dataset.tech)
          : !terms.every((t) => b.dataset.text.includes(t))
    for (const g of $('entries').children) g.hidden = !g.querySelector('button:not([hidden])')
    $('noMatch').hidden = browsingGoals || !!$('entries').querySelector('button:not([hidden])')
    panel.scrollTop = 0
  }
  seek.oninput = () => {
    topic = -1
    filter()
  }
  for (const el of $('goals').children)
    el.onclick = () => {
      topic = topic === +el.dataset.want ? -1 : +el.dataset.want
      seek.value = ''
      filter()
      $('showGoals').focus({ preventScroll: true })
    }
  $('showGoals').onclick = () => {
    topic = -1
    seek.value = ''
    filter()
    $('goals').querySelector('button')?.focus({ preventScroll: true })
  }
  const buttons = () =>
    [...$('entries').querySelectorAll('button:not([hidden])')].filter((button) => !button.closest('[hidden]'))
  seek.onkeydown = (e) => {
    if (e.isComposing) return
    if (e.key === 'Enter') {
      e.preventDefault()
      buttons()[0]?.click()
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      ;(topic < 0 && !seek.value ? $('goals').children[0] : buttons()[0])?.focus()
    }
  }
  $('entries').onkeydown = (e) => {
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
    const all = buttons(),
      at = all.indexOf(e.target)
    if (at < 0) return
    e.preventDefault()
    const k = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : at + (e.key === 'ArrowUp' ? -1 : 1)
    const el = all[Math.min(k, all.length - 1)] || seek
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'nearest' })
  }
}

export { discoveryIndex }
