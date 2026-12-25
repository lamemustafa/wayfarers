import { $, G, ic, panel, planning } from '../runtime/core.mjs'
import { Sail } from '../online/planning.mjs'
import { session } from '../runtime/session.mjs'
import { btn, house, pic } from '../ui/components.mjs'
import { townReady } from '../runtime/selectors.mjs'
import { material } from '../economy/budget.mjs'
import { roleArt } from '../setup/preset.mjs'
import { quote } from '../research/route.mjs'

// In-room guidance. Private browser hints and read-only previews only.
// Only the ordinary game controls can issue orders or lock a plan.
// Short prompts calculated from the same legal actions as the order card.
// Never place an order, read another plan or persist anything in the game.
// These views have no order or network API. Keep advice private and conditional.
const Compass = (() => {
  const can = () => planning && session.room?.shared && Sail.actor()
  function read() {
    const land = G.mine(session.game, session.player),
      home = land.find((t) => t.home === session.player) || land[0]
    const vis = G.sight(session.game, session.player),
      rivals = session.game.units.filter((u) => u.p !== session.player && vis.has(u.at))
    const danger = rivals.filter((u) => !G.peaceful(session.game, session.player, u.p))
    const alarm = land.find((t) => G.alarm(session.game, t, vis))
    const blocked = [home, ...land].find((t) => t && danger.some((u) => session.world.dist(u.at, t.at) === 1))
    const near = danger.filter((u) => session.world.dist(u.at, home.at) <= 3)
    const villages = session.game.towns.filter((t) => vis.has(t.at) && t.p === -1)
    const capital = Object.values(session.game.sides[session.player].reports || {}).find(
      (t) => t.home === t.p && t.p >= 0 && t.p !== session.player
    )
    const h = session.game.sides[session.player],
      free = G.cap(session.game, session.player) - G.regular(session.game, session.player),
      skills = G.choices(session.game, session.player)
    const available = skills.filter((a) => G.afford(session.game, a))
    const quiet = Math.max(0, (session.game.quiet || 0) - session.game.round + 1)
    return {
      home,
      land,
      vis,
      rivals,
      danger,
      alarm,
      blocked,
      gate: blocked && G.city(session.game, blocked).find((a) => a.reliefGuard),
      near,
      villages,
      capital,
      h,
      free,
      available,
      skills,
      quiet,
    }
  }
  function ask(c) {
    if (c.gate) return c.blocked.name + ' is under siege. Who can hold the gate?'
    if (c.blocked) return c.blocked.name + ' can’t train. Can you break the siege?'
    if (c.alarm) return 'Can you protect the supplies reaching ' + c.alarm.name + '?'
    if (c.near.length) return 'If you march away, who protects ' + c.home.name + '?'
    if (!c.free) return 'All beds are full. Grow here or settle elsewhere?'
    if (c.villages.length) return 'Would a new town be worth higher research costs?'
    if (c.available.length && !c.h.study) return 'Which discovery would change what you can do?'
    if (!c.capital) return 'How far can you scout and still protect home?'
    return 'How will you reach a rival capital and keep your own?'
  }
  function nudge() {
    if (!can()) return ''
    return btn(
      'openings',
      '<span>' +
        ic('compass', 23) +
        '</span><span><b>Compare plans</b><small>' +
        ask(read()) +
        '</small></span>' +
        ic('next', 18),
      'whyNext'
    )
  }
  function signals() {
    const c = read(),
      { h, home, land, available, skills, alarm, blocked, capital, villages, near, free } = c
    const learned = (k) => G.has(session.game, session.player, k)
    const summary = capital ? capital.name + ' charted' : 'Rival capital unknown'
    const clue = capital
      ? 'You’ve found ' +
        capital.name +
        '. Look for a route a land crew can use. A ship can damage a wall but can’t capture the capital.'
      : 'Clouds hide rival crews and villages. A scout can reveal a route or spot trouble before it reaches home.'
    const explore = [
      summary,
      clue,
      'Moving farther can use up your attack. Compare new tiles with the risk of leaving home.',
      'guide:routes',
      'Compare moves',
    ]
    const fare = G.fare(session.game, session.player),
      label = villages.length
        ? villages.length + ' village' + (villages.length === 1 ? '' : 's') + ' in sight'
        : 'No free village in sight'
    const pinned = Sail.goal(),
      pin = pinned != null && !learned(pinned) ? pinned : null
    const known = Array.from(c.vis).map((i) => session.world.map[i])
    const relevant = [
      !G.income(session.game, session.player)[1] && known.includes(1) ? 3 : null,
      villages.length ? 6 : null,
      known.includes(2) ? 5 : null,
      known.includes(5) ? 0 : null,
      known.includes(0) || known.includes(3) ? 2 : null,
      known.includes(7) ? 1 : null,
      7,
    ].filter(Number.isInteger)
    const ranked = (xs) => relevant.map((i) => xs.find((a) => a.v === i)).find(Boolean) || xs[0]
    const ex = pin ?? (ranked(available) || ranked(skills))?.v
    const comparison = ex == null ? null : quote(ex).next
    let change = 'Settling can raise skill prices.'
    if (comparison != null && villages.length) {
      const chosen = villages[0]
      const trial = {
        ...session.game,
        towns: session.game.towns.map((t) => (t === chosen ? { ...t, p: session.player } : t)),
      }
      const current = G.price(session.game, session.player, comparison),
        next = G.price(trial, session.player, comparison)
      change =
        G.tech[comparison][0] +
        (next > current
          ? ' would cost ' + next + ' Insight instead of ' + current + '.'
          : ' would still cost ' + next + ' Insight.')
    }
    const expand = [
      label,
      villages.length
        ? 'A new town adds beds and a place to train. A crew must reach the flag with an action left.'
        : 'Look for flags in the clouds. While you search, gathering different resources near a town helps it grow and adds beds.',
      'Base cost · ' + material(fare) + '. ' + change + ' Growing an existing town keeps prices steady.',
      villages.length ? 'guide:places' : 'guide:town:' + home.at,
      villages.length ? 'Check settlement routes' : 'See how to grow ' + home.name,
    ]
    const why = {
      0: 'Reach a shoal and build a port to cross the water.',
      1: 'Mine rocky ground when you need Ore for Guards.',
      2: 'Turn fields into steady Food for training.',
      3: 'Riders move 3 tiles. A timber yard brings Logs every round.',
      5: 'Guards move 2 tiles. Mountains become routes and lookouts.',
      6: 'Stewards move 2 tiles. Founding towns costs less.',
      7: 'Bows can hit Guards from two tiles away.',
    }
    const example =
      ex == null
        ? 'Open the map to see future skills and what they need.'
        : G.tech[ex][0] +
          ' · ' +
          quote(ex).line.replace(' insight', ' Insight') +
          '. ' +
          (why[ex] || G.tech[ex][3])
    const study = [
      h.study
        ? 'Already studied'
        : available.length
          ? available.length === 1
            ? '1 skill ready'
            : 'Choose 1 of ' + available.length
          : h.stock[3] + ' Insight',
      example,
      h.study
        ? 'You get one discovery per round. Look ahead while you wait.'
        : available.length
          ? 'You can learn one skill per round. Spend now or save for something bigger.'
          : 'You can save Insight. Your first Town adds 1 Insight per round while it’s free of siege.',
      ex == null ? 'findTech' : 'node:' + ex,
      ex == null ? 'Browse research' : 'Inspect ' + G.tech[ex][0],
    ]
    const watch = !blocked && alarm && G.watch(session.game, alarm),
      ready = watch && G.afford(session.game, watch)
    const defense = [
      blocked
        ? blocked.name + ' besieged'
        : alarm
          ? 'Post at risk'
          : near.length
            ? near.length + ' near home'
            : c.quiet
              ? 'Truce through round ' + session.game.quiet
              : 'Wall ' + home.wall + ' / ' + G.maxwall(home),
      c.gate
        ? 'A crew on the gate takes hits before the wall. You can hire a Guard here once under siege.'
        : blocked
          ? 'An enemy beside ' +
            blocked.name +
            ' stops training. Attacking may reopen training. If the enemy holds, your hire will fail and cost nothing.'
          : alarm
            ? ready
              ? 'Town Watch costs 2 Food and 1 Log. It can move and strike near a post now, then leaves.'
              : 'A post is threatened or missed a delivery. Check what’s visible before you send a crew.'
            : near.length
              ? 'A rival is within three tiles of ' +
                home.name +
                '. One enemy beside your town can stop recruitment.'
              : c.quiet
                ? 'The opening truce gives you time to scout. A trained crew can move and fight next round.'
                : 'Your capital is ' +
                  home.name +
                  '. Lose it and you’re out. Enemies can approach through clouds.',
      c.gate
        ? 'Check the price or move a crew back if one can reach.'
        : ready
          ? 'Calling the watch uses the town’s training turn.'
          : 'Keep someone near home for a quicker response, or send them out to discover more land.',
      c.gate ? 'schoolAt:' + blocked.at : blocked ? 'town:' + blocked.at : alarm ? 'posts' : 'cities',
      c.gate
        ? 'Defend gate'
        : blocked
          ? 'Show ' + blocked.name
          : alarm
            ? 'Inspect posts'
            : 'Check towns and training',
    ]
    return { c, items: [explore, expand, study, defense] }
  }
  function plans() {
    const { c, items } = signals()
    const icons = [
      pic(roleArt(session.player, 0)),
      pic(house(c.home)),
      ic('idea', 30),
      pic(roleArt(session.player, 1)),
    ]
    const labels = ['Explore', 'Expand', 'Research', 'Defend']
    return (
      '<div class="weigh"><h3>' +
      ask(c) +
      '</h3><div class="forks">' +
      items
        .map(([info], i) =>
          btn(
            'weigh:' + i,
            icons[i] + '<span><b>' + labels[i] + '</b><small>' + info + '</small></span>',
            'fork',
            'aria-controls="trade" aria-expanded="false"'
          )
        )
        .join('') +
      '</div><div id="trade" aria-live="polite"><small>Choose a plan to see what you gain and give up.</small></div></div>'
    )
  }
  function open(i) {
    if (!can() || panel.dataset.kind !== 'openings' || !panel.open || !$('trade')) return
    const buttons = [...panel.querySelectorAll('.fork')]
    const hide = buttons[i].getAttribute('aria-expanded') === 'true'
    buttons.forEach((b, j) => b.setAttribute('aria-expanded', !hide && i === j ? 'true' : 'false'))
    if (hide) {
      $('trade').innerHTML = '<small>Choose a plan to see what you gain and give up.</small>'
      return
    }
    const [info, why, cost, code, label] = signals().items[i]
    $('trade').innerHTML =
      '<div class="give"><p>' +
      why +
      '</p><p>' +
      cost +
      '</p>' +
      btn(code, label + ic('next', 17), 'whyGo') +
      '</div>'
    $('trade').scrollIntoView({ block: 'nearest' })
  }
  function training() {
    if (!can()) return ''
    const open = townReady(),
      h = session.game.sides[session.player],
      bed = G.cap(session.game, session.player) - G.regular(session.game, session.player),
      vac = G.vacancies(h)
    const ready =
      open.length +
      (open.length === 1 ? ' open site' : ' open sites') +
      ' · ' +
      h.draft +
      (h.draft === 1 ? ' recruit' : ' recruits')
    const copy = open.length
      ? !vac && h.draft && bed
        ? 'Up to ' +
          Math.min(open.length, h.draft, bed) +
          ' hires now, one per site. They share the same supplies.'
        : 'Training uses shared beds and supplies. Check each site for costs.'
      : bed === 0
        ? 'Grow a settlement or build a port to add beds.'
        : !h.draft && !vac
          ? 'You need a recruit as well as food and equipment.'
          : 'Check the reason next to each settlement.'
    return '<div class="musterLine"><b>' + ready + '</b><small>' + copy + '</small></div>'
  }
  function other(t) {
    if (!can()) return ''
    const found = townReady().filter((q) => q.at !== t.at)
    if (!found.length) return ''
    return detailFor(found)
  }
  function detailFor(list) {
    return list.length === 1
      ? btn(
          'schoolAt:' + list[0].at,
          'Train elsewhere',
          'main',
          'aria-label="Compare recruits at ' + list[0].name + '"'
        )
      : btn('cities', 'Train elsewhere', 'main')
  }
  function board(table) {
    if (!table || !table.rows?.length) return ''
    const rows = table.rows
      .map((r) => {
        const marks = [
          ['Villages seen', r.found, 1],
          ['Skills learned', r.study, 2],
        ]
        if (!table.partial)
          marks.push(
            ['Settlements founded', r.founded, 4],
            ['Growth levels', r.growth, 2],
            ['Capitals taken', r.flags, 12]
          )
        const name = G.peoples[r.clan][0]
        return (
          '<details class="laurel' +
          (r.p === session.player ? ' mine' : '') +
          '"><summary><b>' +
          r.rank +
          '</b>' +
          pic('roots' + r.clan) +
          '<span><strong>' +
          name +
          (r.p === session.player ? ' · You' : '') +
          '</strong><small>' +
          r.status +
          ' · ' +
          (r.bot ? 'Bot' : 'Player') +
          '</small></span><strong>' +
          r.pts +
          ' pts</strong>' +
          ic('next', 14) +
          '</summary><div>' +
          marks
            .map(
              ([label, n, k]) =>
                '<div><span>' + label + '</span><span>' + n + ' × ' + k + '</span><b>' + n * k + '</b></div>'
            )
            .join('') +
          '</div></details>'
        )
      })
      .join('')
    return (
      '<section class="finishTable"><h3>Final standings</h3>' +
      rows +
      '<small>Tap a tribe for points. ' +
      (table.rows.some((r) => r.status === 'Winner')
        ? 'Capturing the last capital wins, even with fewer points.'
        : 'No winner. Surviving tribes rank first.') +
      ' Points rank players with the same result. Ties share a place.</small>' +
      (table.partial
        ? '<small>This older match only scores village sightings and learned skills. Starting skills don’t count.</small>'
        : '') +
      '</section>'
    )
  }
  return { plans, open, nudge, training, other, board }
})()

export { Compass }
