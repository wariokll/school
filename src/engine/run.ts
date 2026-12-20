import type { AgeMode, Difficulty, RunnerAction, RunnerSession } from './contracts'

export const TASKS_PER_LESSON = 8
export const STARTING_DIFFICULTY = { junior: 1, senior: 2 } as const satisfies Record<AgeMode, Difficulty>

export type RunStars = 1 | 2 | 3

export type RunState = RunnerSession & Readonly<{
  mode: AgeMode
  // Only copied to difficulty on Next: never change the task the child can see.
  pendingDifficulty: Difficulty
  attempt: number
  feedback: null | 'retry' | 'correct'
  hintUsed: boolean
  independentCorrect: number
  stars: RunStars | null
}>

export type RunAction = RunnerAction
  | { type: 'restart' }
  | { type: 'hint' | 'next'; taskIndex: number }

export function createRun(lessonId: string, mode: AgeMode): RunState {
  const difficulty = STARTING_DIFFICULTY[mode]
  return {
    lessonId, mode, difficulty, pendingDifficulty: difficulty,
    phase: 'intro', taskIndex: 0, attempt: 1, feedback: null,
    hintUsed: false, independentCorrect: 0, correctStreak: 0, retryStreak: 0,
    stars: null,
  }
}

function easier(level: Difficulty): Difficulty {
  return level === 3 ? 2 : 1
}

function harder(level: Difficulty): Difficulty {
  return level === 1 ? 2 : 3
}

function starsFor(independentCorrect: number): RunStars {
  if (independentCorrect === TASKS_PER_LESSON) return 3
  return independentCorrect >= 6 ? 2 : 1
}

export function runReducer(state: RunState, action: RunAction): RunState {
  switch (action.type) {
    case 'leave':
      return createRun(state.lessonId, state.mode)
    case 'restart':
      return { ...createRun(state.lessonId, state.mode), phase: 'playing' }
    case 'start':
      return state.phase === 'intro' ? { ...state, phase: 'playing' } : state
  }

  if (state.phase !== 'playing' || action.taskIndex !== state.taskIndex) return state

  switch (action.type) {
    case 'hint':
      return state.feedback !== 'correct' && !state.hintUsed ? { ...state, hintUsed: true } : state
    case 'answer': {
      if (state.feedback === 'correct') return state
      if (action.result === 'retry') {
        const retryStreak = state.retryStreak + 1
        const readyToEase = retryStreak === 2
        return {
          ...state,
          attempt: state.attempt + 1,
          feedback: 'retry',
          correctStreak: 0,
          retryStreak: readyToEase ? 0 : retryStreak,
          // A task only gets one adjustment, even if it takes several tries.
          pendingDifficulty: readyToEase ? easier(state.difficulty) : state.pendingDifficulty,
        }
      }

      // Hints do not count as errors. They remove only the independent star credit.
      const firstPass = state.attempt === 1
      const correctStreak = firstPass ? state.correctStreak + 1 : 0
      const readyToChallenge = correctStreak === 3
      return {
        ...state,
        feedback: 'correct',
        retryStreak: 0,
        correctStreak: readyToChallenge ? 0 : correctStreak,
        pendingDifficulty: readyToChallenge ? harder(state.difficulty) : state.pendingDifficulty,
        independentCorrect: state.independentCorrect + (firstPass && !state.hintUsed ? 1 : 0),
      }
    }
    case 'next':
      if (state.feedback !== 'correct') return state
      if (state.taskIndex === TASKS_PER_LESSON - 1) {
        return { ...state, phase: 'complete', feedback: null, stars: starsFor(state.independentCorrect) }
      }
      return {
        ...state,
        taskIndex: state.taskIndex + 1,
        difficulty: state.pendingDifficulty,
        attempt: 1,
        feedback: null,
        hintUsed: false,
      }
  }
}
