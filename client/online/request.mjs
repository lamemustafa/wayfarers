import { planEndpoint } from '../runtime/core.mjs'

// A silent server must end in an error the caller can show, never in a wait
// without an end.
const patience = 12000

async function sendTable(input, timeout = patience) {
  const reply = await fetch(planEndpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
    cache: 'no-store',
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(timeout) : undefined,
  })
  if (!reply.ok) throw Error(reply.status === 409 ? 'conflict' : 'offline')
  return await reply.json()
}
export { sendTable }

// Background reads only. Older hosts ignore the empty cursor and keep
// their previous cadence. A foreground command never queues behind a read.
let lastWatch
export async function watchTable(input, timeout = patience) {
  const { code, ticket, op, version, locked, onStand } = input
  const key = JSON.stringify([code, ticket, op, version, locked, onStand])
  const cursor = lastWatch?.key === key ? lastWatch.cursor : ''
  const current = { key, cursor: '' }
  lastWatch = current
  const data = await sendTable({ ...input, cursor }, cursor ? 30000 : timeout)
  if (data.same && typeof data.cursor === 'string') current.cursor = data.cursor
  return data
}
