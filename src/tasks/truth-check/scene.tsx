import { z } from 'zod'
import type { Difficulty } from '../../engine/contracts'
import data from '../../content/topic-01/postal-check.json'
import { parseLesson } from '../../content/lesson-schema'

const icon = z.enum(['circle','triangle','star','square','lantern','bridge','dock','leaf','mail'])
const itemSchema = z.strictObject({
  kind: icon, label: z.string().max(28), variant: z.enum(['plain','single','double','lit'])
})
const levelSchema = z.strictObject({
  board: z.array(itemSchema).min(1).max(5), statement: z.string().min(1).max(120),
  hint: z.string().min(1).max(120), why: z.string().min(1).max(120),
  rule: z.string().max(120), answer: z.boolean()
})
export const truthSchema = z.strictObject({ levels: z.tuple([levelSchema, levelSchema, levelSchema]) })
export const postalLesson = parseLesson(data, new Map([['truth-check', truthSchema]]))
export function getCard(index: number, difficulty: Difficulty) {
  const task = postalLesson.tasks[index]
  if (!task) throw new RangeError('Card index outside lesson')
  return { task, card: truthSchema.parse(task.config).levels[difficulty - 1] }
}

type Item = z.infer<typeof itemSchema>
const shapeLabel: Record<Item['kind'],string> = {
  circle:'круг',triangle:'треугольник',star:'звезда',square:'квадрат',
  lantern:'маяк',bridge:'мост',dock:'причал',leaf:'лист',mail:'конверт'
}
function picture(kind: Item['kind']) {
  switch (kind) {
    case 'circle': return <circle cx="32" cy="33" r="20" />
    case 'triangle': return <path d="M32 13L55 52H9Z" />
    case 'star': return <path d="m32 9 7 15 17 2-12 12 3 17-15-8-15 8 3-17L8 26l17-2Z"/>
    case 'square': return <rect x="12" y="13" width="40" height="40" rx="5"/>
    case 'lantern': return <><path d="M22 56 26 28h12l4 28ZM22 27h20v-9H22Z"/><path d="m19 18 13-9 13 9Z" /><path d="M17 56h30M32 41v6" /></>
    case 'bridge': return <><path d="M7 50V26h50v24H45q-13-24-26 0Z" /><path d="M7 35h50"/></>
    case 'dock': return <><path d="M8 28h48L46 44H18Z"/><path d="M33 8v20m0-16 13 10H33M11 53l7 3 7-3 7 3 7-3 7 3 7-3"/></>
    case 'leaf': return <><path d="M16 45C9 26 22 17 50 13c-1 33-16 44-34 32Z"/><path d="m12 53 24-24"/></>
    case 'mail': return <><rect x="8" y="16" width="48" height="34" rx="5"/><path d="m9 20 23 18 23-18"/></>
  }
}
function spoken(item: Item) {
  const suffix = { plain:'', single:', одна полоска', double:', две полоски', lit:', с лучами' }
  return shapeLabel[item.kind] + suffix[item.variant] + (item.label ? ', ' + item.label.toLowerCase() : '')
}
export function Board({ items, arrows }: { items: Item[]; arrows: boolean }) {
  return <ol className={'post-board' + (arrows ? ' post-board--route' : '')} aria-label="Что на карточке, слева направо">
    {items.map((item, index)=><li className={'post-token post-token--'+item.kind} key={index}>
      <span className="sr-only">{spoken(item)}</span>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        {picture(item.kind)}
        {item.variant==='single' && <path className="post-stripe" d="M25 35h14"/>}
        {item.variant==='double' && <path className="post-stripe" d="M26 30h12m-13 9h14"/>}
        {item.variant==='lit' && <path className="post-ray" d="M6 14l10 4M5 26h11m32-8 10-4m-10 12h11"/>}
      </svg>
      {item.label && <span aria-hidden="true">{item.label}</span>}
    </li>)}
  </ol>
}
