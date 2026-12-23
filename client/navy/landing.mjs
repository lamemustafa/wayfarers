import { $, G, P, S, ic, panel, put } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, pic, teamPic } from '../ui/components.mjs'
import { active } from '../runtime/selectors.mjs'
import { show } from '../ui/dialogs.mjs'
import { canAct } from '../runtime/mode.mjs'

// Compare beaches on the same painted world with the same fog as the board.
// Browsing does not move a crew, reveal tiles, or alter the saved camera.
function landingDesk(at) {
  if (!canAct() || v.busy || v.aim || v.mode !== 'unit') return
  const u = active(),
    rows = G.beaches(session.game, u)
  if (!rows.length) return
  const selected = Math.max(
    0,
    rows.findIndex((row) => row.a.j === at)
  )
  show(
    'beach',
    'Choose a landing',
    '<canvas id="inlet" width="880" height="484" role="img"></canvas>' +
      '<div class="coastTurn">' +
      btn('prevShore', '‹', 'key', 'aria-label="Previous beach"') +
      '<div id="coastName" aria-live="polite"></div>' +
      btn('nextShore', '›', 'key', 'aria-label="Next beach"') +
      '</div>' +
      '<div id="beachRead" aria-live="polite"></div><div id="ashore"></div>' +
      '<small class="tideNote">Red rings show visible rivals in range. Peaks can block shots. Rivals can move.</small>'
  )
  const chart = $('inlet'),
    ctx = chart.getContext('2d'),
    overlay = document.createElement('canvas')
  overlay.width = chart.width
  overlay.height = chart.height
  const layer = overlay.getContext('2d'),
    width = 440,
    height = 242
  const spots = []
  let index = selected
  function render(z) {
    index = (z + rows.length) % rows.length
    const row = rows[index],
      { a, strike: shot, role, cover, ranges, ready, capital, distance } = row
    const place = G.town(session.game, a.j)?.name || S.biomes[session.world.map[a.j]],
      steps = a.path.length
    const points = [u.at, ...a.path, ...(shot ? [shot.j] : [])].map((i) => session.world.C[i])
    const xs = points.map((c) => c.X),
      ys = points.map((c) => c.Y)
    const extent = (n) => Math.max(...n) - Math.min(...n),
      mid = (n) => (Math.max(...n) + Math.min(...n)) * 0.5
    const cam = {
      x: mid(xs),
      y: mid(ys) - 20,
      z: Math.min(0.91, (width - 92) / (extent(xs) || 1), (height - 94) / (extent(ys) || 1)),
    }
    const pos = (i) => [
      (session.world.C[i].X - cam.x) * cam.z + width / 2,
      (session.world.C[i].Y - cam.y) * cam.z + height / 2 + 5,
    ]
    P.draw({
      ...v,
      ctx,
      refreshArt: () => {
        if (ctx.canvas.isConnected && panel.open) render(index)
      },
      sky: layer,
      dpr: 2,
      width,
      height,
      cam,
      opts: [],
      grid: true,
      mode: 'land',
      sel: -1,
      aim: null,
      target: null,
      cursor: null,
      arrival: null,
      fx: null,
      motion: null,
      still: true,
    })
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(overlay, 0, 0)
    P.draw(v) // restore animation lists for the main board
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    ctx.lineCap = ctx.lineJoin = 'round'
    const stroke = (c, n) => {
      ctx.lineWidth = n
      ctx.strokeStyle = c
      ctx.stroke()
    }
    const ring = (i, r, bg, ink, n) => {
      const [x, y] = pos(i)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = bg
      ctx.fill()
      stroke(ink, n)
    }
    ctx.beginPath()
    for (const i of [u.at, ...a.path]) ctx.lineTo(...pos(i))
    stroke('#073a41', 7)
    ctx.setLineDash([3, 8])
    stroke('#fff0a5', 3)
    ctx.setLineDash([])
    spots.length = 0
    rows.forEach(({ a: other }, n) => {
      const [x, y] = pos(other.j)
      if (x < 13 || x > width - 13 || y < 13 || y > height - 13) return
      spots.push({ x, y, n })
      if (n !== index) {
        ring(other.j, 8, '#133e40', '#fff3ce', 2.5)
        ring(other.j, 3, '#fff3ce', '#fff3ce', 1)
      }
    })
    // Outline only currently visible opponents whose stationary reach covers this tile.
    for (const i of ranges) {
      const [cx, cy] = pos(i),
        dy = cy + 15 * cam.z,
        r = Math.max(9, 24 * cam.z)
      ctx.beginPath()
      ctx.ellipse(cx, dy, r, r * 0.62, 0, 0, Math.PI * 2)
      stroke('#fff2c6', 5)
      stroke('#9d3018', 3)
    }
    const [x, y] = pos(a.j)
    ring(a.j, 20, '#ffc74a', '#113b3d', 4)
    ring(a.j, 15, '#103f42', '#ffe286', 1.5)
    ctx.fillStyle = '#fff6de'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.font = 'bold 18px system-ui'
    ctx.fillText(String(index + 1), x, y)
    chart.setAttribute(
      'aria-label',
      'Beach ' + (index + 1) + ' of ' + rows.length + ' · ' + place + ' · ' + steps + ' steps'
    )
    put(
      'coastName',
      '<b>' +
        place +
        '</b><span>Beach ' +
        (index + 1) +
        ' of ' +
        rows.length +
        ' · ' +
        steps +
        (steps === 1 ? ' step' : ' steps') +
        '</span>'
    )
    const after = ready ? 'Can act' : a.pilot ? 'Gather only' : 'Turn ends'
    const enemy =
      shot &&
      (shot.wall ? G.town(session.game, shot.j).name : G.title(session.game, G.unit(session.game, shot.j)))
    const opening = shot
      ? (shot.kill && shot.wall
          ? 'Can take ' + enemy
          : enemy + ' · ' + (shot.wall ? 'wall ' : 'HP ') + shot.before + ' → ' + shot.after) +
        (shot.back ? ' · lose ' + shot.back + ' HP' : '')
      : distance != null
        ? distance + (distance === 1 ? ' tile to ' : ' tiles to ') + capital
        : ready
          ? 'Choose an order ashore'
          : a.pilot
            ? 'Pilot station · gather now'
            : 'Act next turn'
    const bonus = [
      a.rescue ? 'Lifeboat +' + a.rescue + ' HP' : '',
      a.special === 31 ? 'Marine · keep your action' : '',
      shot?.support ? 'Ship support +2' : '',
      shot?.forge ? 'Forging +' + shot.forge : '',
      shot?.assault ? 'Pair +2' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    put(
      'beachRead',
      '<div class="shoreCrew">' +
        pic(teamPic({ ...u, boat: false })) +
        '<div><b>' +
        role +
        ' · ' +
        after +
        '</b><strong>' +
        opening +
        '</strong>' +
        (bonus ? '<small>' + bonus + '</small>' : '') +
        '</div></div>' +
        '<div class="shoreRisk"><span>' +
        ic('guard', 17) +
        (cover ? 'Cover ' + cover : 'No cover') +
        '</span><span>' +
        ic('sword', 17) +
        ranges.length +
        (ranges.length === 1 ? ' rival in range' : ' rivals in range') +
        '</span></div>'
    )
    put('ashore', btn('previewGo:' + a.j, 'Land here' + (shot ? ' · choose attack next' : ''), 'wide main'))
  }
  const turn = $('coastName').parentElement
  turn.querySelectorAll('button').forEach((b, i) => {
    b.disabled = rows.length === 1
    b.onclick = () => render(index + (i ? 1 : -1))
  })
  turn.onkeydown = (e) => {
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault()
      render(index + (e.key === 'ArrowRight' ? 1 : -1))
    }
  }
  chart.onclick = (e) => {
    const rect = chart.getBoundingClientRect(),
      factor = Math.min(rect.width / width, rect.height / height),
      x = (e.clientX - rect.left - rect.width / 2) / factor + width / 2,
      y = (e.clientY - rect.top - rect.height / 2) / factor + height / 2
    const diff = (t) => Math.hypot(t.x - x, t.y - y),
      best = spots.slice().sort((a, b) => diff(a) - diff(b))[0]
    if (best && diff(best) < 26) render(best.n)
  }
  render(index)
}

export { landingDesk }
