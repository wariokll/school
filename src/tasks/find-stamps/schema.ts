import { z } from 'zod'
import { contentId } from '../../content/lesson-schema'
import type { Difficulty } from '../../engine/contracts'

const shape = z.enum(['circle', 'triangle', 'star', 'square'])
const stripes = z.union([z.literal(0), z.literal(1), z.literal(2)])
const stamp = z.strictObject({ id: contentId, shape, stripes })
const rule = z.strictObject({ shape: shape.optional(), stripes: stripes.optional() })

export type Stamp = z.infer<typeof stamp>
export type StampRule = z.infer<typeof rule>

function matches(candidate: Stamp, target: StampRule): boolean {
  return (target.shape === undefined || candidate.shape === target.shape)
    && (target.stripes === undefined || candidate.stripes === target.stripes)
}

function boardSchema(size: number, double: boolean) {
  return z.strictObject({
    stamps: z.array(stamp).length(size),
    rule,
    hint: z.string().trim().min(1).max(120),
  }).superRefine(({ stamps, rule }, ctx) => {
    const report = (path: ['stamps' | 'rule'], message: string) => {
      ctx.addIssue({ code: 'custom', path, message })
    }
    const features = Number(rule.shape !== undefined) + Number(rule.stripes !== undefined)
    if (features !== (double ? 2 : 1)) report(['rule'], double ? 'Expected two features' : 'Expected one feature')
    if (new Set(stamps.map(({ id }) => id)).size !== stamps.length) report(['stamps'], 'Stamp IDs must be unique')
    const answerCount = stamps.filter((candidate) => matches(candidate, rule)).length
    if (answerCount === 0 || answerCount === stamps.length) report(['stamps'], 'Expected both matches and distractors')
    if (double && features === 2) {
      const shapeOnly = stamps.some((candidate) => candidate.shape === rule.shape && candidate.stripes !== rule.stripes)
      const stripesOnly = stamps.some((candidate) => candidate.shape !== rule.shape && candidate.stripes === rule.stripes)
      if (!shapeOnly || !stripesOnly) report(['stamps'], 'Expected a separate distractor for each feature')
    }
  })
}

export const findStampsSchema = z.strictObject({
  levels: z.tuple([boardSchema(4, false), boardSchema(6, false), boardSchema(8, true)]),
})

export type FindStampsConfig = z.infer<typeof findStampsSchema>
export type StampBoard = FindStampsConfig['levels'][number]

export function matchingStampIds(config: FindStampsConfig, difficulty: Difficulty): string[] {
  const { stamps, rule } = config.levels[difficulty - 1]
  return stamps.filter((candidate) => matches(candidate, rule)).map(({ id }) => id)
}
