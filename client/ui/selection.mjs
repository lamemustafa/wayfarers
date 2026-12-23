import { $, G, S, ic, planning, put } from '../runtime/core.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { Compass } from '../guide/strategy.mjs'
import { FirstPlay } from '../guide/first-round.mjs'
import { aimLabel } from '../combat/targeting.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { amountName, btn, costText, folk, house, pic, teamPic } from './components.mjs'
import { active, army, moored, over, ready, seat, standby, townReady } from '../runtime/selectors.mjs'
import { gameTitle } from './notifications.mjs'
import { growthLine } from '../settlements/benefits.mjs'
import { actionState } from '../orders/readiness.mjs'
import { knownSide } from '../objectives/progress.mjs'
import { lampArt, lampState } from '../objectives/lights.mjs'
import { portPrice, shoreStatus } from '../navy/ports.mjs'
import { looking } from '../online/access.mjs'
import { waitingCard } from '../online/waiting.mjs'
import { craft, label, siteGain } from '../orders/labels.mjs'
import { chooseOrder } from '../orders/options.mjs'
import { options, orderKey } from '../orders/available.mjs'
import { model } from '../units/evolution.mjs'
import { nextChoice } from '../orders/next.mjs'
import { short } from '../economy/shortage.mjs'
import { canAct } from '../runtime/mode.mjs'

function card() {
  if (looking()) return waitingCard()
  const { mode, sel: i, aim: a, opts } = v,
    t = seat(),
    u = active()
  let title = '',
    desc = '',
    image = '',
    keys = '',
    career = '',
    k = session.world.map[i]
  const detail = (key, txt, css = '') =>
    btn(key, txt, css, key === 'cycle' ? 'aria-label="Choose another target"' : '')
  if (over()) {
    title = gameTitle()
    desc = 'Turn ' + session.game.round
    keys = detail('score', 'Standings', 'main')
  } else if (!canAct()) {
    title = session.room
      ? session.room.sending
        ? 'Sending moves'
        : session.game.turn >= session.game.humans
          ? 'Bots playing'
          : 'Player ' + (session.game.turn + 1) + '’s turn'
      : knownSide(session.game.turn)
        ? folk(session.game.turn)[0]
        : 'Beyond the fog'
    desc = session.room
      ? session.game.sides[session.player].dead
        ? 'You’re out · watching'
        : 'You’re Player ' + (session.player + 1) + ' · ' + folk(session.player)[0]
      : 'Rivals are moving'
    keys = session.room ? detail('invite', session.room.shared ? 'Your room' : 'Room links') : ic('flag', 29)
  } else if (a) {
    const e = G.unit(session.game, a.j),
      b = G.town(session.game, a.j),
      shots = opts.filter((o) => o.k === 'hit')
    title = e
      ? G.title(session.game, e)
      : b.name + (a.tower ? ' · Tower −' + a.tower : a.bypass ? ' · Bypass' : '')
    desc =
      (planning ? 'If still here · ' : '') +
      (e ? 'Target HP ' : 'Wall ') +
      a.hp0 +
      ' → ' +
      (a.hp0 - a.hit) +
      ' · ' +
      (a.back ? 'Hits back −' + a.back : 'No hit back') +
      ' · <span style="white-space:nowrap">You ' +
      u.hp +
      ' → ' +
      a.left +
      '</span>'

    image = e ? teamPic(e) : house(b)
    keys =
      detail('cancel', 'Back') +
      (shots.length > 1 ? detail('cycle', 'Targets') : '') +
      detail(
        'strike',
        a.kill && a.wall
          ? 'Capture'
          : a.splash?.length
            ? 'Burst −' + a.hit
            : 'Strike −' +
              a.hit +
              (a.assault || a.isolated
                ? '<span class="gain">' + (a.assault ? 'Pair +2' : 'Alone +2') + '</span>'
                : ''),
        'attack'
      )
  } else if (mode === 'unit' && u?.p === session.player && u.patrol != null) {
    title = 'Town watch'
    image = teamPic(u)
    const hit = opts.some((o) => o.k === 'hit')
    desc = u.done
      ? 'Off duty at turn end'
      : hit
        ? 'One strike · this turn'
        : opts.length
          ? 'Move up to 2 · then strike'
          : 'No target in reach'
    keys =
      (hit ? detail('aim', aimLabel(), 'attack') : '') +
      detail('watchInfo', 'Duty') +
      detail('cities', 'Towns')
  } else if (mode === 'unit' && u?.p === session.player) {
    const shots = opts.some((a) => a.k === 'hit'),
      all = options(),
      rank = all.some((a) => a.k === 'promote'),
      charter = all.some((a) => a.k === 'charter'),
      air = all.filter((a) => a.k === 'fly'),
      acts = all.filter((a) => !['promote', 'charter', 'fly'].includes(a.k))
    const move = G.speed(session.game, u),
      k = session.world.map[i],
      job = acts.find((o) => o.k === 'settle' || o.k === 'salvage')
    title = G.title(session.game, u) + (u.rank ? ' ' + ['', 'I', 'II'][u.rank] : '')
    image = teamPic(u)
    const tip =
      u.done && session.history.at(-1)?.order?.k === 'hit' && session.history.at(-1).order.i === u.at
        ? 'Attacked · ready next turn'
        : standby(u)
          ? 'On watch'
          : k === 5 && !u.boat && !shots
            ? u.done
              ? 'Wading · acted'
              : acts.some((o) => o.k === 'port')
                ? 'Wading · ' +
                  (G.gains(
                    session.game,
                    acts.find((o) => o.k === 'port')
                  )?.amount
                    ? 'port +1 growth'
                    : 'can build')
                : 'Wading · ' + actionState(u, true)
            : shots
              ? u.moved
                ? 'Moved · Can attack'
                : 'Attack range ' + G.reach(session.game, u)
              : rank
                ? 'Promote'
                : job?.k === 'settle'
                  ? t.name
                  : actionState(u, true)
    const step = opts.some((a) => a.k === 'go' && a.path.length === 1 && !a.stop)
    const teach =
      step &&
      session.game.round <= 3 &&
      !session.tutorial &&
      !shots &&
      !u.done &&
      !u.moved &&
      !u.boat &&
      !standby(u) &&
      !job
    const learnMove =
      teach && !rank && !charter && !air.length && acts.filter((o) => o.k !== 'evolve').length <= 1
    desc =
      '♥ ' +
      u.hp +
      '/' +
      G.hp(u) +
      ' · ' +
      (learnMove && session.checkStep
        ? 'Tap a tile to check it'
        : teach
          ? session.previewMoves
            ? 'Tap a tile to preview'
            : 'Tap a footprint, then act'
          : tip)
    if (air.length)
      keys += detail(
        'flight',
        air.some((a) => a.raid) ? 'Skybreak' : 'Fly',
        air.some((a) => a.raid) ? 'attack' : 'main'
      )
    if (rank) keys += detail('rank', 'Promote', 'gold')
    if (shots) keys += detail('aim', aimLabel(), 'attack')
    if (Tactics.support(u)) keys += detail('healing', 'Heal<small>At round end</small>', 'careKey')
    if (session.game.style === 'dominion' && u.boat && opts.some((a) => a.land))
      keys += detail('beaches', 'Beaches', 'main')
    if (charter) keys += detail('charters', 'Upgrade port<small>+1 crew slot</small>', 'gold')
    const picks = acts.filter((o) => o.k !== 'evolve' && o.k !== 'signal')
    if (picks.some((o) => o.k === 'project')) keys += detail('work', 'Build here', 'gold')
    else if (
      k === 9 &&
      !t &&
      !session.game.works[i] &&
      !picks.some((o) => o.k === 'project') &&
      !u.done &&
      !u.fast
    )
      keys += detail('work', 'Open land')
    const wind = acts.find((o) => o.k === 'signal')
    const jobOrder = picks.find((o) => o.k === 'upgrade' || o.k === 'build')
    const compare = !!wind || !!jobOrder || (G.lastWatch(session.game) && !u.done && (shots || !!jobOrder))
    keys += picks
      .filter((o) => o.k !== 'project' && (!compare || o !== jobOrder))
      .map(chooseOrder)
      .join('')
    if (
      k === 5 &&
      !u.boat &&
      !G.port(session.game, i) &&
      !G.lamp(session.game, i) &&
      !session.game.works[i] &&
      !picks.some((o) => o.k === 'port')
    )
      keys += detail('portHelp:' + i, 'Port guide')
    if (!keys && !jobOrder && t?.p === session.player) keys = detail('town:' + i, 'Manage', 'main')
    if (u.sky) keys = detail('orders', 'Field orders', 'main') + keys
    if (!compare && !keys && !opts.some((o) => o.k === 'go') && ready().length) {
      const nextUp = nextChoice(),
        nextUnit = nextUp?.[1] === 'unit' ? G.unit(session.game, nextUp[0]) : null
      keys = detail(
        'next',
        nextUnit &&
          !session.tutorial &&
          session.game.round <= 3 &&
          [0, 4].includes(nextUnit.r) &&
          !nextUnit.boat &&
          !G.evolved(session.game, nextUnit)
          ? 'Select ' + G.title(session.game, nextUnit)
          : 'Next crew',
        'main'
      )
    }
    if (!compare && !keys && G.wake(session.game)) {
      if (opts.some((o) => o.k === 'go')) keys = detail('steer', ic('compass', 18) + 'Course', 'main')
      else if (ready().length) keys = detail('next', 'Next crew', 'main')
      else if (townReady().length) keys = detail('cities', 'Train')
      else keys = detail('goal', 'Goals')
    }
    if (!compare && !keys && session.game.style !== 'dominion') keys = detail('work', 'Details')
    if (!compare && !keys && !u.done && !u.fast && session.game.style === 'dominion')
      keys = detail('work', 'Tile actions')
    const helper =
      session.game.round === 1 &&
      u.r === 0 &&
      !u.done &&
      !u.moved &&
      !air.length &&
      !shots &&
      !rank &&
      acts.length <= 1 &&
      !(t?.p === session.player) &&
      army().find((x) => x.r === 4 && !x.done && !x.boat && !x.fast)
    if (learnMove && !compare && !session.previewMoves && keys.split('<button').length <= 2) {
      keys += btn(
        'checkStep',
        session.checkStep ? 'Cancel check' : 'Check move',
        session.checkStep ? 'main' : 'inspectMove',
        'aria-pressed="' +
          session.checkStep +
          '" aria-label="' +
          (session.checkStep ? 'Cancel move check' : 'Check a destination before you move') +
          '"'
      )
    }
    if (
      !session.tutorial &&
      session.game.style === 'dominion' &&
      u.done &&
      !compare &&
      !ready().length &&
      G.chartered(session.game, session.player) &&
      G.oath(session.game, session.player) == null &&
      !keys
    ) {
      keys = detail('pledges', 'Town bonus', 'main')
      const open = townReady()
      if (open.length)
        keys +=
          open.length === 1
            ? detail('localTrain:' + open[0].at, 'Train crew')
            : detail('cities', 'Train crew')
    }
    if (helper) keys += detail('select:' + helper.at, 'Select Steward', 'selectOther')
    const evolutions = acts.filter((a) => a.k === 'evolve'),
      trained = G.evolved(session.game, u)
    const readyNow = evolutions.filter((a) => G.afford(session.game, a)).length
    if (compare || (helper && !session.tutorial)) {
      const job = jobOrder
      if (wind && !job && !keys) keys += detail('chart:0', ic('compass', 16) + ' Map', 'main')
      if (job) {
        const amount = costText(job) || 'Free',
          name = (job.k === 'upgrade' ? 'Upgrade to ' : 'Build ') + label(job, true),
          gain = siteGain(job)
        keys += btn(
          orderKey(job),
          '<span><b>' +
            name +
            '</b><small>' +
            gain.replace('/turn', ' per round') +
            (planning && session.room ? FirstPlay.growth(job) : '') +
            '</small></span><span class="bid">' +
            (G.afford(session.game, job) ? (costText(job) ? 'Pay now' : 'Cost') : 'Need ' + short(job)) +
            '<b>' +
            amount +
            '</b></span>',
          G.afford(session.game, job) ? 'tradeOrder' : 'tradeOrder short',
          'aria-label="' + name + '. ' + gain + ' from next turn. Costs ' + amount + '"'
        )
      }
      career = btn(
        'guild:' + G.kind(session.game, u),
        trained ? 'View trait' : readyNow ? 'Evolve · ' + readyNow : 'Upgrades',
        readyNow ? 'career gold' : 'career',
        'aria-haspopup="dialog"'
      )
    } else
      keys += detail(
        'guild:' + G.kind(session.game, u),
        trained ? ic('check', 17) + 'Trait' : readyNow ? 'Evolve · ' + readyNow : 'Upgrades',
        readyNow ? 'gold' : 'pathsBtn'
      )
  } else if (mode === 'town' && t?.p === session.player) {
    title = t.name
    image = house(t)
    desc = 'Wall ' + t.wall + '/' + G.maxwall(t) + ' · ' + growthLine(t)
    if (opts.length) keys += detail('train', opts[0].extra ? 'Train again' : 'Train', 'main')
    else if (t.used && planning && session.room?.shared && canAct()) keys += Compass.other(t)
    if (
      !session.tutorial &&
      session.game.style === 'dominion' &&
      t.lvl >= 1 &&
      G.oath(session.game, session.player) == null
    )
      keys += detail('pledges', 'Town bonus')
    if (G.alarm(session.game, t) && !session.game.sides[session.player].watchUsed)
      keys += detail(
        'posts:' + i,
        G.watch(session.game, t) ? 'Watch' : 'Posts',
        G.watch(session.game, t) ? 'gold' : ''
      )
    keys += detail(
      'growth',
      planning && session.room && t.lvl < 3 ? 'Grow · ' + t.grow + '/' + G.milestone(t) : 'Growth'
    )
    keys += detail('manage', u?.p === session.player ? 'Crew inside' : 'Details')
  } else {
    const visible = G.sight(session.game, session.player).has(i),
      known = session.game.sides[session.player].seen[i],
      report = session.game.sides[session.player].reports[i],
      e = visible ? u : null,
      dock = Object.values(session.game.sides[session.player].reports).find((t) => t.port === i)
    title = !known
      ? 'Uncharted'
      : e
        ? G.title(session.game, e)
        : report?.name || (dock ? G.harborNames[dock.charter || 0] : S.biomes[session.world.map[i]])
    desc = !known
      ? 'Move closer'
      : e
        ? folk(e.p)[0] + ' · ' + e.hp + ' HP'
        : report
          ? report.p < 0
            ? 'Settle on site'
            : report.chart
              ? 'Scouted location'
              : (visible ? 'Wall ' : 'Last wall ') + report.wall
          : dock
            ? dock.p === session.player
              ? dock.name + ' · Board here'
              : folk(dock.p)[0] + ' · Port'
            : [
                'Grain · farm',
                'Logs · 1 cover',
                'Ore · 2 cover',
                'Fruit · press',
                'Ships only',
                'Fish · port',
                session.game.style === 'dominion' ? 'Hold for siege fire' : 'Hold for 3 renown',
                'Ore · 1 cover',
                'Salvage on site',
                'Build with research',
              ][session.world.map[i]]
    const pay = session.game.works[i]
        ? G.ledger(session.game, session.player).out.filter((o) => o.i === i)
        : [],
      supply = pay[0]
    if (supply && !e) {
      title = supply.source
      if (k !== 9 && session.game.works[i]) image = craft(k, session.game.works[i].level)
      desc = supply.blocked
        ? 'Occupied · no income'
        : pay.map((o) => '+' + o.n + ' ' + amountName(o.n, o.stock)).join(' ') +
          '/turn · ' +
          G.town(session.game, supply.town).name
    }
    if (known && visible && !e && session.game.works[i]?.project != null) {
      const data = G.projects[session.game.works[i].project]
      title = data[0]
      image = 'invention' + (8 + session.game.works[i].project)
      if (!supply) desc = data[4]
    }
    keys = supply ? detail('purse', 'Deliveries', 'main') : detail('next', 'Next crew', 'main')
    if (known && session.game.style === 'dominion' && army().length >= 3) {
      const number = G.column(session.game, i, moored()).length
      keys = number
        ? detail('column:' + i, 'Preview march · ' + number, 'main') +
          (supply ? detail('purse', 'Income') : '')
        : keys + detail('column:' + i, 'Group rules')
    }
    if (known && k === 5 && !dock && !supply && !e && canAct() && !G.lamp(session.game, i)) {
      const reason = shoreStatus(i)
      desc =
        reason ||
        (!G.has(session.game, session.player, 0)
          ? 'Learn Sails first'
          : 'Step here · port costs ' + portPrice())
      keys = detail('portHelp:' + i, 'Port guide', 'main') + keys.replace('class="main"', 'class=""')
    }
    const b = G.lamp(session.game, i)
    if (b && !e) {
      title = b.name
      desc = lampState(b)
      image = lampArt(b)
      keys = detail('goal', 'Lights', 'main')
    }
  }
  if (
    session.rejected &&
    mode === 'land' &&
    canAct() &&
    session.rejected.j === i &&
    session.game.units.includes(session.rejected.actor) &&
    session.rejected.actor.p === session.player
  ) {
    const actor = session.rejected.actor
    desc = session.rejected.why
    const more =
      keys.includes('column:') && G.column(session.game, i, moored()).length
        ? detail('column:' + i, 'Group move')
        : keys.includes('portHelp:')
          ? detail('portHelp:' + i, 'Port guide')
          : session.game.sides[session.player].seen[i]
            ? detail('ground', 'Tile info')
            : ''
    keys =
      detail('crewGo:' + actor.at, 'Back to ' + G.title(session.game, actor), 'main') +
      (planning && session.room && !actor.done && !actor.moved
        ? detail('guide:routes:' + actor.at, 'Show moves')
        : '') +
      more
  }
  const link = !a && mode === 'unit' && u?.p === session.player && canAct()
  const ground = !a && mode === 'land' && session.game.sides[session.player].seen[i] && canAct()
  if (G.wake(session.game) && canAct() && !a && mode === 'unit' && u) {
    const b = G.lamp(session.game, i)
    if (b && v.opts.some((a) => a.k === 'light')) desc = b.name + ' · relight'
    if (u.done && b)
      desc = b.name + ' · ' + (b.p === session.player ? 'lit' : b.p < 0 ? 'resting' : 'blocked')
  }
  put(
    'card',
    `<section class="detail" ${a ? 'data-battle role="button" tabindex="0" aria-label="Damage details"' : link ? 'data-detail="true" role="button" tabindex="0" aria-label="Unit and terrain details"' : ground ? 'data-ground role="button" tabindex="0" aria-label="Terrain and work details"' : ''}>${link && G.evolved(session.game, u) ? model(G.variant(session.game, u), u.p) : image ? pic(image) : ''}<div><h1>${title}</h1><small>${desc}</small></div></section>${career}<div class="actions">${keys}</div>`
  )
  $('card').dataset.mode = a ? 'aim' : mode
  const card = $('card')
  if (career) {
    const commands = card.lastElementChild,
      trade = commands.querySelector('.tradeOrder'),
      n = commands.childElementCount - Number(!!trade)
    const rows = (n === 3 ? 1 : Math.ceil(n / 2)) + Number(!!trade)
    card.dataset.orders = rows
    commands.classList.toggle('odd', n % 2 === 1 && n !== 3)
    if (n === 3) commands.classList.add('three')
    else if (n === 1 && !commands.querySelector('.kiteButton')) commands.classList.add('single')
    commands.classList.toggle('priced', !!trade)
  } else delete card.dataset.orders
}

export { card }
