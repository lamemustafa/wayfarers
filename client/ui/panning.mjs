// Arrow keys follow the live, responsive layout. Left and right stay in the
// same row and then move to the neighbouring path, which a phone keeps hidden.
export function atlasKeys(pan, home, reveal) {
  const center = (el) => {
    const { x, y, width, height } = el.getBoundingClientRect()
    return [x + width / 2, y + height / 2, height / 2]
  }
  const rowOf = (el) =>
    Array.from(new Set(Array.from(el.closest('.path').querySelectorAll('[data-island]'), (n) => n.offsetTop)))
      .sort((a, b) => a - b)
      .indexOf(el.offsetTop)
  pan.onkeydown = (e) => {
    const keys = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    if (e.key === 'Home') {
      e.preventDefault()
      home()
      return
    }
    const d = keys[e.key],
      current = e.target.closest('[data-island]')
    if (!d || !current) return
    e.preventDefault()
    const [a, b, half] = center(current)
    let next,
      dist = Infinity
    for (const node of pan.querySelectorAll('[data-island]')) {
      if (node === current || !node.offsetParent) continue
      const [x, y] = center(node)
      const along = d[0] * (x - a) + d[1] * (y - b),
        cross = Math.abs(d[0] * (y - b) - d[1] * (x - a))
      if (along <= 1 || (d[0] && cross > half)) continue
      if (along + 0.5 * cross < dist) {
        next = node
        dist = along + 0.5 * cross
      }
    }
    if (!next && d[0]) {
      const row = rowOf(current),
        beside = current.closest('.path')[d[0] > 0 ? 'nextElementSibling' : 'previousElementSibling']
      if (beside) {
        reveal(beside)
        const cards = Array.from(beside.querySelectorAll('[data-island]')),
          same = cards.filter((n) => rowOf(n) === row)
        next = d[0] > 0 ? (same[0] ?? cards.at(-1)) : (same.at(-1) ?? cards.at(-1))
      }
    }
    if (next) {
      next.focus({ preventScroll: true })
      next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }
}
