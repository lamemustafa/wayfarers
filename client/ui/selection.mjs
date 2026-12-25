import { $, G, S, ic, planning, put } from '../runtime/core.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { Compass } from '../guide/strategy.mjs'
import { FirstPlay } from '../guide/first-round.mjs'
import { followUp } from '../combat/follow-up.mjs'
import { aimLabel } from '../combat/targeting.mjs'
import { session } from '../runtime/session.mjs'
import { v } from '../runtime/preferences.mjs'
import { amountName, btn, costText, folk, house, pic, teamPic } from './components.mjs'
import { active, army, moored, over, seat, standby } from '../runtime/selectors.mjs'
import { gameTitle } from './notifications.mjs'
import { trainingChoice } from '../settlements/recruitment.mjs'
import { lowerTrainingPrice, growthLine } from '../settlements/benefits.mjs'
import { actionState } from '../orders/readiness.mjs'
import { knownSide } from '../objectives/progress.mjs'
import { lampArt, lampState } from '../objectives/lights.mjs'
import { portPrice, shoreStatus } from '../navy/ports.mjs'
import { looking } from '../online/access.mjs'
import { waitingCard } from '../online/waiting.mjs'
import { craft, label, siteGain } from '../orders/labels.mjs'
import { chooseOrder } from '../orders/options.mjs'
import { orderKey } from '../orders/available.mjs'
import { model } from '../units/evolution.mjs'
import { crewOrders } from '../orders/crew-card.mjs'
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
    if (hit) keys = detail('aim', aimLabel(), 'attack')
  } else if (mode === 'unit' && u?.p === session.player) {
    const {
      direct,
      evolutionCount,
      promotion: rank,
      portUpgrade: charter,
      project,
      flight,
      raid,
      landing,
      attack: shots,
      work,
      shortage,
    } = crewOrders(opts, (o) => G.afford(session.game, o))
    const job = direct.find((o) => o.k === 'settle' || o.k === 'salvage')
    title = G.title(session.game, u) + (u.rank ? ' ' + ['', 'I', 'II'][u.rank] : '')
    image = teamPic(u)
    const hasMove = opts.some((a) => a.k === 'go')
    const tip =
      u.done && session.history.at(-1)?.order?.k === 'hit' && session.history.at(-1).order.i === u.at
        ? 'Attacked · ready next turn'
        : standby(u)
          ? 'On watch'
          : k === 5 && !u.boat && !shots
            ? u.done
              ? 'Wading · acted'
              : direct.some((o) => o.k === 'port')
                ? 'Wading · ' +
                  (G.gains(
                    session.game,
                    direct.find((o) => o.k === 'port')
                  )?.amount
                    ? 'port +1 growth'
                    : 'can build')
                : 'Wading · ' + actionState(u, true)
            : shots
              ? u.moved
                ? 'Moved · Can attack'
                : 'Attack range ' + G.reach(session.game, u)
              : job?.k === 'settle'
                ? t.name
                : u.moved &&
                    !u.done &&
                    !u.fast &&
                    !evolutionCount &&
                    !direct.length &&
                    !work &&
                    !flight &&
                    !project &&
                    !charter
                  ? 'Moved · no task here'
                  : !hasMove && !u.done && !u.moved && !u.fast
                    ? 'No open route'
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
    const safe = session.previewMoves && hasMove && !u.done
    desc =
      '♥ ' +
      u.hp +
      '/' +
      G.hp(u) +
      ' · ' +
      (session.checkStep
        ? 'Tap a tile for details'
        : safe
          ? 'Tap the same tile twice to move'
          : teach
            ? 'Tap to move · Hold for details'
            : tip.replace(/Attack range [0-9]+/, '<span class="crewRange">$&</span>'))
    if (shots) keys += detail('aim', aimLabel(), 'attack')
    if (rank) keys += detail('rank', 'Promote', 'gold')
    if (flight) keys += detail('flight', raid ? 'Skybreak' : 'Fly', raid ? 'attack' : 'main')
    if (Tactics.canHelp(u, opts))
      keys += detail('healing', 'Plan healing<small>At round end</small>', 'careKey')
    if (session.game.style === 'dominion' && u.boat && landing)
      keys += detail('beaches', 'Choose landing', 'main')
    if (charter) keys += detail('charters', 'Upgrade port<small>+1 crew slot</small>', 'gold')
    if (project) keys += detail('projects', 'Choose building', 'gold')
    keys += direct.map(chooseOrder).join('')
    if (work) {
      const amount = costText(work),
        name = (work.k === 'upgrade' ? 'Upgrade to ' : 'Build ') + label(work, true),
        gain = siteGain(work)
      keys += btn(
        orderKey(work),
        '<span><b>' +
          name +
          '</b><small>' +
          gain.replace('/turn', ' per round') +
          (planning && session.room ? FirstPlay.growth(work) : '') +
          '</small></span><span class="bid">' +
          (amount ? 'Pay now' : 'Cost') +
          '<b>' +
          (amount || 'Free') +
          '</b></span>',
        'tradeOrder',
        'aria-label="' +
          name +
          '. ' +
          gain +
          ' from next turn. ' +
          (amount ? 'Costs ' + amount : 'Free') +
          '"'
      )
    }
    if (evolutionCount) {
      career = btn(
        'guild:' + G.kind(session.game, u),
        'Evolve · ' + evolutionCount,
        'career gold',
        'aria-haspopup="dialog" aria-label="Evolve. ' +
          evolutionCount +
          (evolutionCount === 1 ? ' path available' : ' paths available') +
          '"'
      )
    }
    if (shortage) {
      const task = shortage.k === 'upgrade' ? 'Upgrade to ' + label(shortage, true) : label(shortage, true)
      desc += '<span class="crewNeed">' + task + ' · Need ' + short(shortage) + '</span>'
    } else {
      const saving = lowerTrainingPrice(opts)
      if (saving) desc += '<span class="crewNeed hireSaving">' + saving + '</span>'
    }
    // The opening explains targets without making movement a second mode.
    if (
      teach &&
      session.game.round === 1 &&
      u.r === 0 &&
      !work &&
      direct.length === 1 &&
      !flight &&
      !rank &&
      !project &&
      !charter &&
      !landing &&
      !Tactics.support(u) &&
      army().some((x) => x.r === 4 && !x.done && !x.boat && !x.fast)
    ) {
      const stop = opts.find((a) => a.k === 'go' && a.stop && !a.guided)
      keys +=
        '<div class="moveKey"><span><b>' +
        ic('foot', 15) +
        '</b>Move &amp; act</span>' +
        (stop ? '<span><b class="endStep">' + stop.path.length + '</b>Move only</span>' : '') +
        '</div>'
    }
  } else if (mode === 'town' && t?.p === session.player) {
    title = t.name
    image = house(t)
    const state = trainingChoice(t, opts)
    const occupant = u?.p === session.player ? u : null
    const war = session.game.style === 'dominion'
    const alert = war && G.alarm(session.game, t)
    const tradition = war && !session.tutorial && t.lvl >= 1 && G.oath(session.game, session.player) == null
    desc = 'Wall ' + t.wall + '/' + G.maxwall(t) + ' · ' + growthLine(t)
    if (state.reason) desc += '<span class="crewNeed">' + state.reason + '</span>'
    if (alert && !session.game.sides[session.player].watchUsed)
      keys += detail('posts:' + i, 'Inspect raid', 'attack')
    if (state.label) keys += detail('train', state.label, state.ready ? 'main' : '')
    else if (t.used && planning && session.room?.shared && canAct()) keys += Compass.other(t)
    if (occupant) keys += detail('select:' + i, 'Select ' + G.title(session.game, occupant))
    if (tradition) keys += detail('pledges', 'Choose tradition', 'gold')
    if (!occupant && !tradition && !alert && !opts.some((o) => o.reliefGuard) && t.lvl < 3)
      keys += detail('growth', 'Preview growth')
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
    const pay =
        known && session.game.works[i]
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
    if (
      known &&
      visible &&
      !e &&
      !supply &&
      session.game.works[i]?.project == null &&
      session.game.works[i] &&
      G.industries[k]?.length
    ) {
      const item = session.game.works[i]
      title = G.industries[k][item.level - 1]
      image = craft(k, item.level)
      desc = 'Worked land'
    }
    if (known && visible && !e && session.game.works[i]?.project != null) {
      const data = G.projects[session.game.works[i].project]
      title = data[0]
      image = 'invention' + (8 + session.game.works[i].project)
      if (!supply) desc = data[4]
    }
    if (supply && !e) keys = detail('purse', 'View income')
    if (known && session.game.style === 'dominion' && army().length >= 3) {
      const number = G.column(session.game, i, moored()).length
      if (number) keys = detail('column:' + i, 'Preview march · ' + number, 'main') + keys
    }
    if (known && visible && !e && !report && !dock && !session.game.works[i]) {
      if (k === 8 && session.game.taken[i]) desc = 'Relic already taken'
      if (G.industries[k]?.length && session.game.cool[i] > session.game.round)
        desc = 'Gather in round ' + session.game.cool[i]
      if (k === 9 && !G.loc(session.game, session.player, i)) desc = 'Outside your towns’ reach'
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
  if (link && !session.tutorial) {
    const next = followUp(G, session.game, session.player, u, session.history.at(-1)?.order)
    if (next) {
      const { crew, hit } = next
      const name = G.title(session.game, crew)
      const victim = hit.wall ? 'Wall' : G.title(session.game, G.unit(session.game, hit.j))
      keys += detail(
        'followHit:' + crew.id + ':' + hit.j,
        (name === G.title(session.game, u) ? 'Aim with another ' : 'Aim with ') +
          name +
          '<small>' +
          victim +
          ' −' +
          hit.hit +
          (hit.back ? ' · Hits back −' + hit.back : ' · No hit back') +
          '</small>',
        'main'
      )
    }
  }
  const settlement = !a && mode === 'town' && t?.p === session.player && canAct()
  const ground = !a && mode === 'land' && session.game.sides[session.player].seen[i] && canAct()
  if (G.wake(session.game) && canAct() && !a && mode === 'unit' && u) {
    const b = G.lamp(session.game, i)
    if (b) {
      const choices = opts.filter((o) => o.k === 'light')
      if (choices.length) {
        desc =
          b.name +
          ' · ' +
          (choices.some((o) => G.afford(session.game, o))
            ? 'Relight'
            : 'Need ' + choices.map(short).join(' or '))
      }
    }
    if (u.done && b)
      desc = b.name + ' · ' + (b.p === session.player ? 'lit' : b.p < 0 ? 'resting' : 'blocked')
  }
  put(
    'card',
    `<section class="detail" ${a ? 'data-battle role="button" tabindex="0" aria-label="Damage details"' : settlement ? 'data-detail="manage" role="button" tabindex="0" aria-label="Town details, growth and buildings"' : link ? 'data-detail="true" role="button" tabindex="0" aria-label="Unit details"' : ground ? 'data-ground role="button" tabindex="0" aria-label="Terrain and work details"' : ''}>${link && G.evolved(session.game, u) ? model(G.variant(session.game, u), u.p) : image ? pic(image) : ''}<div><h1>${title}</h1><small>${desc}</small></div></section>${career}<div class="actions">${keys}</div>`
  )
  $('card').dataset.mode = a ? 'aim' : mode
  const card = $('card')
  if (link || settlement || (!a && canAct() && mode === 'land')) {
    const commands = card.lastElementChild,
      trade = commands.querySelector('.tradeOrder'),
      n = commands.childElementCount - Number(!!trade)
    const three = !settlement && n === 3 && !commands.querySelector('.cost')
    const rows = (three ? 1 : Math.ceil(n / 2)) + Number(!!trade)
    card.dataset.orders = rows
    commands.classList.toggle('odd', !three && n > 1 && n % 2 === 1)
    if (three) commands.classList.add('three')
    else if (n === 1) commands.classList.add('single')
    commands.classList.toggle('priced', !!trade)
  } else delete card.dataset.orders
}

export { card }
