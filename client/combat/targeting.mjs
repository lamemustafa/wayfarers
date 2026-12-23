import { Tactics } from './tactics.mjs'
import { v } from '../runtime/preferences.mjs'

function aimLabel() {
  const n = v.opts.filter((o) => o.k === 'hit').length
  return 'Attack' + (n > 1 ? '<small>' + n + ' targets</small>' : '')
}
function targetList() {
  return Tactics.open('attack')
}

export { aimLabel, targetList }
