import { planEndpoint } from '../runtime/core.mjs'

async function sendTable(input, timeout = 0) {
  const reply = await fetch(planEndpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
    cache: 'no-store',
    signal: timeout && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(timeout) : undefined,
  })
  if (!reply.ok) throw Error(reply.status === 409 ? 'conflict' : 'offline')
  return await reply.json()
}
export { sendTable }
