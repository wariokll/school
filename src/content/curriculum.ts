import { z } from 'zod'
import { contentId,parseLesson,type Lesson } from './lesson-schema'
import ordered from './catalog.json'
import { truthSchema } from '../tasks/truth-check/scene'
import { findStampsSchema } from '../tasks/find-stamps'
import { sortMailSchema } from '../tasks/sort-mail'
import { lightSequenceSchema } from '../tasks/light-sequence'
import { findChangeSchema } from '../tasks/find-change'
import { routePathSchema } from '../tasks/route-path'
import { rotateSignSchema } from '../tasks/rotate-sign'
import type { ZodType } from 'zod'
const genres = new Map<string,ZodType>([['truth-check',truthSchema], ['find-stamps',findStampsSchema],
  ['sort-mail',sortMailSchema],['light-sequence',lightSequenceSchema],['find-change',findChangeSchema],
  ['route-path',routePathSchema],['rotate-sign',rotateSignSchema]])
const metaSchema=z.strictObject({id:contentId,topic:z.string().max(64),teaser:z.string().max(140),requires:contentId.nullable()})
const catalog=z.array(metaSchema).min(1).parse(ordered)
const discovered=import.meta.glob('./topic-*/*.json',{import:'default',eager:true})
const lessons=new Map<string,Lesson>()
for(const raw of Object.values(discovered)) {
  const validated=parseLesson(raw,genres)
  if(lessons.has(validated.id))throw Error('Duplicate lesson: '+validated.id)
  if(validated.tasks.length!==8)throw Error('Current runner requires exactly eight tasks: '+validated.id)
  lessons.set(validated.id,validated)
}
const seen=new Set<string>()
for(const entry of catalog){
  if(seen.has(entry.id)||entry.requires!==null&&!seen.has(entry.requires)||!lessons.has(entry.id))throw Error('Invalid lesson order: '+entry.id)
  seen.add(entry.id)
}
if(lessons.size!==seen.size||catalog[0].id!=='postal-check')throw Error('Catalog and source lessons do not agree')
export const curriculum=catalog.map(entry=>lessons.get(entry.id)!)
export const lessonMap=Object.fromEntries(catalog.slice(1).map(entry=>[entry.id,entry]))
export const getLesson=(id:string)=>lessons.get(id)??curriculum[0]
