import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { parseLesson } from '../content/lesson-schema'
import { inspectProgress } from '../storage/progress-schema'

const lesson = {
  schemaVersion: 1, id: 'example', title: 'Пример', intro: 'Пробный набор',
  estimatedMinutes: 5, tasks: Array.from({ length: 6 }, (_, index) => ({
    id: `task-${index}`, genre: 'example', difficulty: 1,
    instruction: 'Выбери форму', hint: 'Посмотри на края', config: { count: 2 },
  })),
}
const genres = new Map([['example', z.strictObject({ count: z.number().int().min(1) })]])

describe('course contracts', () => {
  it('accepts a registered genre and valid input', () => {
    expect(parseLesson(lesson, genres).tasks).toHaveLength(6)
  })
  it('rejects unknown genres and invalid genre configuration', () => {
    expect(() => parseLesson(lesson, new Map())).toThrow('Unknown genre')
    const tasks = lesson.tasks.map((task) => ({ ...task, config: { count: 0 } }))
    expect(() => parseLesson({ ...lesson, tasks }, genres)).toThrow()
  })
  it('rejects duplicate task IDs', () => {
    expect(() => parseLesson({ ...lesson, tasks: Array(6).fill(lesson.tasks[0]) }, genres)).toThrow()
  })
  it('preserves the distinction between absent, corrupt and unsupported progress', () => {
    expect(inspectProgress(null).kind).toBe('empty')
    expect(inspectProgress({ version: 1 }).kind).toBe('invalid')
    expect(inspectProgress({ version: 2 }).kind).toBe('unsupported')
  })
  it('rejects arbitrary extra profile fields', () => {
    const record = {
      version: 1, settings: { mode: 'junior', narration: false, sound: true },
      completed: {}, artifacts: [], streak: { lastLocalDay: null, days: 0 },
    }
    expect(inspectProgress(record).kind).toBe('ready')
    expect(inspectProgress({ ...record, displayName: 'Test' }).kind).toBe('invalid')
  })
})
