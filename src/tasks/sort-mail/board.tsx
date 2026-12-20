import { useState } from 'react'
import type { Parcel, SortMailBoardConfig, TrayRule } from './schema'
import './sort-mail.css'

const shapes: Record<Parcel['shape'], { glyph: string; label: string }> = {
  circle: { glyph: '●', label: 'круг' },
  triangle: { glyph: '▲', label: 'треугольник' },
  star: { glyph: '★', label: 'звезда' },
  square: { glyph: '■', label: 'квадрат' },
}

const stripeNames = ['без полосок', 'одна полоска', 'две полоски'] as const
const excludedStripes = ['хотя бы одна полоска', 'не одна полоска', 'не две полоски'] as const

function ruleText(rule: TrayRule): string {
  const shape = rule.shape !== undefined ? shapes[rule.shape].label
    : rule.notShape !== undefined ? `не ${shapes[rule.notShape].label}` : ''
  const stripes = rule.stripes !== undefined ? stripeNames[rule.stripes]
    : rule.notStripes !== undefined ? excludedStripes[rule.notStripes] : ''
  return [shape, stripes].filter(Boolean).join(' и ')
}

type Props = {
  board: SortMailBoardConfig
  submit: (trayId: string) => void
}

export function SortMailBoard({ board, submit }: Props) {
  const [picked, setPicked] = useState(false)
  const { parcel, trays } = board
  return <section className="mail-sort" aria-label="Разложи почту">
    <p className="mail-sort__instruction" aria-live="polite">
      {picked ? 'Шаг 2. Выбери подходящий лоток.' : 'Шаг 1. Выбери посылку.'}
    </p>
    <button className="mail-sort__parcel" type="button" aria-pressed={picked}
      onClick={() => setPicked((previous) => !previous)}>
      <span className="mail-sort__mark" aria-hidden="true">
        {shapes[parcel.shape].glyph}
        <span className="mail-sort__stripes">
          {parcel.stripes >= 1 && <span />}
          {parcel.stripes === 2 && <span />}
        </span>
      </span>
      <span>Посылка: {shapes[parcel.shape].label}, {stripeNames[parcel.stripes]}</span>
      {picked && <span className="mail-sort__check" aria-hidden="true">✓</span>}
    </button>
    <fieldset className="mail-sort__trays" disabled={!picked}>
      <legend>Лотки</legend>
      <div className="mail-sort__grid">
        {trays.map(({ id, rule }, index) => <button className="mail-sort__tray" type="button" key={id}
          onClick={() => { if (picked) submit(id) }}>
          <span>Лоток {index + 1}</span>
          <strong>{ruleText(rule)}</strong>
        </button>)}
      </div>
    </fieldset>
  </section>
}
