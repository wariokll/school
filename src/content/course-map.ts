import metadata from './catalog.json'
import type { Lesson } from './lesson-schema'
export const courseMap=metadata
export const lessonMap=Object.fromEntries(courseMap.slice(1).map(entry=>[entry.id,entry]))
const loaders=import.meta.glob('./topic-*/*.json',{import:'default'})
export async function loadLesson(id:string): Promise<Lesson> {
  const meta=courseMap.find(m=>m.id===id)
  const read=meta ? loaders[meta.path] : undefined
  if(!read||!meta) throw Error('Урок не найден.')
  const [raw,{parseLesson},{genres}]=await Promise.all([read(),import('./lesson-schema'),import('./genre-schemas')])
  const lesson=parseLesson(raw,genres)
  if(lesson.id!==meta.id||lesson.title!==meta.title||lesson.tasks.length!==8)
    throw Error('Содержимое урока не совпадает с картой.')
  return lesson
}
