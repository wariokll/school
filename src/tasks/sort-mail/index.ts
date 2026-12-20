import { createElement } from 'react'
import type { Task } from '../../engine/contracts'
import { SortMailBoard } from './board'
import { matchingTrayId, type SortMailConfig } from './schema'

export { sortMailSchema, matchingTrayId, type SortMailConfig } from './schema'

export const sortMailTask: Task<SortMailConfig, string> = {
  render(config, context, submit) {
    const board = config.levels[context.difficulty - 1]
    return createElement(SortMailBoard, {
      key: JSON.stringify(board),
      board,
      submit: (id) => { if (!context.signal.aborted) submit(id) },
    })
  },
  validate(config, answer, context) {
    if (typeof answer !== 'string' || answer !== matchingTrayId(config, context.difficulty)) return { kind: 'retry' }
    return { kind: 'correct', answer }
  },
  hint: (config, context) => config.levels[context.difficulty - 1].hint,
  difficulty: (context) => context.difficulty,
}
