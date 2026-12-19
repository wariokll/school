import { truthSchema } from '../tasks/truth-check/scene'
import { findStampsSchema } from '../tasks/find-stamps'
import { sortMailSchema } from '../tasks/sort-mail'
import { lightSequenceSchema } from '../tasks/light-sequence'
import { findChangeSchema } from '../tasks/find-change'
import { routePathSchema } from '../tasks/route-path'
import { rotateSignSchema } from '../tasks/rotate-sign'
import type { ZodType } from 'zod'
export const genres = new Map<string,ZodType>([['truth-check',truthSchema], ['find-stamps',findStampsSchema],
  ['sort-mail',sortMailSchema],['light-sequence',lightSequenceSchema],['find-change',findChangeSchema],
  ['route-path',routePathSchema],['rotate-sign',rotateSignSchema]])
