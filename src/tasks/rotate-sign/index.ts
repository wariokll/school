import { createElement } from 'react'
import type { Task } from '../../engine/contracts'
import { RotateSignBoard } from './board'
import { equalMatrix, readRotation, rotateMatrix, type RotateSignConfig, type Rotation } from './schema'

export { rotateSignSchema, rotateMatrix, type RotateSignConfig, type Rotation } from './schema'

export const rotateSignTask: Task<RotateSignConfig, Rotation> = {
  render(config, context, submit) {
    const board = config.levels[context.difficulty - 1]
    return createElement(RotateSignBoard, {
      key: JSON.stringify(board),
      board,
      submit: (angle) => { if (!context.signal.aborted) submit(angle) },
    })
  },
  validate(config, answer, context) {
    const angle = readRotation(answer)
    if (angle === undefined) return { kind: 'retry' }
    const { source, target } = config.levels[context.difficulty - 1]
    return equalMatrix(rotateMatrix(source, angle), target) ? { kind: 'correct', answer: angle } : { kind: 'retry' }
  },
  hint: (config, context) => config.levels[context.difficulty - 1].hint,
  difficulty: (context) => context.difficulty,
}
