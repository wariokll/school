import type { ReactNode } from 'react'

export type Difficulty = 1 | 2 | 3
export type AgeMode = 'junior' | 'senior'
export type TaskContext = Readonly<{
  difficulty: Difficulty
  mode: AgeMode
  attempt: number
  signal: AbortSignal
}>

export type Task<Config, Answer> = Readonly<{
  render: (config: Config, context: TaskContext, submit: (answer: Answer) => void) => ReactNode
  validate: (config: Config, answer: unknown, context: TaskContext) =>
    | { kind: 'correct'; answer: Answer }
    | { kind: 'retry' }
  hint: (config: Config, context: TaskContext) => string
  difficulty: (context: TaskContext) => Difficulty
}>

export type RunnerSession = Readonly<{
  lessonId: string
  taskIndex: number
  difficulty: Difficulty
  correctStreak: number
  retryStreak: number
  phase: 'intro' | 'playing' | 'complete'
}>

export type RunnerAction =
  | { type: 'start' }
  | { type: 'answer'; taskIndex: number; result: 'correct' | 'retry' }
  | { type: 'leave' }
