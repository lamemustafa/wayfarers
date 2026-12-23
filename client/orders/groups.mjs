import { Sound } from '../audio/effects.mjs'
import { G, S, ic, panel } from '../runtime/core.mjs'
import { Guide } from '../guide/coach.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { btn, cost, names, pic, teamPic } from '../ui/components.mjs'
import { army, moored, rally, ready, standby } from '../runtime/selectors.mjs'
import { add, toast } from '../ui/notifications.mjs'
import { save } from '../persistence/local.mjs'
import { center } from '../map/camera.mjs'
import { close, show } from '../ui/dialogs.mjs'
import { secondCoast } from '../guide/opening-plans.mjs'
import { choose, sync } from '../runtime/selection.mjs'
import { canGroup, kiteBrief, scoutLink } from '../map/scout.mjs'
import { marchButton } from './march.mjs'
import { snapshot } from './feedback.mjs'
import { canAct } from '../runtime/mode.mjs'
import { sailChart, legText, showContact } from './routes.mjs'

function ordersDesk(move = true, work = true, sail = true) {
  if (!canAct() || v.busy || session.game.style !== 'dominion') return
  const { to, reason, march, harvest, supply } = G.fieldPlan(session.game, rally(), moored())
  const tag =
    to == null
      ? ''
      : reason === 'kite'
        ? 'the kite'
        : session.game.sides[session.player].reports[to]?.name || S.biomes[session.world.map[to]]
  const n = harvest.filter((a) => a.k === 'gather').length
  const ships = march.filter((a) => G.unit(session.game, a.i).boat),
    foot = march.filter((a) => !G.unit(session.game, a.i).boat)
  const picked = march.filter((a) => (G.unit(session.game, a.i).boat ? sail : move)),
    readyWork = work && n
  const head =
    reason === 'kite'
      ? 'Follow the kite'
      : reason === 'guard'
        ? 'Reinforce ' + tag
        : reason === 'capital'
          ? 'To ' + tag
          : reason === 'flag'
            ? 'Rally at ' + tag
            : 'Look for the capital'
  const why =
    reason === 'kite'
      ? 'The crew can guide a march until the end of this turn.'
      : reason === 'guard'
        ? 'A rival is within 3 tiles. Troops already there stay put.'
        : reason === 'capital'
          ? 'A melee crew on land must take the capital.'
          : reason === 'flag'
            ? 'Following your flag.'
            : 'Explore first. Tap a known tile and preview a group move.'
  const todo = ready().flatMap((u) => {
    const a = G.field(session.game, u)
    return a.some((t) => t.k === 'hit')
      ? [{ u, text: 'Attack' }]
      : a.some((t) => t.k === 'promote')
        ? [{ u, text: 'Promote' }]
        : a.some((t) => t.k === 'perk')
          ? [{ u, text: 'Choose a City perk' }]
          : []
  })
  const changes = picked.length + (readyWork ? harvest.length : 0)
  const toggle = (which, yes, icon, name, line) =>
    btn(
      'toggleBatch:' + which,
      ic(icon, 23) +
        '<strong>' +
        name +
        '<small class="sub">' +
        line +
        '</small></strong><b>' +
        (yes ? '✓' : '–') +
        '</b>',
      'batchChoice row',
      'aria-pressed="' + yes + '"'
    )
  const included = (move ? 1 : 0) + (work ? 2 : 0) + (sail && ships.length ? 4 : 0)
  let text =
    '<div class="fieldHead"><strong>' +
    head +
    '</strong><p>' +
    why +
    '</p></div>' +
    scoutLink() +
    secondCoast() +
    kiteBrief()
  if (ships.length)
    text += toggle(
      included ^ 4,
      sail,
      'ship',
      'Sail ' + ships.length + (ships.length === 1 ? ' ship' : ' ships'),
      'Stay at sea · land manually'
    )
  if (foot.length)
    text += toggle(
      included ^ 1,
      move,
      'flag',
      'March ' + foot.length + (foot.length === 1 ? ' crew' : ' crews'),
      'Stay on land'
    )
  if (n)
    text += toggle(
      included ^ 2,
      work,
      'food',
      'Gather with ' + n + (n === 1 ? ' Steward' : ' Stewards'),
      supply
        .map((v, k) => (v ? '+' + v + ' ' + names[k].toLowerCase() : ''))
        .filter(Boolean)
        .join(' · ')
    )
  if (march.length || n)
    text +=
      sailChart(picked, to) + '<p class="estimate">New contact stops the group. No attacks or spending.</p>'
  if (sail && ships.length && changes > ships.length)
    text += btn(
      'batch:4',
      'Sail ' + ships.length + (ships.length === 1 ? ' ship' : ' ships') + ' only',
      'wide'
    )
  if (changes)
    text +=
      btn('batch:' + included, 'Give ' + changes + (changes === 1 ? ' order' : ' orders'), 'wide main') +
      '<small class="estimate">Check the route before sending.</small>'
  else if (!march.length && !n)
    text +=
      '<p>No routine orders. Crews near rivals, wounded crews at 2 HP or less, banners and the home garrison stay behind.</p>'
  if (march.length || n) {
    let rows = picked.map((a) => {
      const u = G.unit(session.game, a.i)
      return (
        '<li>' +
        G.title(session.game, u) +
        ' · ' +
        legText(a, to) +
        ' · ' +
        (a.stop ? 'rests' : 'can act') +
        '</li>'
      )
    })
    if (work)
      rows = rows.concat(
        harvest
          .filter((a) => a.k === 'gather')
          .map(
            (a) =>
              '<li>' +
              S.biomes[session.world.map[a.i]] +
              ' · +' +
              a.amount +
              ' ' +
              names[a.stock].toLowerCase() +
              '</li>'
          )
      )
    if (rows.length)
      text +=
        '<details class="revealOrders"><summary>Review crews</summary><ul>' +
        rows.join('') +
        '</ul></details>'
  }
  if (todo.length)
    text +=
      '<h3>Needs your decision</h3>' +
      todo
        .slice(0, 3)
        .map(({ u, text }) =>
          btn(
            'select:' + u.at,
            pic(teamPic(u)) +
              '<strong>' +
              G.title(session.game, u) +
              '<small class="sub">' +
              text +
              '</small></strong>' +
              ic('next', 16),
            'row'
          )
        )
        .join('')
  if (to != null) text += btn('focus:' + to, 'Show ' + tag, 'wide')
  text += btn('roster', 'All units', 'wide') + btn('legend', 'Map key & previews', 'wide')
  show('batch', 'Field orders', text)
}

function issueOrders(bits) {
  if (!canAct() || v.busy || panel.dataset.kind !== 'batch' || !panel.open) return
  const before = snapshot(),
    out = G.carryOrders(session.game, rally(), moored(), bits & 1, bits & 2, bits & 4)
  if (!out) return ordersDesk()
  before.orders = out.orders
  session.history.push(before)
  session.game = out.state
  v.s = session.game
  v.aim = v.target = v.fx = v.motion = null
  close()
  const line =
    (out.stopped ? 'New sighting · ' : '') +
    [
      out.marched ? out.marched + ' moved' : '',
      out.gathered ? out.gathered + ' gathered' : '',
      ...out.gain.map((n, k) => (n ? '+' + n + ' ' + names[k].toLowerCase() : '')),
    ]
      .filter(Boolean)
      .join(' · ')
  add(line)
  Sound.play(out.stopped ? 'sword' : out.marched ? 'go' : 'work')
  choose()
  if (out.stopped) {
    const i = out.orders.at(-1).j
    v.sel = i
    v.mode = 'unit'
  }
  sync()
  center(v.sel, true)
  const seen = showContact(out)
  save()
  toast(seen || line, seen ? 3200 : 2500)
}

function musterCrews() {
  if (!canAct()) return
  const here = ready(),
    at = rally(),
    cmd = session.game.style === 'dominion',
    collection = cmd ? G.chores(session.game, moored()) : []
  const totals = [0, 0, 0, 0]
  for (const a of collection) if (a.k === 'gather') totals[a.stock] += a.amount
  const queue = at != null ? G.column(session.game, at, moored()) : []
  const repeat =
    at == null
      ? ''
      : `<div class="marchline">${btn('column:' + at, ic('flag', 20) + 'Review march to ' + (session.game.sides[session.player].reports[at]?.name || S.biomes[session.world.map[at]]), 'wide')}${btn('forget', 'Clear', 'key')}</div>` +
        (queue.length
          ? btn(
              'advance:' + at,
              'Continue march · ' + queue.length + (queue.length === 1 ? ' unit' : ' units'),
              'wide main'
            )
          : '<p class="caption">March paused. No safe moves toward the flag.</p>')
  const harvest = collection.length
    ? btn('collect', ic('food', 20) + 'Gather nearby ' + cost(totals), 'wide gold') +
      '<small class="caption">Free Stewards take up to one safe step and gather. No building or spending.</small>'
    : ''
  const tag = (u) => {
    const b = G.lamp(session.game, u.at),
      town = G.town(session.game, u.at) || G.port(session.game, u.at)
    if (b) return b.name
    if (town) return town.name
    const nearest = [...(session.game.lights || G.mine(session.game, session.player))].sort(
      (a, b) => session.world.dist(a.at, u.at) - session.world.dist(b.at, u.at)
    )[0]
    return session.world.dist(nearest.at, u.at) + ' from ' + nearest.name
  }
  show(
    'crews',
    'Your units',
    Guide.routeButton() +
      (canGroup() ? btn('orders', ic('flag', 19) + ' Field orders', 'wide main') : '') +
      repeat +
      harvest +
      (at == null ? marchButton(v.sel) : '') +
      '<p class="caption">Ready means this crew still has a move or a choice. Tap its name to find it.</p>' +
      army()
        .sort((a, b) => Number(here.includes(b)) - Number(here.includes(a)))
        .map((u) => {
          const a = G.field(session.game, u),
            move = a.find((a) => a.raid && G.afford(session.game, a)),
            can = here.includes(u)
          const text = standby(u)
            ? 'On watch'
            : move
              ? 'Skybreak'
              : a.some((b) => b.k === 'promote')
                ? 'Promote'
                : a.some((b) => b.k === 'hit')
                  ? 'Strike'
                  : can
                    ? u.moved
                      ? 'Act now'
                      : 'Ready'
                    : u.born === session.game.round
                      ? 'Training'
                      : u.done
                        ? 'Acted'
                        : u.fast
                          ? 'Long move'
                          : u.moved
                            ? 'Moved'
                            : a.length
                              ? 'Need stock'
                              : 'No route'
          return btn(
            'crewGo:' + u.at,
            pic(teamPic(u)) +
              '<strong>' +
              G.title(session.game, u) +
              ' · ' +
              u.hp +
              ' HP<small class="sub">' +
              tag(u) +
              '</small></strong><b>' +
              text +
              '</b>',
            'row ' + (can ? '' : 'tired')
          )
        })
        .join('') +
      btn('goal', 'Victory conditions', 'wide')
  )
}

export { issueOrders, musterCrews, ordersDesk }
