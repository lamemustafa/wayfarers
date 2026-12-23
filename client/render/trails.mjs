import { line, oval } from './brush.mjs'
import { paintState } from './state.mjs'

function trace(cl, a, b, angle, k) {
  paintState.context.save()
  paintState.context.translate(a, b)
  paintState.context.rotate(angle)
  paintState.context.scale(k, k)
  if (cl === 0) {
    line(
      [
        [-3, -1],
        [0, 1],
        [3, -1],
      ],
      '#f3fffb',
      1.65
    )
    line(
      [
        [-2, 2],
        [1, 3],
      ],
      '#8bd8db',
      1.22
    )
  }
  if (cl === 1) {
    for (let j = 0; j < 3; j++) {
      paintState.context.rotate(Math.PI / 3)
      line(
        [
          [-3, 0],
          [3, 0],
        ],
        '#fffefa',
        1.08
      )
    }
  }
  if (cl === 2) {
    oval(0, 0, 2.5, 1.37, '#ffc4b4')
    oval(0.05, -1.32, 1.32, 1.53, '#fff3d5')
  }
  if (cl === 3) {
    oval(0, 0, 3.48, 1.71, '#9ad753')
    line(
      [
        [-3, 0],
        [3, 0],
      ],
      '#e7ef8d',
      0.81
    )
  }
  paintState.context.restore()
}
export { trace }
