import { $ } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { over } from '../runtime/selectors.mjs'
import { save } from '../persistence/local.mjs'
import { close } from '../ui/dialogs.mjs'
import { disrupt, flightDeck, hotSide, steer } from '../objectives/lights.mjs'
import { copyCoast } from '../setup/share.mjs'
import { savePost, story } from '../objectives/story.mjs'
import { select } from '../runtime/selection.mjs'
import { musterCrews } from '../orders/groups.mjs'
import { cameraDeck, returnToResult, runCast, watchBotsFinish } from '../spectate/playback.mjs'
import { copySeat, invite } from '../online/invitation.mjs'
import { submitTurn } from '../transport.mjs'
import { score } from '../objectives/score.mjs'
import { menu } from '../ui/menu.mjs'
import { unhandled } from './pass.mjs'

export function handleReplay({ code, k, b, j }) {
  if (k === 'roster') {
    musterCrews()
    return
  }
  if (k === 'crewGo') {
    close()
    select(j, 'unit', null, true)
    return
  }
  if (k === 'flight') {
    flightDeck()
    return
  }
  if (k === 'steer') {
    if (hotSide() != null) disrupt()
    else steer()
    return
  }
  if (k === 'disrupt') {
    disrupt()
    return
  }
  if (k === 'pickup') {
    close()
    select(j, 'unit', null, true)
    flightDeck()
    return
  }
  if (k === 'copy') {
    copyCoast()
    return
  }
  if (k === 'post') {
    savePost()
    return
  }
  if (k === 'tale') {
    story()
    return
  }
  if (k === 'nextframe' || k === 'backframe') {
    const el = $('tide')
    el.value = +el.value + (k === 'nextframe' ? 1 : -1)
    el.dispatchEvent(new Event('input'))
    return
  }
  if (k === 'retry') {
    submitTurn()
    return
  }
  if (k === 'recover') {
    location.reload()
    return
  }
  if (k === 'clean') {
    session.clean = true
    close()
    cameraDeck()
    return
  }
  if (k === 'copySeat') {
    copySeat(j)
    return
  }
  if (k === 'invite') {
    invite()
    return
  }
  if (k === 'leave') {
    location.replace(location.pathname + '#local')
    location.reload()
    return
  }
  if (k === 'watchBotsFinish') {
    close()
    watchBotsFinish()
    return
  }
  if (k === 'returnResult') {
    close()
    if (returnToResult()) score()
    return
  }
  if (k === 'play' || k === 'step') {
    if (over()) {
      score()
      return
    }
    clearTimeout(session.watchTimer)
    session.paused = k === 'step' || !session.paused
    cameraDeck()
    if (k === 'step' || !session.paused) runCast()
    return
  }
  if (k === 'swift') {
    session.swift = !session.swift
    save()
    menu()
    return
  }
  return unhandled
}
