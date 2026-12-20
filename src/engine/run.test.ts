import { describe, expect, it } from 'vitest'
import { createRun, runReducer, TASKS_PER_LESSON, type RunState } from './run'

function answer(state: RunState, result: 'correct' | 'retry') {
  return runReducer(state, { type: 'answer', taskIndex: state.taskIndex, result })
}

function next(state: RunState) {
  return runReducer(state, { type: 'next', taskIndex: state.taskIndex })
}

function hint(state: RunState) {
  return runReducer(state, { type: 'hint', taskIndex: state.taskIndex })
}

function play(mode: 'junior' | 'senior' = 'senior') {
  return runReducer(createRun('wind-mail', mode), { type: 'start' })
}

describe('lesson runner', () => {
  it('starts each age mode at its own difficulty and only accepts active task actions', () => {
    const intro = createRun('wind-mail', 'junior')
    expect(intro).toMatchObject({ phase: 'intro', difficulty: 1, stars: null })
    expect(answer(intro, 'correct')).toBe(intro)
    expect(play('junior')).toMatchObject({ phase: 'playing', difficulty: 1, attempt: 1 })
    const active = play()
    expect(active.difficulty).toBe(2)
    expect(next(active)).toBe(active)
    expect(runReducer(active, { type: 'answer', taskIndex: 1, result: 'correct' })).toBe(active)
  })

  it('allows retries without changing the displayed task; two consecutive errors ease the next task', () => {
    const one = answer(play(), 'retry')
    expect(one).toMatchObject({ taskIndex: 0, attempt: 2, difficulty: 2, pendingDifficulty: 2, feedback: 'retry' })
    expect(next(one)).toBe(one)
    const two = answer(hint(one), 'retry')
    expect(two).toMatchObject({ taskIndex: 0, attempt: 3, difficulty: 2, pendingDifficulty: 1 })
    const solved = answer(two, 'correct')
    expect(solved).toMatchObject({ taskIndex: 0, feedback: 'correct', independentCorrect: 0, retryStreak: 0 })
    expect(answer(solved, 'retry')).toBe(solved)
    expect(next(solved)).toMatchObject({ taskIndex: 1, attempt: 1, difficulty: 1, hintUsed: false, feedback: null })
  })

  it('a correctly retried task resets the error streak before the following task', () => {
    const following = next(answer(answer(play(), 'retry'), 'correct'))
    expect(answer(following, 'retry')).toMatchObject({ retryStreak: 1, difficulty: 2, pendingDifficulty: 2 })
  })

  it('raises difficulty after exactly three consecutive first-pass answers, only on Next and up to level 3', () => {
    let state = play()
    for (let index = 0; index < 8; index += 1) {
      const shown = state.difficulty
      state = answer(state, 'correct')
      expect(state.difficulty).toBe(shown)
      expect(state.pendingDifficulty).toBe(index < 2 ? 2 : 3)
      state = next(state)
    }
    expect(state).toMatchObject({ difficulty: 3, phase: 'complete', independentCorrect: 8, stars: 3 })
  })

  it('only eases one level for a single task even after many retries', () => {
    let state = play()
    for (let index = 0; index < 3; index += 1) state = next(answer(state, 'correct'))
    expect(state.difficulty).toBe(3)
    for (let attempt = 0; attempt < 5; attempt += 1) state = answer(state, 'retry')
    expect(state).toMatchObject({ taskIndex: 3, difficulty: 3, pendingDifficulty: 2, attempt: 6 })
    expect(next(answer(state, 'correct'))).toMatchObject({ taskIndex: 4, difficulty: 2 })
  })

  it('leaves difficulty at the lower floor and breaks a first-pass streak on a retry', () => {
    let state = play('junior')
    state = next(answer(next(answer(state, 'correct')), 'correct'))
    state = answer(answer(answer(state, 'retry'), 'retry'), 'correct')
    expect(state).toMatchObject({ correctStreak: 0, difficulty: 1, pendingDifficulty: 1 })
    state = next(answer(next(state), 'correct'))
    expect(state).toMatchObject({ correctStreak: 1, difficulty: 1, pendingDifficulty: 1 })
  })

  it.each([[0, 3], [1, 2], [2, 2], [3, 1], [8, 1]])(
    'awards the expected stars after all eight tasks when %i were solved with a hint',
    (hinted, stars) => {
      let state = play()
      for (let index = 0; index < TASKS_PER_LESSON; index += 1) {
        expect(state.taskIndex).toBe(index)
        if (index < hinted) {
          const helped = hint(state)
          expect(helped).toMatchObject({ attempt: 1, feedback: null, retryStreak: 0 })
          expect(hint(helped)).toBe(helped)
          state = helped
        }
        state = answer(state, 'correct')
        expect(state).toMatchObject({ phase: 'playing', stars: null })
        expect(answer(state, 'correct')).toBe(state)
        expect(hint(state)).toBe(state)
        state = next(state)
      }
      expect(state).toMatchObject({ phase: 'complete', stars, independentCorrect: TASKS_PER_LESSON - hinted })
      expect(next(state)).toBe(state)
    },
  )

  it('does not apply an answer from a previous task, and permits replay without carrying results', () => {
    const nextTask = next(answer(play(), 'correct'))
    expect(runReducer(nextTask, { type: 'answer', taskIndex: 0, result: 'correct' })).toBe(nextTask)
    expect(runReducer(nextTask, { type: 'next', taskIndex: 0 })).toBe(nextTask)
    expect(runReducer(nextTask, { type: 'leave' })).toEqual(createRun('wind-mail', 'senior'))
    expect(runReducer(nextTask, { type: 'restart' })).toEqual(play())
  })
})
