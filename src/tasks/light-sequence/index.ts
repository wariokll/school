import { createElement } from 'react'
import type { Task } from '../../engine/contracts'
import { LightSequenceBoard } from './board'
import type { LightId, LightSequenceConfig } from './schema'

export { lightSequenceSchema, type LightId, type LightSequenceConfig } from './schema'

export const lightSequenceTask: Task<LightSequenceConfig, readonly LightId[]> = {
  render(config, context, submit) {
    const { sequence } = config.levels[context.difficulty - 1]
    return createElement(LightSequenceBoard, {
      key: sequence.join('|'),
      sequence,
      submit: (answer) => { if (!context.signal.aborted) submit(answer) },
    })
  },
  validate(config, answer, context) {
    const expected = config.levels[context.difficulty - 1].sequence
    if (!Array.isArray(answer) || expected.length !== answer.length
      || expected.some((id, index) => answer[index] !== id)) return { kind: 'retry' }
    return { kind: 'correct', answer: [...expected] }
  },
  hint: (config, context) => config.levels[context.difficulty - 1].hint,
  difficulty: (context) => context.difficulty,
}
