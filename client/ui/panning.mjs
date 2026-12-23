// Follow the nearest tile in the requested direction. Positions come from
// the live, responsive layout, including wrapped labels and paged siblings.
export function atlasKeys(pan, home) {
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
    const center = (el) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return [x + width / 2, y + height / 2]
    }
    const [a, b] = center(current)
    let next,
      dist = Infinity
    for (const node of pan.querySelectorAll('[data-island]')) {
      if (node === current) continue
      const [x, y] = center(node)
      const along = d[0] * (x - a) + d[1] * (y - b),
        cross = Math.abs(d[0] * (y - b) - d[1] * (x - a))
      if (along > 1 && along + 1.8 * cross < dist) {
        next = node
        dist = along + 1.8 * cross
      }
    }
    if (next) {
      next.focus({ preventScroll: true })
      next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }
}
