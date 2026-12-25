import { hostLink } from '../persistence/keys.mjs'
import { $, panel } from '../runtime/core.mjs'
import { session } from '../runtime/session.mjs'
import { btn } from '../ui/components.mjs'
import { preset } from './preset.mjs'

function challenge(t = session.game.settings) {
  if (session.room?.shared)
    return '<p class="caption">Your result stays at this link. Ask the host for a fresh link to play again.</p>'
  if (session.room)
    return (
      '<p class="caption"><a href="' +
      hostLink(location) +
      '">Host a new game</a> · <a href="./">Main menu</a></p>'
    )
  return (
    '<div class="codeLine"><label>Coast code<input id="coastCode" aria-label="Starting coast" readonly value="' +
    preset(t) +
    '" onclick="this.select()"></label>' +
    btn('copy', 'Copy', 'key') +
    '</div>'
  )
}
async function copyCoast() {
  const el = $('coastCode')
  el.select()
  try {
    await navigator.clipboard.writeText(el.value)
    panel.querySelector('[data-op=copy]').textContent = 'Copied'
  } catch {
    panel.querySelector('[data-op=copy]').textContent = 'Code selected · copy from the field'
  }
}

export { challenge, copyCoast }
