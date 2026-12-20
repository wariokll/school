import { z } from 'zod'

export const ROTATIONS = [0, 90, 180, 270] as const
const rotationSchema = z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])
export type Rotation = z.infer<typeof rotationSchema>

export function readRotation(answer: unknown): Rotation | undefined {
  const result = rotationSchema.safeParse(answer)
  return result.success ? result.data : undefined
}

export function rotateMatrix(source: readonly string[], clockwise: Rotation): string[] {
  let current = [...source]
  for (let turn = 0; turn < clockwise / 90; turn += 1) {
    current = current.map((_, row) =>
      current.map((__, column) => current[current.length - 1 - column][row]).join(''))
  }
  return current
}

export function equalMatrix(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((row, index) => row === b[index])
}

function levelSchema(size: number) {
  const matrix = z.array(z.string().length(size).refine((row) => !/[^.#]/.test(row), 'Invalid matrix cell'))
    .length(size)
    .refine((rows) => rows.some((row) => row.includes('#')) && rows.some((row) => row.includes('.')),
      'Expected at least one marked cell and one empty cell')
  return z.strictObject({
    source: matrix, target: matrix, hint: z.string().trim().min(1).max(120),
  }).superRefine(({ source, target }, ctx) => {
    if (!ROTATIONS.some((angle) => equalMatrix(rotateMatrix(source, angle), target))) {
      ctx.addIssue({ code: 'custom', path: ['target'], message: 'Target must be a rotation of source' })
    }
  })
}

export const rotateSignSchema = z.strictObject({
  levels: z.tuple([levelSchema(3), levelSchema(4), levelSchema(5)]),
})
export type RotateSignConfig = z.infer<typeof rotateSignSchema>
export type RotateSignBoardConfig = RotateSignConfig['levels'][number]
