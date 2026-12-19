import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Difficulty, TaskContext } from '../../engine/contracts'
import { lightSequenceSchema, lightSequenceTask, type LightSequenceConfig } from './index'

const hint = 'Запомни, какая форма идёт за какой'
function config(): LightSequenceConfig {
  return { levels: [
    { sequence: ['amber-circle', 'blue-square'], hint },
    { sequence: ['green-triangle', 'amber-circle', 'violet-star'], hint },
    { sequence: ['green-triangle', 'blue-square', 'green-triangle', 'amber-circle', 'violet-star'], hint },
  ] }
}

function context(difficulty: Difficulty): TaskContext {
  return { difficulty, attempt: 1, mode: 'junior', signal: new AbortController().signal }
}

describe('light sequence', () => {
  it('accepts levels of 2, 3 and 5, including repeated signals', () => {
    const data = lightSequenceSchema.parse(config())
    for (const level of [1, 2, 3] as const) {
      const expected = data.levels[level - 1].sequence
      expect(lightSequenceTask.validate(data, [...expected], context(level))).toEqual({
        kind: 'correct', answer: expected,
      })
      expect(lightSequenceTask.hint(data, context(level))).toBe(hint)
      expect(lightSequenceTask.difficulty(context(level))).toBe(level)
    }
  })
  it('rejects permutations with the correct set and with the correct multiset', () => {
    const data = lightSequenceSchema.parse(config())
    expect(lightSequenceTask.validate(data, ['blue-square', 'amber-circle'], context(1))).toEqual({ kind: 'retry' })
    expect(lightSequenceTask.validate(data, [
      'green-triangle', 'green-triangle', 'blue-square', 'amber-circle', 'violet-star',
    ], context(3))).toEqual({ kind: 'retry' })
  })
  it('rejects missing signals, appending, malformed IDs and non-array answers', () => {
    const data = lightSequenceSchema.parse(config())
    for (const answer of [
      ['amber-circle'], ['amber-circle', 'blue-square', 'violet-star'],
      ['amber-circle', 'purple'], ['amber-circle', 2], { 0: 'amber-circle', 1: 'blue-square' }, null,
    ]) expect(lightSequenceTask.validate(data, answer, context(1))).toEqual({ kind: 'retry' })
  })
  it('rejects wrong lengths, one repeating light, unsupported IDs, blank hints and unexpected config keys', () => {
    const [one, two, three] = config().levels
    for (const input of [
      { levels: [one, two] },
      { levels: [one, one, three] },
      { levels: [one, two, { ...three, sequence: ['green-triangle'] }] },
      { levels: [{ ...one, sequence: ['amber-circle', 'amber-circle'] }, two, three] },
      { levels: [{ ...one, sequence: ['amber-circle', 'red-circle'] }, two, three] },
      { levels: [{ ...one, hint: '  ' }, two, three] },
      { levels: [{ ...one, timingMs: 200 }, two, three] },
    ]) expect(lightSequenceSchema.safeParse(input).success).toBe(false)
  })
  it('keeps the original order visible without any auto-start and names the colored shapes', () => {
    const data = lightSequenceSchema.parse(config())
    const html = renderToStaticMarkup(lightSequenceTask.render(data, context(3), () => undefined))
    expect(html).toContain('aria-label="Огни для запоминания"')
    expect(html.match(/<li class="light-chain__token">/g)).toHaveLength(5)
    expect(html.indexOf('Зелёный треугольник')).toBeLessThan(html.indexOf('Синий квадрат'))
    expect(html.indexOf('Синий квадрат')).toBeLessThan(html.lastIndexOf('Зелёный треугольник'))
    expect(html).toContain('Начать повтор')
    expect(html).not.toContain('Подтвердить')
  })
})
