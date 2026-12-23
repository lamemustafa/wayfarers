/* Original two-tone navigation and trade marks. */
const Glyph = (() => {
  const paths = {
    kite: 'M14 2 4 6l5 12 11-9ZM4 6l16 3M14 2 9 18c-1 4-6-2-7 2m3-3-1 5',
    compass: 'M12 2a10 10 0 1 0 .01 0M16.5 6.5l-2 8-7 3 2-8ZM10 10l4 4',
    undo: 'M8 5 3 10l5 5M4 10h10a5 5 0 1 1 0 10H9',
    sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
    mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
    food: 'M5 22 17 5M16 8q-2-5 5-6 1 6-5 6ZM13 12q-7-2-3-8 4 2 3 8ZM9 17q-7-2-4-8 5 2 4 8ZM13 12q4-5 9-1-4 5-9 1ZM9 17q4-5 9-1-3 6-9 1Z',
    wood: 'M3 14 14 3q7-1 7 7L10 21M3 14q-3 7 7 7 1-8-7-7ZM7 17v1M9 12l7-6m-4 9 6-6',
    ore: 'M2 15l4-9 9-3 7 11-6 6H8ZM6 6l5 4 4-7m-4 7-3 10m3-10 11 4',
    idea: 'M12 2 4 10l8 12 8-12ZM4 10h16M12 2v20',
    heart: 'M12 20 3 11Q0 1 9 4l3 3 3-3Q24 1 21 11Z',
    check: 'm4 12 5 5L20 6',
    plus: 'M4 12h16M12 4v16',
    minus: 'M4 12h16',
    close: 'M5 5l14 14M5 19 19 5',
    center: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M9 12h6m-3-3v6',
    home: 'M2 11 12 3l10 8M5 9v12h5v-6h4v6h5V9',
    crown: 'M3 6l4 4 5-7 5 7 4-4-3 12H6ZM6 21h12',
    next: 'm5 6 6 6-6 6M13 6l6 6-6 6',
    star: 'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z',
    town: 'M3 21V7h4v4h3V3h4v8h3V7h4v14h-7v-5h-4v5Z',
    ship: 'M2 15h20l-4 5H7ZM11 2v11H4ZM14 4l6 9h-6Z',
    anchor: 'M12 7V3a2 2 0 1 0 .01 0M12 7v14M5 10h14M2 15q10 13 20 0M2 15l4 1m12 0 4-1',
    fish: 'M3 13Q9 2 17 11l5-3v10l-5-4Q10 22 3 13ZM8 11v1',
    peak: 'M2 20 11 3l6 11 2-4 4 10ZM7 12l3 1 2-3 4 3',
    mill: 'M8 20h9l-2-8H9ZM12 10 5 3l-2 3 9 4 8-6-2-2ZM12 10l-7 7m7-7 8 6',
    sword: 'M4 3l4 1 12 14-2 2L4 7ZM13 18l5-5M17 8l3-5-5 3-2 3M8 13l-6 7m4-8 5 5',
    bow: 'M4 3q16-1 16 17L4 3ZM3 21 20 4M15 4h5v5',
    guard: 'M12 2 4 5v7q1 7 8 10 7-3 8-10V5ZM12 5v13',
    tree: 'M11 20h2m-1 0v-7M5 13h14M5 13V8H2V3h6v5H5m14 5V8h3V3h-6v5h3M9 21v-5h6v5Z',
    flag: 'M6 22V3q6 4 14 0v10q-8 4-14 0',
    stone: 'M12 2 7 8l1 9h8l1-9ZM7 8h10M5 17l-2 4h18l-2-4',
    clock: 'M12 2a10 10 0 1 0 .01 0M12 6v7l4 2',
    lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    hammer: 'M3 7 9 2l6 5-4 5-3-2Z M11 10l9 10 2-2L13 8',
    map: 'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17M15 5v17',
    info: 'M12 2a10 10 0 1 0 .01 0M12 10v7m0-11v.5',
    foot: 'M8 5q-6-3-5 6l5 1 2-4ZM3 15l4 1-1 3-4-1ZM16 8q6-4 6 6l-6 1-2-4ZM17 18l4-1 1 3-4 1Z',
  }
  const mark = (k, size = 21) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true" class="i-${k}"><path d="${paths[k]}"/></svg>`
  return { mark, paths }
})()

export { Glyph }
