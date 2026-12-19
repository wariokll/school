import { z } from 'zod'
import { contentId,parseLesson,type Lesson } from './lesson-schema'
import ordered from './catalog.json'
import { genres } from './genre-schemas'
const metaSchema=z.strictObject({id:contentId,topic:z.string().max(64),teaser:z.string().max(140),requires:contentId.nullable(),title:z.string().min(1).max(48),path:z.string().regex(/^\.\/topic-[0-9]{2}\/[a-z0-9-]+\.json$/)})
const catalog=z.array(metaSchema).min(1).parse(ordered)
const discovered=import.meta.glob('./topic-*/*.json',{import:'default',eager:true})
const lessons=new Map<string,Lesson>(), paths=new Map<string,string>()
for(const [path,raw] of Object.entries(discovered)) {
  const validated=parseLesson(raw,genres)
  if(lessons.has(validated.id))throw Error('Duplicate lesson: '+validated.id)
  if(validated.tasks.length!==8)throw Error('Current runner requires exactly eight tasks: '+validated.id)
  lessons.set(validated.id,validated); paths.set(validated.id,path)
}
const seen=new Set<string>()
for(const entry of catalog){
  if(seen.has(entry.id)||entry.requires!==null&&!seen.has(entry.requires)||paths.get(entry.id)!==entry.path||lessons.get(entry.id)?.title!==entry.title)throw Error('Invalid lesson order: '+entry.id)
  seen.add(entry.id)
}
if(lessons.size!==seen.size||catalog[0].id!=='postal-check')throw Error('Catalog and source lessons do not agree')
export const curriculum=catalog.map(entry=>lessons.get(entry.id)!)
export const lessonMap=Object.fromEntries(catalog.slice(1).map(entry=>[entry.id,entry]))
export const getLesson=(id:string)=>lessons.get(id)??curriculum[0]
