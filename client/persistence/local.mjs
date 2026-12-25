import { sharedDevice, v } from '../runtime/preferences.mjs'
import { session } from '../runtime/session.mjs'
import { toast } from '../ui/notifications.mjs'
import { watching } from '../runtime/mode.mjs'
import { readCampaign, snapshot, writeCampaign } from './campaign.mjs'
import { campaignSlot } from './keys.mjs'

let rememberPlan
export function bindPersistenceLocal({ Harbour }) {
  rememberPlan = Harbour.remember
}

const gameSlot = campaignSlot(sharedDevice, location)
export function save() {
  if (session.tutorial || session.defeatWatch) return
  if (session.room?.shared) {
    rememberPlan()
    return
  }
  if (
    !session.hasGame ||
    !session.canSave ||
    !session.game ||
    v.busy ||
    session.room ||
    (watching() && session.castBusy)
  )
    return
  try {
    if (writeCampaign(localStorage, gameSlot, snapshot(session, v)) === 'compact') toast('Move saved.')
  } catch {
    session.canSave = false
    toast('No storage. Keep this tab open.')
  }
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
