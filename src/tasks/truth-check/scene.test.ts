import { expect,test } from 'vitest'
import { getCard,postalLesson,truthSchema } from './scene'
import type { Difficulty } from '../../engine/contracts'
test('eight unique original postal cards, with independently solved keys for each level',()=>{
  const keys=['10010110','10001011','10111001']
  expect(postalLesson.tasks).toHaveLength(8)
  for(const d of [1,2,3] as const satisfies readonly Difficulty[]) {
    const actual=postalLesson.tasks.map((_,i)=>getCard(i,d).card)
    expect(actual.map(c=>Number(c.answer)).join('')).toBe(keys[d-1])
    expect(actual.every(c=>c.board.length>0&&c.hint!==c.why)).toBe(true)
  }
})
test('unregistered icons and missing age variants are rejected',()=>{
  const v=structuredClone(postalLesson.tasks[0].config) as {levels: unknown[]}
  expect(truthSchema.safeParse({levels:[v.levels[0]]}).success).toBe(false)
  const c=getCard(0,1).card
  expect(truthSchema.safeParse({levels:[{...c,board:[{kind:'iframe',label:'',variant:'plain'}]},c,c]}).success).toBe(false)
})
