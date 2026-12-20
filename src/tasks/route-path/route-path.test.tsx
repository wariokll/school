import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Difficulty, TaskContext } from '../../engine/contracts'
import { routePathSchema, routePathTask, walkRoute, type RoutePathConfig } from './index'

const hint = 'Обойди препятствие по краю'
function config(): RoutePathConfig {
  return { levels: [
    { grid: ['S..', '.#.', '..G'], budget: 6, hint },
    { grid: ['S...', '.##.', '..#.', '...G'], budget: 6, hint },
    { grid: ['S....', '###..', '...#.', '.#.#.', '....G'], budget: 8, hint },
  ] }
}

function context(difficulty: Difficulty): TaskContext {
  return { difficulty, attempt: 1, mode: 'junior', signal: new AbortController().signal }
}

describe('route path', () => {
  it('accepts multiple distinct routes including a legal detour within budget', () => {
    const data = routePathSchema.parse(config())
    for (const route of [
      ['right', 'right', 'down', 'down'],
      ['down', 'down', 'right', 'right'],
      ['right', 'left', 'down', 'down', 'right', 'right'],
    ]) expect(routePathTask.validate(data, route, context(1))).toEqual({ kind: 'correct', answer: route })
    expect(routePathTask.hint(data, context(1))).toBe(hint)
  })
  it('rejects blocked, off-board, incomplete, over-budget and malformed routes', () => {
    const data = routePathSchema.parse(config())
    for (const route of [
      ['right', 'down', 'right', 'down'],
      ['up', 'down', 'down', 'down', 'right', 'right'],
      ['down', 'down', 'right'],
      ['left', 'right'],
      ['right', 'left', 'right', 'left', 'right', 'right', 'down', 'down'],
      ['right', 'diag', 'right', 'down', 'down'],
      ['RIGHT'], 'right', null,
    ]) expect(routePathTask.validate(data, route, context(1))).toEqual({ kind: 'retry' })
  })
  it('tracks the traversed cells and can cross start or goal without teleporting', () => {
    const { levels } = routePathSchema.parse(config())
    expect(walkRoute(levels[0], ['down', 'down', 'right', 'right', 'up', 'down']))
      .toEqual([[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [2, 2]])
    expect(walkRoute(levels[0], ['right', 'left'])).toEqual([[0, 0], [0, 1], [0, 0]])
    expect(walkRoute(levels[0], ['right', 'down'])).toBeNull()
  })
  it('checks rectangular dimensions, unique endpoints, symbols and reachability in the budget', () => {
    const [one, two, three] = config().levels
    for (const input of [
      { levels: [one, two] },
      { levels: [one, two, three], extras: true },
      { levels: [{ ...one, grid: ['S..', '.#', '..G'] }, two, three] },
      { levels: [{ ...one, grid: ['S..', '.#\n', '..G'] }, two, three] },
      { levels: [{ ...one, grid: ['S..', '.X.', '..G'] }, two, three] },
      { levels: [{ ...one, grid: ['SS.', '.#.', '..G'] }, two, three] },
      { levels: [{ ...one, grid: ['S..', '.#.', '...'] }, two, three] },
      { levels: [{ ...one, grid: ['S#.', '##.', '..G'] }, two, three] },
      { levels: [{ ...one, budget: 3 }, two, three] },
      { levels: [{ ...one, budget: 9 }, two, three] },
    ]) expect(routePathSchema.safeParse(input).success).toBe(false)
  })
  it('renders the tactile controls and equivalent coordinates, endpoints and obstacles', () => {
    const html = renderToStaticMarkup(routePathTask.render(routePathSchema.parse(config()), context(1), () => undefined))
    expect(html.match(/<td/g)).toHaveLength(9)
    expect(html).toContain('Строка 1, столбец 1: Старт, ты здесь')
    expect(html).toContain('Строка 2, столбец 2: Преграда')
    expect(html).toContain('Строка 3, столбец 3: Цель')
    expect(html).toContain('Шагов: 0 из 6')
    for (const text of ['Вверх', 'Вправо', 'Вниз', 'Влево', 'Отменить шаг', 'Сначала', 'Подтвердить']) {
      expect(html).toContain(text)
    }
  })
})
