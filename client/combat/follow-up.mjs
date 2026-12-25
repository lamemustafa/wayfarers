// A shortcut to a forecast, never an extra order. Use the current seat's
// legal choices again after each hit. A defeated garrison may expose a wall.
export function followUp(G, s, p, selected, last) {
  if (
    s.style !== 'dominion' ||
    s.count < 3 ||
    s.turn !== p ||
    s.winner !== null ||
    last?.k !== 'hit' ||
    selected?.p !== p ||
    !selected.done ||
    last.i !== selected.at ||
    !G.sight(s, p).has(last.j)
  )
    return
  const target = G.unit(s, last.j) || G.town(s, last.j)
  if (!target || target.p < 0 || target.p === p) return
  const shots = []
  for (const crew of G.army(s, p)) {
    if (crew.done || crew.fast) continue
    const hit = G.field(s, crew).find((a) => a.k === 'hit' && a.j === last.j && a.hit > 0 && a.left > 0)
    if (hit && G.afford(s, hit)) shots.push({ crew, hit })
  }
  // Prefer a finish, then lower retaliation and higher damage. All other
  // attackers and the ordinary target picker remain available on the board.
  return shots.sort(
    (a, b) =>
      Number(b.hit.kill) - Number(a.hit.kill) ||
      a.hit.back - b.hit.back ||
      b.hit.hit - a.hit.hit ||
      a.crew.id - b.crew.id
  )[0]
}
