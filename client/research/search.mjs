import { $, G, ic, panel } from '../runtime/core.mjs'
import { FirstPlay } from '../guide/first-round.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { pin } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { purpose, questions } from './effects.mjs'
import { quote, currentGraph, subject } from './route.mjs'

function discoveryIndex() {
  const graph = currentGraph(),
    income = G.income(session.game, session.player)[3],
    learned = (k) => G.has(session.game, session.player, k)
  const labels = ['Sea & ships', 'Armies & stone', 'Towns & harvests', 'Scouts & forests']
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
    returnTo = session.focusTech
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
            const terms = norm(
              [name, purpose[i] || name, desc, tags[i] || '', label, recruit].join(' ')
            ).join(' ')
            return btn(
              'node:' + i,
              ic(icon, 22) +
                '<strong>' +
                (purpose[i] || name) +
                '<small class="sub">' +
                caption +
                ' · ' +
                priceText +
                '</small></strong>' +
                ic(done ? 'check' : 'info', 17),
              'row',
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
    .map(([label], i) => '<button data-want="' + i + '" aria-pressed="false">' + label + '</button>')
    .join('')
  show(
    'index',
    'What do you need?',
    '<div class="routeSearch"><input id="seek" type="search" autocomplete="off" placeholder="Search a goal, crew, or discovery" aria-label="Find research">' +
      pinned +
      '</div><div id="goals">' +
      topics +
      '</div><p class="estimate">Choose what you want to do. Each result shows the steps and today’s total cost.</p><div id="entries">' +
      tracks +
      '</div><p id="noMatch" hidden>Try a shorter word, like heal, farm or ship.</p>' +
      btn('node:' + returnTo, 'Back to ' + G.tech[returnTo][0], 'wide')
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
    for (const b of $('entries').querySelectorAll('button'))
      b.hidden =
        topic >= 0
          ? !questions[topic][1].includes(+b.dataset.tech)
          : !terms.every((t) => b.dataset.text.includes(t))
    for (const g of $('entries').children) g.hidden = !g.querySelector('button:not([hidden])')
    $('noMatch').hidden = !!$('entries').querySelector('button:not([hidden])')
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
    }
  const buttons = () => [...$('entries').querySelectorAll('button:not([hidden])')]
  seek.onkeydown = (e) => {
    if (e.isComposing) return
    if (e.key === 'Enter') {
      e.preventDefault()
      buttons()[0]?.click()
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      buttons()[0]?.focus()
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
