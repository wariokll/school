import { createElement } from 'react'
import type { Task } from '../../engine/contracts'
import { FindStampsBoard } from './board'
import { matchingStampIds, type FindStampsConfig } from './schema'

export { findStampsSchema, matchingStampIds, type FindStampsConfig } from './schema'

export const findStampsTask: Task<FindStampsConfig, readonly string[]> = {
  render(config, context, submit) {
    const board = config.levels[context.difficulty - 1]
    return createElement(FindStampsBoard, {
      key: JSON.stringify(board),
      board,
      submit: (answer) => { if (!context.signal.aborted) submit(answer) },
    })
  },
  validate(config, answer, context) {
    if (!Array.isArray(answer) || !answer.every((id) => typeof id === 'string')) return { kind: 'retry' }
    const expected = matchingStampIds(config, context.difficulty)
    const actual = new Set(answer)
    if (expected.length !== actual.size || expected.some((id) => !actual.has(id))) return { kind: 'retry' }
    return { kind: 'correct', answer: expected }
  },
  hint: (config, context) => config.levels[context.difficulty - 1].hint,
  difficulty: (context) => context.difficulty,
}
