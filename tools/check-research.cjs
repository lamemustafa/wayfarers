'use strict'
// Exercise the released HTML offline. Each run uses a separate, disposable browser context.
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url'),
  path = require('node:path')
const { engines, launch } = require('./browser.cjs')
const G = require('../server/app/round.cjs')
const url = pathToFileURL(path.resolve(__dirname, '../docs/game.html')).href
const key = 'wayfarers.realm.v1'
async function run(browser, engine, style, width, height) {
  const s = G.start(44, 0, 0, 2, 0, 0, { mode: 'solo', style, roam: true, rival: 1 })
  const start = s.units[0].at,
    point = G.W(s).C[start],
    count = style === 'dominion' ? G.tech.length : 16
  const save = {
    s,
    parked: [],
    routes: {},
    pins: {},
    swift: false,
    notes: [],
    history: [],
    sel: start,
    mode: 'unit',
    target: null,
    cam: { x: point.X, y: point.Y, z: 1 },
    grid: false,
  }
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: width < 760,
    deviceScaleFactor: 1,
    hasTouch: true,
    offline: true,
    reducedMotion: 'reduce',
  })
  try {
    const failures = []
    page.on('pageerror', (e) => failures.push(e.message))
    page.setDefaultTimeout(4000)
    await page.addInitScript(
      ([k, raw]) => {
        if (!localStorage.getItem(k)) localStorage.setItem(k, raw)
      },
      [key, JSON.stringify(save)]
    )
    const op = (id) => page.locator('[data-op="' + id + '"]:visible').first()
    const tap = (id) => op(id).tap()
    const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
    const check = async (k) => {
      assert.equal(await page.locator('.techTitle strong').first().innerText(), G.tech[k][0])
      const layout = await page.evaluate(() => {
        const el = (s) => document.querySelector(s)
        const over = ['#panAtlas', '.study', '.journeyMap', '.routes'].filter(
          (s) => el(s).scrollWidth > el(s).clientWidth + 1
        )
        const ids = Array.from(document.querySelectorAll('[data-island]'), (e) => +e.dataset.island)
        const images = Array.from(document.querySelectorAll('.islandArt img')).filter(
          (e) => !e.src || e.src.endsWith('/undefined')
        ).length
        return { over, ids, images, chosen: Number(el('.island.selected').dataset.island) }
      })
      assert.deepEqual(layout.over, [], engine + ' ' + style + ' ' + G.tech[k][0] + ': ' + layout.over)
      assert.equal(layout.images, 0)
      assert.equal(layout.chosen, k)
      assert(layout.ids.every((id) => id < count))
      assert.equal(layout.ids.length, count)
      assert.equal(await page.locator('.forkPage').count(), 0)
    }
    await page.goto(url)
    await page.waitForSelector('[data-loaded]')
    if (style === 'dominion') {
      const fresh = async () => {
        await page.evaluate(([k, value]) => localStorage.setItem(k, value), [key, JSON.stringify(save)])
        await page.reload()
        await page.waitForSelector('[data-loaded]')
      }
      const layer = await page.locator('#board').boundingBox(),
        deck = await page.locator('#deck').boundingBox()
      const centerX = layer.x + layer.width / 2,
        centerY = layer.y + (layer.height - deck.height + 10) / 2
      assert.equal(await op('checkStep').count(), 0)
      assert.match(await page.locator('.moveKey').innerText(), /Move only/)
      for (const step of [1, 2]) {
        const order = G.field(s, s.units[0]).find(
          (o) =>
            o.k === 'go' &&
            o.path.length === step &&
            G.W(s).C[o.j].X < point.X &&
            G.W(s).C[o.j].Y <= point.Y &&
            G.W(s).C[o.j].X > point.X - 190
        )
        assert.equal(order.stop, step === 2)
        const at = G.W(s).C[order.j],
          x = centerX + at.X - point.X,
          y = centerY + at.Y - point.Y
        await page.mouse.move(x, y)
        await page.mouse.down()
        try {
          await op('previewGo:' + order.j).waitFor({ state: 'visible' })
        } finally {
          await page.mouse.up()
        }
        assert.equal((await read()).s.units[0].at, start)
        assert.match(
          await page.locator('#panel').innerText(),
          order.stop ? /Action spent/i : /keep your action/i
        )
        await page.locator('#close').tap()
        await page.touchscreen.tap(x, y)
        await page.waitForFunction(
          ([k, j]) => JSON.parse(localStorage.getItem(k)).s.units[0].at === j,
          [key, order.j]
        )
        assert.equal((await read()).s.units[0].fast, order.stop)
        await fresh()
      }
      const town = G.mine(s, 0)[0]
      await page.locator('#cities').tap()
      await tap('town:' + town.at)
      await tap('train')
      const offers = G.city(s, town).filter((o) => o.k === 'train')
      assert.equal(await page.locator('.hireChoice').count(), offers.length)
      const guard = offers.find((o) => o.v === 1)
      assert(!(await page.locator('#panel [data-op^="node:"]').count()))
      await tap('hire:1')
      await page.waitForFunction(
        (k) =>
          JSON.parse(localStorage.getItem(k)).s.units.some((u) => u.born === 1 && u.p === 0 && u.r === 1),
        key
      )
      const hired = (await read()).s
      assert.deepEqual(
        hired.sides[0].stock,
        s.sides[0].stock.map((n, i) => n - guard.cost[i])
      )
      assert(hired.units.find((u) => u.r === 1 && u.p === 0).done)
      await fresh()
      console.log(engine, 'hold preview, cancel, tap, move-and-act, move-only and Guard hire passed')
    }

    await page.locator('#research').tap()
    assert.equal(await page.locator('#panel').getAttribute('data-kind'), 'tree')
    assert.equal(await page.locator('[data-island]').count(), count)
    assert.equal(await page.locator('.forkPage').count(), 0)
    // Ready is a picker, never a one-tap purchase. Moving through the
    // diagram and its shortcuts must leave the campaign unmodified.
    const untouched = await read()
    const readyList = page.locator('.readyList')
    await readyList.locator('summary').tap()
    assert.deepEqual(await readyList.locator('button').evaluateAll((els) => els.map((el) => el.dataset.op)), [
      'node:1',
      'node:2',
      'node:3',
    ])
    await readyList.locator('[data-op="node:1"]').tap()
    await check(1)
    await readyList.locator('summary').tap()
    await readyList.locator('[data-op="node:2"]').tap()
    await check(2)
    await page.locator('.nextDiscoveries [data-op="node:6"]').tap()
    await check(6)
    if (style === 'dominion') {
      await readyList.locator('summary').tap()
      const sea = await page.locator('#panAtlas').boundingBox()
      const water = { x: sea.width - 52, y: 46 }
      assert(
        await page.locator('#panAtlas').evaluate((pan, point) => {
          const rect = pan.getBoundingClientRect()
          const el = document.elementFromPoint(rect.x + point.x, rect.y + point.y)
          return pan.contains(el) && !el.closest('button')
        }, water)
      )
      await page.locator('#panAtlas').tap({ position: water })
      assert.equal(await page.locator('.readyList[open]').count(), 0)
      await check(6)
      await page.locator('.pathTab[data-path="0"]').tap()
      await page.locator('[data-island="8"]').tap()
      await check(8)
      const other = page.locator('.pathTab[data-path="1"]')
      assert.match(await other.getAttribute('aria-label'), /Masonry, Passes/)
      assert.equal(await other.locator('.stepNumber').innerText(), '2+1')
      assert.match(await page.locator('.island.selected').getAttribute('aria-label'), /Step 4 of 4/)
      await other.tap()
      await check(1)
    }
    assert.deepEqual(await read(), untouched)
    await page.locator('.readyList summary').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('.readyList[open]').count(), 0)
    assert(await page.locator('#panel').isVisible())
    // A straight vertical route has a zero-width SVG bounding box.
    const lengths = await page
      .locator('.path:visible .pathLinks path:not(.wake)')
      .evaluateAll((links) => links.map((link) => link.getTotalLength()))
    assert(lengths.length > 0 && lengths.every((length) => length > 0))
    assert(
      await page.locator('.path:visible img').evaluateAll(async (images) => {
        await Promise.all(images.map((image) => image.decode()))
        return images.length > 0 && images.every((image) => image.naturalWidth > 0)
      })
    )
    for (let k = 0; k < count; k++) {
      await page.locator('[data-island="' + k + '"]').evaluate((el) => el.click())
      await check(k)
      assert.deepEqual(
        await page
          .locator('[data-island][data-kind="parents"]')
          .evaluateAll((els) => els.map((el) => +el.dataset.island).sort((a, b) => a - b)),
        [...G.tech[k][2]].sort((a, b) => a - b)
      )
    }
    await tap('findTech')
    const goalCount = style === 'dominion' ? 10 : 9
    await page.waitForFunction(async (expected) => {
      const images = Array.from(document.querySelectorAll('#goals img'))
      await Promise.all(images.map((image) => image.decode().catch(() => {})))
      return images.length === expected && images.every((image) => image.complete && image.naturalWidth > 0)
    }, goalCount)
    const goals = await page.locator('#goals button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const art = button.querySelector('img')
        return { src: art.currentSrc || art.src, loaded: art.complete && art.naturalWidth > 0 }
      })
    )
    assert.equal(goals.length, goalCount)
    assert.equal(new Set(goals.map((goal) => goal.src)).size, goalCount)
    assert(goals.every((goal) => goal.loaded))
    await page.getByRole('button', { name: 'Train', exact: true }).tap()
    const expected = G.unlock.filter((j) => j != null && j < count).sort((a, b) => a - b)
    assert.deepEqual(
      await page
        .locator('#entries button:visible')
        .evaluateAll((btns) => btns.map((el) => Number(el.dataset.tech)).sort((a, b) => a - b)),
      expected
    )
    await page.fill('#seek', 'Shipyards')
    await page.keyboard.press('Enter')
    await check(8)
    assert.deepEqual(
      await page.locator('[data-kind="parents"]').evaluateAll((els) => els.map((el) => +el.dataset.island)),
      G.tech[8][2]
    )
    assert.equal(await page.locator('[data-op="study:8"]').count(), 0)
    const sum = [4, 1, 5, 8].reduce((v, k) => v + G.price(s, 0, k), 0)
    assert((await page.locator('.journey summary').innerText()).includes(sum + ' Insight'))
    await page.locator('.journey summary').tap()
    assert.deepEqual(await page.locator('.routeKey').evaluateAll((els) => els.map((e) => e.dataset.op)), [
      'node:4',
      'node:1',
      'node:5',
      'node:8',
    ])
    await tap('pin:8')
    assert.equal((await read()).pins[0], 8)
    await page.reload()
    await page.waitForSelector('[data-loaded]')
    await page.locator('#research').tap()
    await check(8)
    await page.locator('.payStudy').tap()
    await check(4)
    await page.locator('.island.selected').focus()
    await page.keyboard.press('Home')
    await check(0)
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.island), '1')
    await page.keyboard.press('Enter')
    await check(1)
    await tap('node:3')
    await check(3)
    const before = await read(),
      price = G.price(before.s, 0, 3)
    await tap('study:3')
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).s.sides[0].study, key)
    const after = await read()
    assert(G.has(after.s, 0, 3))
    assert.equal(after.s.sides[0].stock[3], before.s.sides[0].stock[3] - price)
    assert.equal(after.s.round, before.s.round)
    await page.reload()
    await page.waitForSelector('[data-loaded]')
    await page.locator('#research').tap()
    assert.equal(await page.locator('.study [data-op^="study:"]').count(), 0)
    assert(G.has((await read()).s, 0, 3))
    assert.deepEqual(failures, [])
    console.log(
      engine,
      width,
      height,
      style,
      count,
      'discoveries, search, price, pin, reload, keyboard and purchase passed'
    )
  } finally {
    await page.close()
  }
}
;(async () => {
  for (const engine of engines) {
    const browser = await launch(engine)
    try {
      for (const config of [
        ['dominion', 390, 844],
        ['crown', 320, 600],
        ['wake', 1060, 740],
      ])
        await run(browser, engine, ...config)
    } finally {
      await browser.close()
    }
  }
})().catch((err) => {
  console.error(err.stack)
  process.exitCode = 1
})
