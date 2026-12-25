// This coordinator owns no campaigns, room state or durable data. An eviction
// may interrupt pairing. Clients keep their original saves and can start again.
const ttl = 180000,
  maxPacket = 1024 * 1024
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => alphabet[n % 32]).join('')
const check = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0')
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  })
const fail = (status = 403) => reply({ error: 'unavailable' }, status)
export function allowed(request) {
  return (
    request.url === 'https://wayfarers-play.pages.dev/handoff' &&
    request.method === 'POST' &&
    request.headers.get('origin') === 'https://wayfarers-play.pages.dev' &&
    request.headers.get('content-type') === 'application/json'
  )
}

async function body(request) {
  const limit = maxPacket + 1024
  if (Number(request.headers.get('content-length')) > limit) throw Error()
  const reader = request.body.getReader()
  let size = 0,
    raw = ''
  const decoder = new TextDecoder()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if ((size += value.byteLength) > limit) {
      void reader.cancel()
      throw Error()
    }
    raw += decoder.decode(value, { stream: true })
  }
  return JSON.parse(raw + decoder.decode())
}

export function handoffs(now = Date.now) {
  const pending = new Map(),
    rates = new Map()
  let bytes = 0
  function end(item, phase) {
    bytes -= item.data?.length || 0
    delete item.data
    delete item.check
    item.phase = phase
  }
  function sweep(time) {
    for (const [code, item] of pending)
      if (item.until <= time) {
        end(item, 'expired')
        pending.delete(code)
      }
    for (const [addr, quota] of rates) if (quota.until <= time) rates.delete(addr)
  }
  return async function relay(request) {
    if (!allowed(request)) return fail()
    let msg
    try {
      msg = await body(request)
    } catch {
      return fail(400)
    }
    const { op, key, code } = msg || {}
    if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key)) return fail()
    // No await between checking the role/state and committing its transition.
    const time = now()
    sweep(time)
    if (op === 'begin' || op === 'pair') {
      const addr = request.headers.get('cf-connecting-ip') || 'unknown'
      if (!rates.has(addr)) {
        if (rates.size >= 1024) return fail(429)
        rates.set(addr, { until: time + 60000, n: 0 })
      }
      if (++rates.get(addr).n > 30) return fail(429)
    }
    if (op === 'begin') {
      for (const [id, item] of pending)
        if (item.sender === key) return reply({ code: id, left: item.until - time })
      if (pending.size >= 192) return fail(429)
      let id
      do {
        id = random()
      } while (pending.has(id))
      pending.set(id, { sender: key, phase: 'waiting', until: time + ttl })
      return reply({ code: id, left: ttl })
    }
    const item = pending.get(code)
    if (!item) return fail()
    const sending = key === item.sender
    if (op === 'pair' && !sending && item.phase === 'waiting') {
      item.receiver = key
      item.check = check()
      item.phase = 'paired'
    }
    if (!sending && key !== item.receiver) return fail()
    const status = () => reply({ phase: item.phase, left: item.until - time })
    switch (op) {
      case 'pair':
        if (!sending && item.phase === 'paired') return reply({ check: item.check, left: item.until - time })
        break
      case 'status':
        return status()
      case 'cancel':
        if (item.phase !== 'saved') end(item, 'closed')
        return status()
      case 'approve':
        if (!sending) break
        if (item.phase === 'paired') {
          if (msg.check !== item.check) {
            end(item, 'closed')
            return fail(409)
          }
          item.phase = 'approved'
          delete item.check
        }
        if (item.phase === 'approved') return status()
        break
      case 'upload':
        if (!sending) break
        if (item.phase === 'sent' && msg.data === item.data) return status()
        if (item.phase !== 'approved') break
        if (
          typeof msg.data !== 'string' ||
          !msg.data.length ||
          msg.data.length > maxPacket ||
          !/^[A-Za-z0-9+/]+=*$/.test(msg.data)
        )
          return fail(400)
        if (bytes + msg.data.length > 12 * maxPacket) return fail(429)
        item.phase = 'sent'
        bytes += msg.data.length
        item.data = msg.data
        return status()
      case 'read':
        if (!sending && item.phase === 'sent') return reply({ data: item.data })
        break
      case 'ack':
        if (!sending && ['sent', 'saved'].includes(item.phase)) {
          end(item, 'saved')
          return status()
        }
        break
    }
    return fail()
  }
}
