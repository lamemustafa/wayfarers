import { panel, planning } from '../runtime/core.mjs'
import { Tactics } from '../combat/tactics.mjs'
import { Table } from '../table.mjs'
import { Film } from '../online/replay.mjs'
import { Sail } from '../online/planning.mjs'
import { Compass } from '../guide/strategy.mjs'
import { Guide } from '../guide/coach.mjs'
import { PlanDesk } from '../online/review.mjs'
import { CatchUp } from '../online/catch-up.mjs'
import { v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { bell } from '../online/bell.mjs'
import { selectEvolution } from '../units/evolution.mjs'
import { selectPort } from '../navy/charters.mjs'
import { canAct } from '../runtime/mode.mjs'
import { Harbour } from '../harbour.mjs'
import { submitTurn } from '../transport.mjs'
import { unhandled } from './pass.mjs'

export function handleRoom({ code, k, b, j }) {
  if (planning && session.room && code?.startsWith('weigh:')) return Compass.open(+code.slice(6))
  if (planning && session.room && code?.startsWith('guide:')) return Guide.handle(code)
  if (planning && session.room && /^(doJob|schoolAt|pickJob|pin|findStock|findPlace):/.test(code))
    return Sail.run(code)
  if (code === 'healing') return Tactics.open('heal')
  if (code.startsWith('pathPick:')) return selectEvolution(+code.split(':')[1])
  if (code.startsWith('portPick:')) return selectPort(+code.split(':')[1])
  if (code === 'council' && session.room && planning) return Table.talk()
  if (code === 'replay' && session.room && planning) return Film.start()
  if (code === 'moreTime' && session.room && planning) return Table.action('extend')
  if (code === 'cover' && session.room && planning) return Table.action('cover')
  if (code === 'resign' && session.room && planning) return Table.leaving()
  if (code === 'resign:yes' && session.room && planning) return Table.resign()
  if (code?.startsWith('deal:') && session.room && planning) {
    const [, p, a] = code.split(':')
    return Table.action('parley', +p, a)
  }
  if (code === 'turnEvents') return planning && session.room?.report ? Guide.recap(true) : CatchUp.list()
  if (code.startsWith('seeChange:')) return CatchUp.locate(Number(code.split(':')[1]))
  if (code?.startsWith('har:')) return Harbour.send(code)
  if (planning && session.room) {
    if (code === 'planHelp') return PlanDesk.help()
    if (code === 'planReport') return PlanDesk.result()
    if (code === 'seal' && canAct() && !v.busy && panel.open && panel.dataset.kind === 'sendPlan')
      return submitTurn()
    if ((code === 'end' || code === 'confirm') && canAct() && !v.busy) return PlanDesk.review()
  }
  if (code === 'bell' && session.room && session.room.seat >= 0) return bell.toggle()
  if (panel.open && panel.dataset.kind === 'harbour') return
  return unhandled
}
