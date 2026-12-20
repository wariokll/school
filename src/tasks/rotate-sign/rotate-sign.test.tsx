import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Difficulty, TaskContext } from '../../engine/contracts'
import { rotateMatrix, rotateSignSchema, rotateSignTask, type RotateSignConfig } from './index'

const hint = 'Сравни метки в углах'
const one = ['#..', '##.', '..#']
function config(): RotateSignConfig {
  const two = ['#...', '##..', '.###', '....']
  const three = ['#...#', '....#', '.##..', '.....', '#....']
  return { levels: [
    { source: one, target: ['.##', '.#.', '#..'], hint },
    { source: two, target: rotateMatrix(two, 180), hint },
    { source: three, target: rotateMatrix(three, 270), hint },
  ] }
}

function context(difficulty: Difficulty): TaskContext {
  return { difficulty, attempt: 1, mode: 'junior', signal: new AbortController().signal }
}

describe('rotate sign', () => {
  it('rotates clockwise by 90, 180 and 270 degrees without touching the original', () => {
    const source = Object.freeze([...one])
    expect(rotateMatrix(source, 0)).toEqual(one)
    expect(rotateMatrix(source, 90)).toEqual(['.##', '.#.', '#..'])
    expect(rotateMatrix(source, 180)).toEqual(['#..', '.##', '..#'])
    expect(rotateMatrix(source, 270)).toEqual(['..#', '.#.', '##.'])
    expect(source).toEqual(one)
  })
  it('accepts the matching structure at all three difficulty levels', () => {
    const data = rotateSignSchema.parse(config())
    expect(rotateSignTask.validate(data, 90, context(1))).toEqual({ kind: 'correct', answer: 90 })
    expect(rotateSignTask.validate(data, 180, context(2))).toEqual({ kind: 'correct', answer: 180 })
    expect(rotateSignTask.validate(data, 270, context(3))).toEqual({ kind: 'correct', answer: 270 })
    expect(rotateSignTask.hint(data, context(3))).toBe(hint)
  })
  it('accepts all equivalent 180-degree symmetric solutions and no different visual orientation', () => {
    const data = config()
    data.levels[0] = { source: ['#..', '.#.', '..#'], target: ['..#', '.#.', '#..'], hint }
    const parsed = rotateSignSchema.parse(data)
    for (const angle of [90, 270]) {
      expect(rotateSignTask.validate(parsed, angle, context(1))).toEqual({ kind: 'correct', answer: angle })
    }
    for (const angle of [0, 180]) expect(rotateSignTask.validate(parsed, angle, context(1))).toEqual({ kind: 'retry' })
  })
  it('accepts all four solutions for a 90-degree symmetric sign', () => {
    const data = config()
    const cross = ['.#.', '###', '.#.']
    data.levels[0] = { source: cross, target: cross, hint }
    const parsed = rotateSignSchema.parse(data)
    for (const angle of [0, 90, 180, 270]) {
      expect(rotateSignTask.validate(parsed, angle, context(1))).toEqual({ kind: 'correct', answer: angle })
    }
  })
  it('rejects forged angles, matrices passed as answers, and orientations with different structure', () => {
    const data = rotateSignSchema.parse(config())
    for (const answer of ['90', 89, -90, 630, 180, 270, 0, NaN, Infinity, one, { angle: 90 }, null]) {
      expect(rotateSignTask.validate(data, answer, context(1))).toEqual({ kind: 'retry' })
    }
  })
  it('rejects malformed, reflected and unreachable matrices as well as extraneous fields', () => {
    const [first, second, third] = config().levels
    for (const input of [
      { levels: [first, second] },
      { levels: [first, second, third], undefinedKey: true },
      { levels: [{ ...first, source: ['#..', '##', '..#'] }, second, third] },
      { levels: [{ ...first, source: ['#.\n', '##.', '..#'] }, second, third] },
      { levels: [{ ...first, source: ['...', '...', '...'] }, second, third] },
      { levels: [{ ...first, target: ['..#', '.##', '#..'] }, second, third] },
      { levels: [{ ...first, target: ['#..', '...', '...'] }, second, third] },
      { levels: [{ ...first, answer: 90 }, second, third] },
    ]) expect(rotateSignSchema.safeParse(input).success).toBe(false)
  })
  it('renders two named shapes and only the player’s angle, with native controls', () => {
    const data = rotateSignSchema.parse(config())
    const html = renderToStaticMarkup(rotateSignTask.render(data, context(1), () => undefined))
    expect(html).toContain('role="img" aria-label="Твоя табличка. 3 на 3. Строка 1: отмечены клетки 1.')
    expect(html).toContain('role="img" aria-label="Образец. 3 на 3. Строка 1: отмечены клетки 2, 3.')
    expect(html).toContain('Угол твоей таблички: 0°')
    expect(html).not.toContain('90°')
    expect(html).toContain('Налево')
    expect(html).toContain('Направо')
    expect(html).toContain('Подтвердить')
  })
})
