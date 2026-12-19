import { z } from 'zod'
import { contentId } from '../../content/lesson-schema'
import type { Difficulty } from '../../engine/contracts'

const state = z.enum(['dark', 'candle', 'lantern', 'star'])
const window = z.strictObject({ id: contentId, before: state, after: state })
export type WindowState = z.infer<typeof state>

function levelSchema(size: number, differences: number) {
  return z.strictObject({
    windows: z.array(window).length(size),
    hint: z.string().trim().min(1).max(120),
  }).superRefine(({ windows }, ctx) => {
    if (new Set(windows.map(({ id }) => id)).size !== windows.length) {
      ctx.addIssue({ code: 'custom', path: ['windows'], message: 'Window IDs must be unique' })
    }
    if (windows.filter(({ before, after }) => before !== after).length !== differences) {
      ctx.addIssue({ code: 'custom', path: ['windows'], message: `Expected exactly ${differences} changed windows` })
    }
  })
}

export const findChangeSchema = z.strictObject({
  levels: z.tuple([levelSchema(3, 1), levelSchema(5, 1), levelSchema(6, 2)]),
})
export type FindChangeConfig = z.infer<typeof findChangeSchema>
export type FindChangeBoardConfig = FindChangeConfig['levels'][number]

export function changedWindowIds(config: FindChangeConfig, difficulty: Difficulty): string[] {
  return config.levels[difficulty - 1].windows.filter(({ before, after }) => before !== after).map(({ id }) => id)
}
