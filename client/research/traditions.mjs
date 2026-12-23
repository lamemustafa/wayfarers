import { G, ic } from '../runtime/core.mjs'
import { FirstPlay } from '../guide/first-round.mjs'
import { session } from '../runtime/session.mjs'
import { btn, pic } from '../ui/components.mjs'
import { show } from '../ui/dialogs.mjs'
import { roleArt } from '../setup/preset.mjs'
import { quote } from './route.mjs'

function pledges() {
  const ids = [16, 17, 18, 19],
    off = G.oath(session.game, session.player)
  const how = [
    'Sail up to 2 tiles onto land and still act. Cutters see 1 tile farther.',
    'Train experienced Guards. Kill beside an ally to heal.',
    'Found Towns instead of hamlets. Your first field is free.',
    'Slip past a line with Runners. Hit lone targets for 2 more.',
  ]
  show(
    'pledges',
    'Choose a bonus',
    '<p>Pick one bonus for your whole tribe. The other three close when you pay. You can wait. Estimates use today’s income and prices.</p>' +
      ids
        .map((j, k) => {
          const root = G.tech[k][0],
            status =
              off != null
                ? off === j
                  ? 'Your tradition'
                  : 'Closed'
                : !G.chartered(session.game, session.player)
                  ? 'Grow a Town first'
                  : !G.has(session.game, session.player, k)
                    ? 'Learn ' + root + ' first · ' + quote(j).sum + ' Insight total'
                    : G.price(session.game, session.player, j) + ' Insight · ' + FirstPlay.learn(j)
          return btn(
            'node:' + j,
            pic(
              [
                roleArt(session.player, 3),
                roleArt(session.player, 1),
                'summits2',
                roleArt(session.player, 7),
              ][k]
            ) +
              '<strong>' +
              G.tech[j][0] +
              '<small class="sub">' +
              how[k] +
              '</small><small class="pathnote">' +
              status +
              ' · Opens ' +
              G.tech[j + 4][0] +
              '</small></strong>' +
              ic('next', 17),
            'row'
          )
        })
        .join('') +
      btn('research', 'Back to research', 'wide')
  )
}

export { pledges }
