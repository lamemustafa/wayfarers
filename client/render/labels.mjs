import { G, cream, deep, glyph, gold, icons, ink, line, oval, rect, wine, word } from './brush.mjs'
import { paintState } from './state.mjs'
import { color } from './sprites.mjs'

// When a tall roof projects into the row above, keep the neighbour's
// status over its own tile and leave the top of the tower legible.
function bySpire(c) {
  return paintState.world.near[c.i].some(
    (j) => paintState.world.C[j].X > c.X && paintState.world.C[j].Y > c.Y && paintState.towns.get(j)?.lvl >= 2
  )
}
// The number belongs to the settlement. Leave the separate crew HP bar clear.
function wallShield(t, a, b) {
  paintState.context.save()
  paintState.context.translate(a, b)
  const citadel = t.perk === 1,
    damaged = t.wall < G.maxwall(t)
  const edge = citadel ? '#ffce60' : cream
  paintState.context.beginPath()
  paintState.context.moveTo(0, -9)
  paintState.context.lineTo(11, -7)
  paintState.context.lineTo(10, 2)
  paintState.context.quadraticCurveTo(9, 8, 0, 11)
  paintState.context.quadraticCurveTo(-9, 8, -10, 2)
  paintState.context.lineTo(-11, -7)
  paintState.context.closePath()
  paintState.context.fillStyle = damaged ? '#8e351e' : ink
  paintState.context.fill()
  paintState.context.lineJoin = 'round'
  paintState.context.lineWidth = 2
  paintState.context.strokeStyle = edge
  paintState.context.stroke()
  if (citadel)
    line(
      [
        [-9, -8],
        [-9, -11],
        [-5, -11],
        [-5, -8],
        [0, -8],
        [0, -11],
        [4, -11],
        [4, -8],
        [9, -8],
        [9, -11],
      ],
      edge,
      1.8
    )
  word(String(t.wall), 0, 0.4, 11.5, '#fff7d9', 800)
  paintState.context.restore()
}
function labels(v, c) {
  const { i, X: a, Y: b } = c,
    { s } = v,
    t = paintState.towns.get(i),
    u = paintState.troops.get(i),
    k = paintState.world.map[i],
    opt = paintState.reach.get(i),
    q = Math.min(1.85, Math.max(0.64, 1 / paintState.scale))
  if (t?.chart) {
    oval(a, b + 22, 13, 13, ink, cream, 2)
    word('?', a, b + 22, 16, gold)
  } else if (t && t.p >= 0) {
    const col = color(s, t.p),
      ready = t.p === paintState.viewer && G.city(s, t).some((a) => G.afford(s, a))
    paintState.context.save()
    paintState.context.translate(a + (u ? -19 : paintState.scale >= 0.84 ? -6 : 0), b + (u ? 16 : 29))
    paintState.context.scale(q, q)
    const sz = u ? 25 : 45
    rect(-sz / 2, -5, sz, 10, 5, ink, cream, 1.4)
    rect(-sz / 2 + 2, -3, Math.max(1, ((sz - 4) * t.wall) / G.maxwall(t)), 6, 3, color(s, t.p, 1))
    if (!u) {
      oval(-24, 0, 10, 10, col, cream, 1.55)
      word(String(t.lvl + 1), -24, 0, 12, 'white')
      if (ready) {
        oval(24, 0, 10, 10, cream, col, 1.35)
        glyph('hammer', 24, 0, 15, col, col)
      }
    } else if (ready) glyph('hammer', -15, -1, 16, ink, gold)
    if (
      t.p === paintState.viewer &&
      !paintState.watch &&
      s.winner === null &&
      !v.study &&
      paintState.scale >= 0.68 &&
      !opt &&
      (i === v.sel || t.wall < G.maxwall(t) || t.perk === 1)
    ) {
      wallShield(t, u ? 5 : 0, 0)
    } else if (!u && G.watchPower(s, t) && ((i === v.sel && v.mode === 'town') || opt?.k === 'hit')) {
      glyph('guard', 0, -1, 16, ink, gold)
    }
    paintState.context.restore()
  }
  if (u && u.id !== v.motion?.id && (!G.isShip(s, u) || paintState.context === v.sky)) {
    const busy = !G.available(s, u) || u.done || (u.moved && !G.field(s, u).some((a) => a.k !== 'promote'))
    const dx =
      a + (t ? 19 : paintState.harbors.has(i) || paintState.work.has(i) || (u.r === 4 && k !== 5) ? 13 : 0)
    paintState.context.save()
    paintState.context.translate(
      dx - (bySpire(c) ? Math.min(21, 19 * q) : 0),
      b + (t || paintState.harbors.has(i) ? 36 : 31)
    )
    paintState.context.scale(q, q)
    rect(-19, -4, 39, 9, 5, ink, '#fff2c7', 1.3)
    const step = 34 / G.hp(u)
    for (let n = 0; n < u.hp; n++) rect(-16 + n * step, -2, step - 0.88, 5, 1, color(s, u.p, 1))
    if (u.p === paintState.viewer) {
      oval(21, 0, 7, 7, busy ? ink : cream, cream, 1.35)
      glyph(
        u.born === s.round ? 'clock' : busy ? 'check' : 'next',
        21,
        0,
        12,
        busy ? cream : wine,
        undefined,
        2.7
      )
    } else {
      oval(21, 0, 9.7, 9.7, color(s, u.p), cream, 1.6)
      glyph('guard', 21, 0, 14, cream, undefined, 2.5)
    }
    if (k === 6) {
      oval(-18, -13, 10, 10, ink, cream, 1.5)
      glyph('stone', -18, -13, 15, cream, gold)
    }
    const quay = paintState.harbors.get(i)
    if (
      s.charters &&
      quay?.p === paintState.viewer &&
      quay.lvl &&
      !quay.charter &&
      u.p === paintState.viewer &&
      !u.done &&
      !u.fast &&
      !v.aim
    ) {
      oval(-15, -48, 10, 10, gold, ink, 1.7)
      glyph('anchor', -15, -48, 15, ink)
    }
    if (G.evolved(s, u) && G.kind(s, u) > 4) glyph('star', -20, -16, 16, ink, gold)
    if (u.patrol != null) {
      oval(-20, -1, 10, 10, ink, gold, 1.5)
      glyph('guard', -20, -1, 15, gold, cream)
    } else {
      // Filled stars are promotions earned. A hollow star only means one is ready to choose.
      const ready = u.xp >= 2 && u.rank < 2
      if (u.rank) glyph('star', -23, 0, 18, '#774015', gold)
      if (u.rank === 2) glyph('star', -33, 0, 13, '#774015', gold)
      if (ready) glyph('star', u.rank ? -37 : -23, 0, u.rank ? 15 : 18, gold, '#4a2a10', 2.6)
    }
    paintState.context.restore()
  }
  if (
    u?.p === paintState.viewer &&
    !v.busy &&
    i === v.sel &&
    v.mode === 'unit' &&
    !v.aim &&
    (!G.isShip(s, u) || paintState.context === v.sky)
  ) {
    const g = v.opts.find((o) => o.k === 'gather')
    if (g) {
      paintState.context.save()
      paintState.context.translate(a + (u.r === 0 && [1, 2].includes(G.clan(s, u.p)) ? 28 : -28), b + 12)
      paintState.context.scale(q, q)
      rect(-19, -10, 38, 20, 8, ink, cream, 1.3)
      glyph(icons[g.stock], -9, 0, 14, gold)
      word('+' + g.amount, 7, 0, 12, cream)
      paintState.context.restore()
    }
  }
  if (
    !opt &&
    !u &&
    paintState.work.has(i) &&
    paintState.work.get(i).p === paintState.viewer &&
    paintState.scale > 0.6
  ) {
    const source = paintState.production.get(i),
      n = source?.n || 0
    paintState.context.save()
    paintState.context.translate(a - (bySpire(c) ? Math.min(14, 11 * q) : 0), b + 28)
    paintState.context.scale(q, q)
    const extra = source?.second,
      add = extra ? 14 : 0
    const hue = ['#ffe899', '#ffc18d', '#ccf2ff', '#e5cbff']
    rect(-15 - add, -8, 30 + 2 * add, 16, 6, '#233e35e8', '#ffefb699', 0.9)
    glyph(source ? icons[source.stock] : 'guard', -8 - add, 0, 12, source ? hue[source.stock] : gold)
    word('+' + (source ? n : 2), 6 - add, 0, 11, cream)
    if (extra) {
      glyph(icons[extra.stock], 6, 0, 12, hue[extra.stock])
      word('+' + extra.n, 20, 0, 11, cream)
    }
    paintState.context.restore()
  }
  if (!opt || v.busy || paintState.scale < 0.48 || (u && G.isShip(s, u) && paintState.context !== v.sky))
    return
  paintState.context.save()
  if (opt.k === 'go') {
    const far = opt.path.length > 1,
      step = opt.path.length
    const site = t?.p === -1 && [0, 1, 4, 5, 7].includes(G.unit(s, v.sel)?.r)
    paintState.context.translate(
      a +
        (t && !site
          ? t.p >= 0
            ? -29
            : 32
          : k === 1 || k === 3 || k === 7 || k === 2 || k === 0 || paintState.work.has(i)
            ? 20
            : 0),
      b +
        (site
          ? v.height < 448
            ? b < v.cam.y
              ? 32
              : 9
            : 23
          : t
            ? 9
            : k === 1 || k === 2 || k === 3 || k === 6 || k === 7 || k === 0 || paintState.work.has(i)
              ? 20
              : 12)
    )
    paintState.context.scale(q, q)
    if (opt.road) {
      // Twin arrowheads mark a free first step. Keep the usual gold/underline cue.
      const c = opt.stop ? cream : ink
      rect(-18, -11, 36, 22, 7, opt.stop ? deep : gold, opt.stop ? gold : ink, 1.8)
      for (let z of [-12, -6])
        line(
          [
            [z, -4],
            [z + 4, 0],
            [z, 4],
          ],
          c,
          2.4
        )
      word(String(step), 9, -1, 13, c)
      if (opt.stop)
        line(
          [
            [5, 6],
            [13, 6],
          ],
          c,
          1.6
        )
      if (site) glyph('flag', -19, -10, 15, ink, gold)
    } else if (opt.guided) {
      rect(-17, -11, 34, 23, 7, '#124b52', gold, 2)
      glyph('kite', -6, 0, 16, gold)
      word(String(step), 9, -1, 12, cream)
      line(
        [
          [5, 6],
          [13, 6],
        ],
        cream,
        1.6
      )
    } else if (site) {
      rect(-17, -12, 34, 24, 10, '#ffdc74', '#713a12', 1.7)
      glyph('flag', far ? -5 : 0, 0, 18, '#713512', '#f9a019')
      if (far) {
        rect(5, -10, 16, 20, 5, opt.stride ? gold : deep, cream, 1.3)
        word(String(step), 13, -1, 11, opt.stride ? ink : cream)
        if (!opt.stride)
          line(
            [
              [10, 5],
              [16, 5],
            ],
            cream,
            1.4
          )
      }
    } else if (opt.stride) {
      rect(-16, -11, 32, 22, 8, gold, ink, 2)
      glyph('foot', -5, 0, 15, ink)
      word(String(step), 8, 0, 12, ink)
    } else if (far && !opt.pilot && !opt.stop) {
      rect(-17, -11, 34, 23, 9, gold, ink, 2)
      glyph('fish', -6, 0, 16, ink)
      word(String(step), 9, 0, 12, ink)
    } else if (opt.pilot) {
      rect(-17, -11, 34, 23, 9, gold, ink, 2)
      glyph('anchor', -6, 0, 16, ink)
      word('2', 9, 0, 12, ink)
    } else if (opt.board) {
      oval(0, 0, 13, 13, deep, cream, 1.9)
      glyph('ship', 0, -1, 18, cream)
    } else if (!far) {
      oval(0, 1, 12.1, 12.1, '#075848', '#f4ffdb', 1.7)
      glyph('foot', 0, 1, 18, cream, cream, 1.2)
    } else {
      rect(-10.5, -10, 21, 22, 5, '#254164', '#e6f2ff', 1.65)
      word(String(step), 0, -1, 12.5, cream)
      line(
        [
          [-4, 6],
          [4, 6],
        ],
        cream,
        1.8
      )
    }
  } else if (opt.k === 'hit') {
    const east = (a - v.cam.x) * paintState.scale > v.width / 2 - 47
    paintState.context.translate(a + (east ? -22 : 22), b - 19)
    paintState.context.scale(q, q)
    oval(0, 0, 15, 15, wine, cream, 2)
    glyph('sword', 0, 0, 21, cream, cream)
  }
  paintState.context.restore()
}

export { labels }
