import { test,expect } from 'vitest'
import { curriculum,getLesson } from './curriculum'
import { findStampsSchema,matchingStampIds } from '../tasks/find-stamps'
import { matchingTrayId,sortMailSchema } from '../tasks/sort-mail'
import { lightSequenceSchema } from '../tasks/light-sequence'
import { changedWindowIds,findChangeSchema } from '../tasks/find-change'
import { routePathSchema,routePathTask } from '../tasks/route-path'
import { rotateSignSchema,rotateSignTask,type Rotation } from '../tasks/rotate-sign'
import type { Difficulty } from '../engine/contracts'
test('find-stamps lesson has one immutable slot per card and three validated levels',()=>{
  const keys=['ac bd ac bd b abd bc ad','bce bde acf ace af abd bdf adf','bg cg af df fh ace dg cg']
  expect(curriculum.map(x=>x.tasks.length)).toEqual(Array(16).fill(8))
  const config=getLesson('stamp-shape').tasks.map(t=>findStampsSchema.parse(t.config))
  for(const d of [1,2,3] as const satisfies readonly Difficulty[])
    expect(config.map(c=>[...matchingStampIds(c,d)].sort().join('')).join(' ')).toBe(keys[d-1])
})

test('sort-address keyed independently for all three levels',()=>{
  const keys=['abcabcab','cabcabac','bacbacba']
  const config=getLesson('sort-address').tasks.map(t=>sortMailSchema.parse(t.config))
  for(const d of [1,2,3] as const satisfies readonly Difficulty[])
    expect(config.map(c=>matchingTrayId(c,d)).join('')).toBe(keys[d-1])
})

test('beacon levels preserve exact order and repeated signals',()=>{
  const keys=['cs sc tq qt ct qs tc sq','cts sct ttc sts csc tcc sst ctt','ctsqc sqcts ttcsq scsqs csqqt qtccs tstcq qqsct']
  const alphabet={'amber-circle':'c','blue-square':'q','green-triangle':'t','violet-star':'s'} as const
  const config=getLesson('two-beacons').tasks.map(t=>lightSequenceSchema.parse(t.config))
  for(const d of [1,2,3] as const satisfies readonly Difficulty[])
    expect(config.map(c=>c.levels[d-1].sequence.map(x=>alphabet[x]).join('')).join(' ')).toBe(keys[d-1])
})

test('all 24 window scenes keep their independently read change keys',()=>{
  const keys=['a b c b a c b a','e c a d b e b d','ae bd ae bd ce cf ae bf']
  const config=getLesson('who-went-dark').tasks.map(t=>findChangeSchema.parse(t.config))
  for(const d of [1,2,3] as const satisfies readonly Difficulty[])
    expect(config.map(c=>[...changedWindowIds(c,d)].sort().map(x=>x.slice(-1)).join('')).join(' ')).toBe(keys[d-1])
})

test('route-cell has 24 valid boards and accepts two independently checked ways around a fence',()=>{
  const config=getLesson('route-cell').tasks.map(t=>routePathSchema.parse(t.config))
  const context={difficulty:1,mode:'junior',attempt:1,signal:new AbortController().signal} as const
  expect(routePathTask.validate(config[4],['up','right','right','down'],context).kind).toBe('correct')
  expect(routePathTask.validate(config[4],['down','right','right','up'],context).kind).toBe('correct')
  expect(routePathTask.validate(config[4],['right','right'],context).kind).toBe('retry')
})

test('all 24 rotation scenes accept exact keys including both equivalent orientations',()=>{
  const keys=['90 90 90,270 180 270 270 90 90,270','90 180 90,270 270 90,270 90 270 90,270','90 270 90,270 180 90,270 180 270 90,270']
  const config=getLesson('turn-sign').tasks.map(t=>rotateSignSchema.parse(t.config))
  const options=[0,90,180,270] as const satisfies readonly Rotation[]
  for(const d of [1,2,3] as const)
    expect(config.map(c=>options.filter(angle=>rotateSignTask.validate(c,angle,{difficulty:d,mode:'junior',attempt:1,signal:new AbortController().signal}).kind==='correct').join(',')).join(' ')).toBe(keys[d-1])
})
