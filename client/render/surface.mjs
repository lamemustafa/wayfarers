import { paintState } from './state.mjs'

function init(v, ctx) {
  paintState.context = ctx
  paintState.scale = v.cam.z
  paintState.context.setTransform(
    v.dpr * paintState.scale,
    0,
    0,
    v.dpr * paintState.scale,
    v.dpr * (v.width * 0.5 - v.cam.x * paintState.scale),
    v.dpr * (v.height * 0.5 - v.cam.y * paintState.scale)
  )
  paintState.context.lineCap = paintState.context.lineJoin = 'round'
  paintState.context.imageSmoothingEnabled = true
}
function clear(ctx) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
}
export { init, clear }
