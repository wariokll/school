import { createElement } from 'react'
import type { Task } from '../../engine/contracts'
import { RoutePathBoard } from './board'
import { walkRoute, type RouteDirection, type RoutePathConfig } from './schema'

export { routePathSchema, walkRoute, type RouteDirection, type RoutePathConfig } from './schema'

export const routePathTask: Task<RoutePathConfig, readonly RouteDirection[]> = {
  render(config, context, submit) {
    const board = config.levels[context.difficulty - 1]
    return createElement(RoutePathBoard, {
      key: JSON.stringify(board),
      board,
      submit: (route) => { if (!context.signal.aborted) submit(route) },
    })
  },
  validate(config, answer, context) {
    const board = config.levels[context.difficulty - 1]
    const path = walkRoute(board, answer)
    const last = path?.at(-1)
    if (!Array.isArray(answer) || !last || board.grid[last[0]][last[1]] !== 'G') return { kind: 'retry' }
    return { kind: 'correct', answer: [...answer] }
  },
  hint: (config, context) => config.levels[context.difficulty - 1].hint,
  difficulty: (context) => context.difficulty,
}
