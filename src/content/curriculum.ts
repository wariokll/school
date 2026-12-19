import { parseLesson } from './lesson-schema'
import intro from './topic-01/postal-check.json'
import beacons from './topic-02/two-beacons.json'
import { lightSequenceSchema } from '../tasks/light-sequence'
import sortAddress from './topic-01/sort-address.json'
import { sortMailSchema } from '../tasks/sort-mail'
import stampShape from './topic-01/stamp-shape.json'
import { truthSchema } from '../tasks/truth-check/scene'
import { findStampsSchema } from '../tasks/find-stamps'
import type { ZodType } from 'zod'
const genres = new Map<string,ZodType>([['truth-check',truthSchema], ['find-stamps',findStampsSchema],['sort-mail',sortMailSchema],['light-sequence',lightSequenceSchema]])
export const curriculum = [parseLesson(intro,genres),parseLesson(stampShape,genres),parseLesson(sortAddress,genres),parseLesson(beacons,genres)] as const
export const getLesson = (id: string) => curriculum.find(lesson=>lesson.id===id)??curriculum[0]
