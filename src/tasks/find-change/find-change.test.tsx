import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Difficulty, TaskContext } from '../../engine/contracts'
import { changedWindowIds, findChangeSchema, findChangeTask, type FindChangeConfig } from './index'

const hint = 'Проверь каждое окно по номеру'
function config(): FindChangeConfig {
  const windows = [
    { id: 'a', before: 'lantern', after: 'dark' },
    { id: 'b', before: 'dark', after: 'dark' },
    { id: 'c', before: 'candle', after: 'candle' },
    { id: 'd', before: 'star', after: 'star' },
    { id: 'e', before: 'lantern', after: 'lantern' },
    { id: 'f', before: 'dark', after: 'star' },
  ] as const
  return { levels: [
    { windows: windows.slice(0, 3), hint },
    { windows: windows.slice(0, 5), hint },
    { windows: windows.slice(), hint },
  ] }
}

function context(difficulty: Difficulty): TaskContext {
  return { difficulty, attempt: 1, mode: 'junior', signal: new AbortController().signal }
}

describe('find change', () => {
  it('derives one or two changed windows by identity, not color or display position', () => {
    const data = findChangeSchema.parse(config())
    expect(changedWindowIds(data, 1)).toEqual(['a'])
    expect(changedWindowIds(data, 2)).toEqual(['a'])
    expect(changedWindowIds(data, 3)).toEqual(['a', 'f'])
    const final = data.levels[2]
    final.windows.reverse()
    expect(changedWindowIds(data, 3)).toEqual(['f', 'a'])
    expect(findChangeTask.hint(data, context(3))).toBe(hint)
  })
  it('accepts the exact changed set, regardless of order or duplicate valid IDs', () => {
    const data = findChangeSchema.parse(config())
    expect(findChangeTask.validate(data, ['f', 'a', 'f'], context(3))).toEqual({
      kind: 'correct', answer: ['a', 'f'],
    })
  })
  it('rejects partial, extra, malformed and unknown answers', () => {
    const data = findChangeSchema.parse(config())
    for (const answer of [['a'], ['f', 'b'], ['a', 'f', 'b'], ['a', 'unknown'], [1, 'f'], 'a', null, { a: true, f: true }]) {
      expect(findChangeTask.validate(data, answer, context(3))).toEqual({ kind: 'retry' })
    }
  })
  it('rejects duplicate IDs, wrong dimensions, unsupported states and wrong difference counts', () => {
    const [one, two, three] = config().levels
    for (const candidate of [
      { levels: [one, two] },
      { levels: [one, two, three], extras: true },
      { levels: [one, { ...two, windows: two.windows.slice(0, 3) }, three] },
      { levels: [one, two, { ...three, windows: three.windows.map((item, index) => index === 1 ? { ...item, id: 'a' } : item) }] },
      { levels: [one, two, { ...three, windows: three.windows.map((item) => item.id === 'a' ? { ...item, after: item.before } : item) }] },
      { levels: [one, two, { ...three, windows: three.windows.map((item) => item.id === 'b' ? { ...item, after: 'star' } : item) }] },
      { levels: [{ ...one, windows: one.windows.map((item) => ({ ...item, before: 'yellow' })) }, two, three] },
    ]) expect(findChangeSchema.safeParse(candidate).success).toBe(false)
  })
  it('shows only the first board initially, with text equivalent and an explicit second-board button', () => {
    const data = findChangeSchema.parse(config())
    const html = renderToStaticMarkup(findChangeTask.render(data, context(3), () => undefined))
    expect(html).toContain('aria-label="Окна в первом показе"')
    expect(html).toContain('Окно 1: фонарь')
    expect(html).toContain('Окно 6: темно')
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain('Окно 1: темно')
    expect(html).not.toContain('Окно 6: звезда')
    expect(html).not.toContain('aria-pressed')
    expect(html).toContain('Показать второй набор')
  })
})
