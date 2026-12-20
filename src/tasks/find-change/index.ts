import { createElement } from 'react'
import type { Task } from '../../engine/contracts'
import { FindChangeBoard } from './board'
import { changedWindowIds, type FindChangeConfig } from './schema'

export { findChangeSchema, changedWindowIds, type FindChangeConfig } from './schema'

export const findChangeTask: Task<FindChangeConfig, readonly string[]> = {
  render(config, context, submit) {
    const board = config.levels[context.difficulty - 1]
    return createElement(FindChangeBoard, {
      key: JSON.stringify(board),
      board,
      submit: (ids) => { if (!context.signal.aborted) submit(ids) },
    })
  },
  validate(config, answer, context) {
    if (!Array.isArray(answer) || !answer.every((id) => typeof id === 'string')) return { kind: 'retry' }
    const expected = changedWindowIds(config, context.difficulty)
    const actual = new Set(answer)
    if (actual.size !== expected.length || expected.some((id) => !actual.has(id))) return { kind: 'retry' }
    return { kind: 'correct', answer: expected }
  },
  hint: (config, context) => config.levels[context.difficulty - 1].hint,
  difficulty: (context) => context.difficulty,
}
