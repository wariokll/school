import { parseLesson } from './lesson-schema'
import intro from './topic-01/postal-check.json'
import sortAddress from './topic-01/sort-address.json'
import { sortMailSchema } from '../tasks/sort-mail'
import stampShape from './topic-01/stamp-shape.json'
import { truthSchema } from '../tasks/truth-check/scene'
import { findStampsSchema } from '../tasks/find-stamps'
import type { ZodType } from 'zod'
const genres = new Map<string,ZodType>([['truth-check',truthSchema], ['find-stamps',findStampsSchema],['sort-mail',sortMailSchema]])
export const curriculum = [parseLesson(intro,genres),parseLesson(stampShape,genres),parseLesson(sortAddress,genres)] as const
export const getLesson = (id: string) => curriculum.find(lesson=>lesson.id===id)??curriculum[0]
