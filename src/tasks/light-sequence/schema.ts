import { z } from 'zod'

export const LIGHT_IDS = ['amber-circle', 'blue-square', 'green-triangle', 'violet-star'] as const
const lightId = z.enum(LIGHT_IDS)
export type LightId = z.infer<typeof lightId>

function levelSchema(length: 2 | 3 | 5) {
  return z.strictObject({
    sequence: z.array(lightId).length(length)
      .refine((sequence) => new Set(sequence).size >= 2, 'Expected at least two different lights'),
    hint: z.string().trim().min(1).max(120),
  })
}

export const lightSequenceSchema = z.strictObject({
  levels: z.tuple([levelSchema(2), levelSchema(3), levelSchema(5)]),
})

export type LightSequenceConfig = z.infer<typeof lightSequenceSchema>
