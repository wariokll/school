import { z } from 'zod'
import { contentId } from '../../content/lesson-schema'
import type { Difficulty } from '../../engine/contracts'

const shape = z.enum(['circle', 'triangle', 'star', 'square'])
const stripes = z.union([z.literal(0), z.literal(1), z.literal(2)])
const parcel = z.strictObject({ shape, stripes })
const rule = z.strictObject({
  shape: shape.optional(),
  stripes: stripes.optional(),
  notShape: shape.optional(),
  notStripes: stripes.optional(),
})
const tray = z.strictObject({ id: contentId, rule })

export type Parcel = z.infer<typeof parcel>
export type TrayRule = z.infer<typeof rule>

function matches(item: Parcel, rule: TrayRule) {
  return (rule.shape === undefined || item.shape === rule.shape)
    && (rule.stripes === undefined || item.stripes === rule.stripes)
    && (rule.notShape === undefined || item.shape !== rule.notShape)
    && (rule.notStripes === undefined || item.stripes !== rule.notStripes)
}

function boardSchema(level: Difficulty) {
  return z.strictObject({
    parcel,
    trays: z.array(tray).length(3),
    hint: z.string().trim().min(1).max(120),
  }).superRefine(({ parcel, trays }, ctx) => {
    if (new Set(trays.map(({ id }) => id)).size !== trays.length) {
      ctx.addIssue({ code: 'custom', path: ['trays'], message: 'Tray IDs must be unique' })
    }
    for (const [index, { rule }] of trays.entries()) {
      const positive = Number(rule.shape !== undefined) + Number(rule.stripes !== undefined)
      const negative = Number(rule.notShape !== undefined) + Number(rule.notStripes !== undefined)
      const sameAxis = (rule.shape !== undefined && rule.notShape !== undefined)
        || (rule.stripes !== undefined && rule.notStripes !== undefined)
      const valid = level === 1 ? positive === 1 && negative === 0
        : level === 2 ? positive === 2 && negative === 0
        : positive + negative >= 1 && !sameAxis
      if (!valid) ctx.addIssue({ code: 'custom', path: ['trays', index, 'rule'], message: 'Invalid features for level' })
    }
    const matching = trays.filter(({ rule }) => matches(parcel, rule))
    if (matching.length !== 1) {
      ctx.addIssue({ code: 'custom', path: ['trays'], message: 'Exactly one tray must match this parcel' })
    } else if (level === 3 && matching[0].rule.notShape === undefined && matching[0].rule.notStripes === undefined) {
      ctx.addIssue({ code: 'custom', path: ['trays'], message: 'The matching tray must use an exclusion' })
    }
  })
}

export const sortMailSchema = z.strictObject({
  levels: z.tuple([boardSchema(1), boardSchema(2), boardSchema(3)]),
})

export type SortMailConfig = z.infer<typeof sortMailSchema>
export type SortMailBoardConfig = SortMailConfig['levels'][number]

export function matchingTrayId(config: SortMailConfig, difficulty: Difficulty): string | undefined {
  const { parcel, trays } = config.levels[difficulty - 1]
  const matching = trays.filter(({ rule }) => matches(parcel, rule))
  return matching.length === 1 ? matching[0].id : undefined
}
