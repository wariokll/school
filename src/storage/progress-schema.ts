import { z } from 'zod'
import { contentId } from '../content/lesson-schema'

export const PROGRESS_VERSION = 1
export const progressSchema = z.strictObject({
  version: z.literal(PROGRESS_VERSION),
  settings: z.strictObject({
    mode: z.enum(['junior', 'senior']),
    sound: z.boolean(),
    narration: z.boolean(),
  }),
  completed: z.record(contentId, z.union([z.literal(1), z.literal(2), z.literal(3)])),
  artifacts: z.array(contentId).max(999),
  streak: z.strictObject({
    lastLocalDay: z.iso.date().nullable(),
    days: z.number().int().nonnegative(),
  }),
})

export type Progress = z.infer<typeof progressSchema>

export interface ProgressStorage {
  read(): Promise<unknown>
  write(progress: Progress): Promise<void>
  reset(): Promise<void>
}

export function inspectProgress(input: unknown) {
  const parsed = progressSchema.safeParse(input)
  if (parsed.success) return { kind: 'ready', progress: parsed.data } as const
  if (input === null || input === undefined) return { kind: 'empty' } as const
  const tag = z.object({ version: z.number().int() }).safeParse(input)
  if (tag.success && tag.data.version !== PROGRESS_VERSION) return { kind: 'unsupported' } as const
  return { kind: 'invalid' } as const
}
