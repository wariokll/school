import { expect,test } from 'vitest'
import { blankProgress,readProgress,recordFinish,writeProgress,SAVE_KEY } from './browser'
test('retains the best result, awards sticker once, and counts days not attempts',()=>{
  const now=new Date(2026,1,16,12)
  const first=recordFinish(blankProgress(),'postal-check',3,now)
  const same=recordFinish(first,'postal-check',1,now)
  expect(same.completed['postal-check']).toBe(3)
  expect(same.artifacts).toEqual(['first-delivery'])
  expect(same.streak.days).toBe(1)
  expect(recordFinish(same,'postal-check',1,new Date(2026,1,17,12)).streak.days).toBe(2)
  expect(recordFinish(same,'postal-check',1,new Date(2026,1,18,12)).streak.days).toBe(1)
})
test('reads/writes only the local course key and detects malformed or future data',()=>{
  const map=new Map<string,string>()
  const local={setItem:(k:string,v:string)=>map.set(k,v),getItem:(k:string)=>map.get(k)??null}
  expect(readProgress(local).kind).toBe('empty')
  writeProgress(local,blankProgress())
  expect([...map.keys()]).toEqual([SAVE_KEY])
  expect(readProgress(local).kind).toBe('ready')
  map.set(SAVE_KEY,'not json')
  expect(readProgress(local).kind).toBe('invalid')
  map.set(SAVE_KEY,'{"version":42}')
  expect(readProgress(local).kind).toBe('unsupported')
})
