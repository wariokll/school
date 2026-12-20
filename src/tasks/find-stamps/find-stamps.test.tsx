import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Difficulty, TaskContext } from '../../engine/contracts'
import { findStampsSchema, findStampsTask, matchingStampIds } from './index'

const stamps = [
  { id: 'a', shape: 'star', stripes: 0 }, { id: 'b', shape: 'star', stripes: 1 },
  { id: 'c', shape: 'circle', stripes: 1 }, { id: 'd', shape: 'triangle', stripes: 2 },
  { id: 'e', shape: 'square', stripes: 0 }, { id: 'f', shape: 'circle', stripes: 2 },
  { id: 'g', shape: 'star', stripes: 1 }, { id: 'h', shape: 'square', stripes: 1 },
] as const

const hint = 'Проверь каждую марку'
function config() {
  return {
    levels: [
      { stamps: stamps.slice(0, 4), rule: { shape: 'star' }, hint },
      { stamps: stamps.slice(0, 6), rule: { stripes: 0 }, hint },
      { stamps: [...stamps], rule: { shape: 'star', stripes: 1 }, hint },
    ],
  }
}

function context(difficulty: Difficulty): TaskContext {
  return { difficulty, attempt: 1, mode: 'junior', signal: new AbortController().signal }
}

describe('find stamps', () => {
  it('derives answers using exactly the visible rule for each level', () => {
    const data = findStampsSchema.parse(config())
    expect(matchingStampIds(data, 1)).toEqual(['a', 'b'])
    expect(matchingStampIds(data, 2)).toEqual(['a', 'e'])
    expect(matchingStampIds(data, 3)).toEqual(['b', 'g'])
    expect(findStampsTask.hint(data, context(3))).toBe(hint)
  })
  it('accepts a complete set in any order, ignoring repeated IDs', () => {
    const data = findStampsSchema.parse(config())
    expect(findStampsTask.validate(data, ['g', 'b', 'g'], context(3))).toEqual({
      kind: 'correct', answer: ['b', 'g'],
    })
  })
  it('rejects partial, extra, malformed and unknown answers', () => {
    const data = findStampsSchema.parse(config())
    for (const answer of [['b'], ['b', 'g', 'a'], ['g', 'x'], [], [1, 'g'], { b: true, g: true }, 'bg', null]) {
      expect(findStampsTask.validate(data, answer, context(3))).toEqual({ kind: 'retry' })
    }
  })
  it('rejects malformed schemas, ambiguous all-or-none boards, and invalid board sizes', () => {
    const { levels } = config()
    const [one, two, three] = levels
    const invalid = [
      { levels, unrelated: true },
      { levels: [one, two] },
      { levels: [{ ...one, stamps: stamps.slice(0, 3) }, two, three] },
      { levels: [{ ...one, stamps: [stamps[0], stamps[0], stamps[2], stamps[3]] }, two, three] },
      { levels: [{ ...one, rule: { shape: 'square' } }, two, three] },
      { levels: [{ ...one, stamps: one.stamps.map((item) => ({ ...item, shape: 'star' })) }, two, three] },
      { levels: [{ ...one, rule: { shape: 'star', stripes: 0 } }, two, three] },
      { levels: [{ ...one, rule: { shape: 'star', color: 'blue' } }, two, three] },
      { levels: [one, two, { ...three, rule: { shape: 'star' } }] },
      { levels: [one, two, { ...three, stamps: three.stamps.map((item) => ({
        ...item, stripes: item.shape === 'star' ? 1 : item.stripes,
      })) }] },
    ]
    for (const candidate of invalid) expect(findStampsSchema.safeParse(candidate).success).toBe(false)
  })
  it('renders the two-feature rule, eight toggle buttons named by shape and stripes, and explicit confirmation', () => {
    const data = findStampsSchema.parse(config())
    const html = renderToStaticMarkup(findStampsTask.render(data, context(3), () => undefined))
    expect(html).toContain('<legend>Выбери все подходящие марки: звезда и одна полоска.</legend>')
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(8)
    expect(html).toContain('aria-label="Марка 1: Звезда, без полосок"')
    expect(html).toMatch(/<button[^>]+stamp-find__submit[^>]+disabled=""[^>]*>Подтвердить<\/button>/)
  })
})
