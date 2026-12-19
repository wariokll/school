import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Difficulty, TaskContext } from '../../engine/contracts'
import { matchingTrayId, sortMailSchema, sortMailTask, type SortMailConfig } from './index'

const hint = 'Проверь каждое правило на лотке'
function config(): SortMailConfig {
  const parcel = { shape: 'star', stripes: 1 } as const
  return {
    levels: [
      { parcel, hint, trays: [
        { id: 'one-a', rule: { shape: 'square' } },
        { id: 'one-b', rule: { shape: 'star' } },
        { id: 'one-c', rule: { shape: 'circle' } },
      ] },
      { parcel, hint, trays: [
        { id: 'two-a', rule: { shape: 'star', stripes: 0 } },
        { id: 'two-b', rule: { shape: 'triangle', stripes: 1 } },
        { id: 'two-c', rule: { shape: 'star', stripes: 1 } },
      ] },
      { parcel, hint, trays: [
        { id: 'three-a', rule: { notShape: 'circle', stripes: 1 } },
        { id: 'three-b', rule: { shape: 'triangle', notStripes: 2 } },
        { id: 'three-c', rule: { notShape: 'star', stripes: 1 } },
      ] },
    ],
  }
}

function context(difficulty: Difficulty): TaskContext {
  return { difficulty, attempt: 1, mode: 'junior', signal: new AbortController().signal }
}

describe('sort mail', () => {
  it('derives exactly one answer without any stored answer field', () => {
    const data = sortMailSchema.parse(config())
    expect(matchingTrayId(data, 1)).toBe('one-b')
    expect(matchingTrayId(data, 2)).toBe('two-c')
    expect(matchingTrayId(data, 3)).toBe('three-a')
    expect(sortMailTask.hint(data, context(3))).toBe(hint)
  })
  it('supports zero as a visible feature and as an exclusion', () => {
    const data = config()
    data.levels[0].trays = [
      { id: 'zero', rule: { stripes: 0 } }, { id: 'one', rule: { stripes: 1 } }, { id: 'two', rule: { stripes: 2 } },
    ]
    data.levels[0].parcel = { shape: 'circle', stripes: 0 }
    data.levels[2].trays[0].rule = { notStripes: 0 }
    const parsed = sortMailSchema.parse(data)
    expect(matchingTrayId(parsed, 1)).toBe('zero')
    expect(matchingTrayId(parsed, 3)).toBe('three-a')
  })
  it('rejects tampered, unknown, incorrect or cross-level tray IDs', () => {
    const data = sortMailSchema.parse(config())
    expect(sortMailTask.validate(data, 'three-a', context(3))).toEqual({ kind: 'correct', answer: 'three-a' })
    for (const answer of ['three-b', 'three-c', 'two-c', '', 1, ['three-a'], null, undefined]) {
      expect(sortMailTask.validate(data, answer, context(3))).toEqual({ kind: 'retry' })
    }
  })
  it('rejects missing and multiple matches, duplicate IDs, and wrong feature counts', () => {
    const base = config()
    expect(sortMailSchema.safeParse({ ...base, answer: 'one-b' }).success).toBe(false)
    for (const trays of [
      [base.levels[0].trays[0], base.levels[0].trays[2]],
      [...base.levels[0].trays, { id: 'fourth', rule: { shape: 'triangle' } }],
      [{ id: 'one-a', rule: { shape: 'triangle' } }, ...base.levels[0].trays.slice(0, 2)],
      [{ id: 'other', rule: { shape: 'star' } }, ...base.levels[0].trays.slice(0, 2)],
      [{ id: 'other', rule: { notShape: 'star' } }, ...base.levels[0].trays.slice(0, 2)],
      [{ id: 'other', rule: { shape: 'star', stripes: 1 } }, ...base.levels[0].trays.slice(0, 2)],
      [{ id: 'other', rule: { shape: 'triangle' } }, ...base.levels[0].trays.filter(({ id }) => id !== 'one-b')],
    ]) {
      const data = config()
      data.levels[0].trays = trays as SortMailConfig['levels'][0]['trays']
      expect(sortMailSchema.safeParse(data).success).toBe(false)
    }
  })
  it('requires a conjunction on level two and an effective exclusion on level three', () => {
    const brokenTwo = config()
    brokenTwo.levels[1].trays[2].rule = { stripes: 1 }
    expect(sortMailSchema.safeParse(brokenTwo).success).toBe(false)
    const brokenThree = config()
    brokenThree.levels[2].trays[0].rule = { shape: 'star', stripes: 1 }
    expect(sortMailSchema.safeParse(brokenThree).success).toBe(false)
    brokenThree.levels[2].trays[0].rule = { shape: 'star', notShape: 'circle' }
    expect(sortMailSchema.safeParse(brokenThree).success).toBe(false)
  })
  it('renders a pressable parcel and tray rules, with trays locked until step one', () => {
    const data = sortMailSchema.parse(config())
    const html = renderToStaticMarkup(sortMailTask.render(data, context(3), () => undefined))
    expect(html).toContain('Шаг 1. Выбери посылку.')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('Посылка: звезда, одна полоска')
    expect(html).toContain('<fieldset class="mail-sort__trays" disabled="">')
    expect(html).toContain('не круг и одна полоска')
    expect(html.match(/class="mail-sort__tray"/g)).toHaveLength(3)
  })
})
