import { useState } from 'react'
import type { Stamp, StampBoard, StampRule } from './schema'
import './find-stamps.css'

const shapes: Record<Stamp['shape'], string> = {
  circle: 'Круг', triangle: 'Треугольник', star: 'Звезда', square: 'Квадрат',
}
const shapeCriteria: Record<Stamp['shape'], string> = {
  circle: 'круг', triangle: 'треугольник', star: 'звезда', square: 'квадрат',
}
const stripeNames = ['без полосок', 'одна полоска', 'две полоски'] as const

function ruleText(rule: StampRule) {
  const criteria: string[] = []
  if (rule.shape !== undefined) criteria.push(shapeCriteria[rule.shape])
  if (rule.stripes !== undefined) criteria.push(stripeNames[rule.stripes])
  return criteria.join(' и ')
}

function StampIcon({ shape, stripes }: Stamp) {
  return <svg className="stamp-find__icon" viewBox="0 0 64 64" aria-hidden="true">
    {shape === 'circle' && <circle cx="32" cy="32" r="25" />}
    {shape === 'triangle' && <path d="M32 6 59 57H5Z" />}
    {shape === 'star' && <path d="m32 4 9 18 20 3-14 14 3 21-18-10-18 10 3-21L3 25l20-3Z" />}
    {shape === 'square' && <rect x="8" y="8" width="48" height="48" rx="4" />}
    {stripes === 1 && <path className="stamp-find__stripes" d="M24 35h16" />}
    {stripes === 2 && <path className="stamp-find__stripes" d="M24 30h16m-16 10h16" />}
  </svg>
}

type Props = {
  board: StampBoard
  submit: (answer: readonly string[]) => void
}

export function FindStampsBoard({ board, submit }: Props) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())
  function toggle(id: string) {
    setSelected((previous) => {
      const updated = new Set(previous)
      if (!updated.delete(id)) updated.add(id)
      return updated
    })
  }
  return <fieldset className="stamp-find">
    <legend>Выбери все подходящие марки: {ruleText(board.rule)}.</legend>
    <div className="stamp-find__grid">
      {board.stamps.map((stamp, index) => {
        const pressed = selected.has(stamp.id)
        return <button type="button" className="stamp-find__option" key={stamp.id}
          aria-pressed={pressed} aria-label={`Марка ${index + 1}: ${shapes[stamp.shape]}, ${stripeNames[stamp.stripes]}`}
          onClick={() => toggle(stamp.id)}>
          <StampIcon {...stamp} />
          <span>{shapes[stamp.shape]}</span>
          <span>{stripeNames[stamp.stripes]}</span>
          <span className="stamp-find__check" aria-hidden="true">{pressed ? '✓' : ''}</span>
        </button>
      })}
    </div>
    <button className="stamp-find__submit" type="button" disabled={selected.size === 0}
      onClick={() => { if (selected.size > 0) submit([...selected]) }}>Подтвердить</button>
  </fieldset>
}
