import { Optics } from '../render/optics.mjs'
import { $, G, P, S, put } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn, folk } from '../ui/components.mjs'
import { over } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { challenge } from '../setup/share.mjs'
import { preset } from '../setup/preset.mjs'

function story() {
  if (!over() || !session.game.frames) return
  const frames = session.game.frames
  show(
    'tale',
    'The voyage of ' + folk(session.player)[5],
    '<canvas id="post" width="1200" height="1000" aria-label="Map at the selected dusk"></canvas><div class="scrub">' +
      btn('backframe', '‹', 'key', 'aria-label="Previous dusk"') +
      '<input id="tide" aria-label="Dusk" type="range" min="0" max="' +
      (frames.length - 1) +
      '" value="' +
      (frames.length - 1) +
      '">' +
      btn('nextframe', '›', 'key', 'aria-label="Next dusk"') +
      '</div><p id="storyline" aria-live="polite"></p>' +
      btn('post', 'Save this map as PNG', 'wide main') +
      btn('score', 'Standings', 'wide') +
      challenge()
  )
  const el = $('post'),
    x = el.getContext('2d'),
    land = P.chartLand()
  function render() {
    const n = +$('tide').value,
      f = frames[n],
      last = frames[n - 1],
      here = session.game.events.slice(last?.events || 0, f.events)
    const words = {
      break: 'raided',
      arrival: 'reached',
      light: 'lit',
      fly: 'flew to',
      settle: 'settled',
      port: 'opened a port for',
      capture: 'captured',
      kill: 'won a battle near',
      perk: 'crowned',
      evolve: 'evolved at',
      salvage: 'found a relic near',
    }
    const focus =
      here.find((e) => e[2] === 'break') ||
      here.find((e) => e[2] === 'capture') ||
      here.find((e) => e[2] === 'light' || e[2] === 'perk') ||
      here.at(-1)
    const name = (i) =>
      G.lamp(session.game, i)?.name ||
      G.town(session.game, i)?.name ||
      [...session.game.lights].sort((a, b) => session.world.dist(i, a.at) - session.world.dist(i, b.at))[0]
        .name
    const line = !n
      ? 'A new coast. The towers were dark.'
      : n === frames.length - 1
        ? session.game.winner === -1
          ? 'The final tide split the coast.'
          : folk(session.game.winner)[0] +
            (session.game.reason === 'alignment'
              ? ' held through two dusks.'
              : session.game.reason === 'time'
                ? ' led at the final tide.'
                : ' captured the capital.')
        : focus
          ? folk(focus[1])[0] + ' ' + words[focus[2]] + ' ' + name(focus[3]) + '.'
          : 'The crews regrouped.'
    const label = n ? 'Dusk ' + f.r : 'Landfall',
      caption = label + ' · ' + line
    put(
      'storyline',
      caption +
        ' ' +
        f.scores.map(([points, l], p) => folk(p)[0] + ' ' + l + ' lights, ' + points + ' pts').join(' · ')
    )
    x.fillStyle = '#102f35'
    x.fillRect(0, 0, 1200, 1000)
    function write(str, px, py, k, c = '#fff4cd', font = 'Georgia') {
      x.font = 'bold ' + k + 'px ' + font
      x.fillStyle = c
      x.fillText(str, px, py, 1110)
    }
    write('Wayfarers', 40, 73, 60)
    write(
      'S T A R W A K E     /     ' +
        S.lands[session.game.land].toUpperCase() +
        '     /     ' +
        label.toUpperCase(),
      405,
      65,
      26,
      '#ffce67',
      'system-ui'
    )
    x.drawImage(land, 34, 105, 1132, 682)
    const xy = (i) => [
      34 + (session.world.C[i].X * 1132) / session.world.width,
      105 + (session.world.C[i].Y * 682) / session.world.height,
    ]
    function dot(i, p, r) {
      const [a, b] = xy(i)
      x.beginPath()
      x.arc(a, b, r, 0, Math.PI * 2)
      x.fillStyle = p < 0 ? '#153e38' : folk(p)[3]
      x.fill()
      x.lineWidth = r > 10 ? 4 : 2
      x.strokeStyle = '#fffae0'
      x.stroke()
    }
    for (const [i, p] of f.units) dot(i, p, 6)
    for (const [i, p, k] of f.towns) {
      const [a, b] = xy(i)
      Optics.badge(
        x,
        (k === 3 ? 'summits' : 'town') +
          (k === 3 ? G.clan(session.game, p) : 4 * k + G.clan(session.game, p)),
        a - 58,
        b - 76,
        116,
        116
      )
      dot(i, p, 11)
    }
    for (let j = 0; j < f.lights.length; j++) {
      const b = session.game.lights[j],
        [a, y] = xy(b.at)
      dot(b.at, f.lights[j], 21)
      write('★', a - 14, y + 10, 31, '#ffe177', 'system-ui')
    }
    write(line, 40, 851, 42)
    write(
      f.scores.map(([n, l], p) => folk(p)[0] + '   ' + l + ' ★   ' + n + ' pts').join('      ·      '),
      40,
      906,
      27,
      '#ffce67',
      'system-ui'
    )
    write('Play this coast     ' + preset(), 40, 963, 26, '#cae6dc', 'system-ui')
  }
  $('tide').oninput = render
  render()
}
function savePost() {
  const anchor = document.createElement('a')
  anchor.download = 'Starwake-' + session.game.seed + '-' + $('tide').value + '.png'
  anchor.href = $('post').toDataURL('image/png')
  anchor.click()
}

export { savePost, story }
