/* A small, state-free view of the research prerequisites.
 *
 * The game catalog stores prerequisites in entry[2].  Keeping this adapter
 * independent of runtime state lets the atlas, search, and future views agree
 * about routes without importing the UI or rules facade.
 */

function researchGraph(
  tech,
  { dominion = true, learned = () => false, price = (k) => tech[k][1], vow = null, chartered = true } = {}
) {
  if (!Array.isArray(tech)) throw new TypeError('Research technology catalog must be an array')
  if (typeof learned !== 'function') throw new TypeError('Research learned must be a function')
  if (typeof price !== 'function') throw new TypeError('Research price must be a function')
  if (vow != null && (!Number.isInteger(vow) || vow < 16 || vow > 19))
    throw new RangeError('Research vow must be a tradition ID from 16 through 19')

  const count = tech.length
  const parentsById = tech.map((entry, id) => {
    if (!Array.isArray(entry) || !Array.isArray(entry[2]))
      throw new TypeError('Research technology ' + id + ' must provide its prerequisite array at entry[2]')
    const parents = entry[2].slice()
    for (const parent of parents) {
      if (!Number.isInteger(parent))
        throw new TypeError('Research prerequisite for technology ' + id + ' must be an integer ID')
      if (parent < 0 || parent >= count)
        throw new RangeError(
          'Research prerequisite ' + parent + ' for technology ' + id + ' is outside the catalog'
        )
    }
    return parents
  })

  // Validate cycles once.  The trail walk below is deliberately iterative so
  // deep experimental trees cannot exhaust the browser stack.
  const color = new Uint8Array(count)
  for (let start = 0; start < count; start++) {
    if (color[start]) continue
    const stack = [[start, 0]]
    color[start] = 1
    while (stack.length) {
      const top = stack[stack.length - 1],
        id = top[0],
        parents = parentsById[id]
      if (top[1] === parents.length) {
        color[id] = 2
        stack.pop()
        continue
      }
      const parent = parents[top[1]++]
      if (color[parent] === 1) throw new RangeError('Circular research prerequisite at technology ' + parent)
      if (!color[parent]) {
        color[parent] = 1
        stack.push([parent, 0])
      }
    }
  }

  const childrenById = Array.from({ length: count }, () => [])
  parentsById.forEach((parents, id) => parents.forEach((parent) => childrenById[parent].push(id)))

  // A visual lane follows the first declared prerequisite, not the node's
  // numerical position.  This matters for cross-lane discoveries such as
  // Rangers (11), whose first ancestry is Sowing (2), not 11 % 4.
  const groups = new Int32Array(count)
  groups.fill(-1)
  for (let start = 0; start < count; start++) {
    if (groups[start] >= 0) continue
    const path = []
    let id = start
    while (groups[id] < 0 && parentsById[id].length) {
      path.push(id)
      id = parentsById[id][0]
    }
    const root = groups[id] >= 0 ? groups[id] : id
    groups[id] = root
    while (path.length) groups[path.pop()] = root
  }

  const ids = Array.from({ length: dominion ? count : Math.min(16, count) }, (_, id) => id)
  const known = (id) => {
    if (!Number.isInteger(id) || id < 0 || id >= count)
      throw new RangeError('Unknown research technology ID ' + id)
  }
  const tradition = (id) => dominion && id >= 16 && id < 24

  const trail = (target) => {
    known(target)
    const all = [],
      seen = new Uint8Array(count),
      stack = [[target, false]]
    while (stack.length) {
      const [id, expanded] = stack.pop()
      if (expanded) {
        all.push(id)
        continue
      }
      if (seen[id]) continue
      seen[id] = 1
      stack.push([id, true])
      // LIFO preserves the catalog's declared prerequisite order.
      const parents = parentsById[id]
      for (let i = parents.length - 1; i >= 0; i--) if (!seen[parents[i]]) stack.push([parents[i], false])
    }
    const remaining = all.filter((id) => !learned(id))
    return { all, remaining, total: remaining.reduce((sum, id) => sum + price(id), 0) }
  }

  return {
    ids,
    roots: ids.filter((k) => !parentsById[k].length),
    parents(id) {
      known(id)
      return parentsById[id].slice()
    },
    children(id) {
      known(id)
      return childrenById[id].filter((k) => k < ids.length)
    },
    trail,
    group(id) {
      known(id)
      return groups[id]
    },
    blocked(id) {
      known(id)
      return tradition(id) && vow != null && 16 + (id % 4) !== vow
    },
    pending(id) {
      known(id)
      return tradition(id) && vow == null && !chartered
    },
  }
}

export { researchGraph }
