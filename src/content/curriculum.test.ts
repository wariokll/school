import { test,expect } from 'vitest'
import { curriculum } from './curriculum'
import { findStampsSchema,matchingStampIds } from '../tasks/find-stamps'
import { matchingTrayId,sortMailSchema } from '../tasks/sort-mail'
import type { Difficulty } from '../engine/contracts'
test('find-stamps lesson has one immutable slot per card and three validated levels',()=>{
  const keys=['ac bd ac bd b abd bc ad','bce bde acf ace af abd bdf adf','bg cg af df fh ace dg cg']
  expect(curriculum.map(x=>x.tasks.length)).toEqual([8,8,8])
  const config=curriculum[1].tasks.map(t=>findStampsSchema.parse(t.config))
  for(const d of [1,2,3] as const satisfies readonly Difficulty[])
    expect(config.map(c=>[...matchingStampIds(c,d)].sort().join('')).join(' ')).toBe(keys[d-1])
})

test('sort-address keyed independently for all three levels',()=>{
  const keys=['abcabcab','cabcabac','bacbacba']
  const config=curriculum[2].tasks.map(t=>sortMailSchema.parse(t.config))
  for(const d of [1,2,3] as const satisfies readonly Difficulty[])
    expect(config.map(c=>matchingTrayId(c,d)).join('')).toBe(keys[d-1])
})
