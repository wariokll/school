import { z } from 'zod'

export const contentId = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/).max(64)
const copy = (max: number) => z.string().trim().min(1).max(max)
const difficulty = z.union([z.literal(1), z.literal(2), z.literal(3)])

export const lessonSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: contentId,
  title: copy(48),
  intro: copy(160),
  estimatedMinutes: z.number().int().min(5).max(10),
  tasks: z.array(z.strictObject({
    id: contentId,
    genre: contentId,
    difficulty,
    instruction: copy(120),
    hint: copy(120),
    config: z.json(),
  })).min(6).max(10),
}).refine((lesson) => new Set(lesson.tasks.map(({ id }) => id)).size === lesson.tasks.length,
  'Task IDs must be unique within a lesson')

export type Lesson = z.infer<typeof lessonSchema>

export function parseLesson(input: unknown, genres: ReadonlyMap<string, z.ZodType>) {
  const lesson = lessonSchema.parse(input)
  for (const task of lesson.tasks) {
    const schema = genres.get(task.genre)
    if (!schema) throw new Error(`Unknown genre: ${task.genre}`)
    schema.parse(task.config)
  }
  return lesson
}
