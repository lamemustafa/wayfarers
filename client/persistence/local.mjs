import { sharedDevice, v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { toast } from '../ui/notifications.mjs'
import { btn } from '../ui/components.mjs'
import { show } from '../ui/dialogs.mjs'
import { watching } from '../runtime/mode.mjs'
import { readCampaign, snapshot, writeCampaign } from './campaign.mjs'
import { campaignSlot } from './keys.mjs'

let rememberPlan
export function bindPersistenceLocal({ Harbour }) {
  rememberPlan = Harbour.remember
}

const gameSlot = campaignSlot(sharedDevice, location)

// The save as this tab last read or wrote it. Another tab may have moved the
// same game on since; writing over that would lose its progress.
let seen = null
let claimed = false
// A full disk can clear. A guest game or an unreadable save must stay unsaved.
let writeFailed = false

// A new game replaces whatever is in the slot.
export const claimSlot = () => {
  claimed = true
}
function playedElsewhere(stored) {
  if (claimed || stored == null || stored === seen) return false
  if (seen == null) return true
  try {
    return JSON.stringify(JSON.parse(stored).s) !== JSON.stringify(JSON.parse(seen).s)
  } catch {
    return true
  }
}
export function save() {
  if (session.tutorial || session.defeatWatch) return
  if (session.room?.shared) {
    rememberPlan()
    return
  }
  if (
    !session.hasGame ||
    !(session.canSave || writeFailed) ||
    !session.game ||
    v.busy ||
    session.room ||
    (watching() && session.castBusy)
  )
    return
  try {
    if (playedElsewhere(localStorage.getItem(gameSlot))) return outdated()
    if (writeCampaign(localStorage, gameSlot, snapshot(session, v)) === 'compact') toast('Move saved.')
    seen = localStorage.getItem(gameSlot)
    claimed = writeFailed = false
    session.canSave = true
  } catch {
    if (!writeFailed) toast('No storage. Keep this tab open.')
    session.canSave = false
    writeFailed = true
  }
}

function outdated() {
  show(
    'outdated',
    'Played in another tab',
    '<p>This game moved on in another tab. Moves made here now are not saved.</p>' +
      btn('latest', 'Load the latest', 'wide main')
  )
}

export function restore() {
  if (location.hash === '#guest') {
    session.canSave = false
    return false
  }
  let raw
  try {
    raw = localStorage.getItem(gameSlot)
  } catch {
    session.canSave = false
    return false
  }
  seen = raw
  if (raw == null) return false
  try {
    const result = readCampaign(raw)
    Object.assign(session, result.session)
    Object.assign(v, result.view)
    return true
  } catch {
    session.canSave = false
    throw Error('Saved campaign could not be read')
  }
}
