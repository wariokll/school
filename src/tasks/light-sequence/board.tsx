import { useEffect, useRef, useState } from 'react'
import { LIGHT_IDS, type LightId } from './schema'
import './light-sequence.css'

const lights: Record<LightId, string> = {
  'amber-circle': 'Янтарный круг',
  'blue-square': 'Синий квадрат',
  'green-triangle': 'Зелёный треугольник',
  'violet-star': 'Фиолетовая звезда',
}

function Light({ id }: { id: LightId }) {
  return <svg className={`light-chain__icon light-chain__icon--${id}`} viewBox="0 0 64 64" aria-hidden="true">
    {id === 'amber-circle' && <circle cx="32" cy="32" r="24" />}
    {id === 'blue-square' && <rect x="10" y="10" width="44" height="44" rx="3" />}
    {id === 'green-triangle' && <path d="M32 6 59 55H5Z" />}
    {id === 'violet-star' && <path d="m32 4 9 18 20 3-14 14 3 21-18-10-18 10 3-21L3 25l20-3Z" />}
  </svg>
}

function Chain({ sequence, title }: { sequence: readonly LightId[]; title: string }) {
  return <ol className="light-chain__sequence" role="list" aria-label={title}>
    {sequence.map((id, index) => <li className="light-chain__token" key={index}>
      <span className="light-chain__number" aria-hidden="true">{index + 1}</span>
      <Light id={id} />
      <span>{lights[id]}</span>
    </li>)}
  </ol>
}

type Props = {
  sequence: readonly LightId[]
  submit: (answer: readonly LightId[]) => void
}

export function LightSequenceBoard({ sequence, submit }: Props) {
  const [studying, setStudying] = useState(true)
  const [entered, setEntered] = useState<LightId[]>([])
  const previewButton = useRef<HTMLButtonElement>(null)
  const firstLight = useRef<HTMLButtonElement>(null)
  const confirmButton = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(false)
  const targetLength = sequence.length
  const full = entered.length === targetLength
  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    const target = studying ? previewButton : full ? confirmButton : firstLight
    target.current?.focus()
  }, [studying, full])

  function showAgain() {
    moveFocus.current = true
    setEntered([])
    setStudying(true)
  }

  return <section className="light-chain" aria-label="Цепочка огней">
    {studying ? <>
      <p className="light-chain__instruction">Запомни огни по номерам.</p>
      <Chain sequence={sequence} title="Огни для запоминания" />
      <button className="light-chain__action" type="button" ref={previewButton}
        onClick={() => { moveFocus.current = true; setStudying(false) }}>Начать повтор</button>
    </> : <>
      <p className="light-chain__instruction">Нажимай на огни в том же порядке.</p>
      <div className="light-chain__choices" role="group" aria-label="Огни для выбора">
        {LIGHT_IDS.map((id, index) => <button className="light-chain__choice" type="button" key={id}
          ref={index === 0 ? firstLight : undefined} disabled={full}
          onClick={() => {
            if (entered.length + 1 === targetLength) moveFocus.current = true
            setEntered((previous) => previous.length < targetLength ? [...previous, id] : previous)
          }}>
          <Light id={id} />
          <span>{lights[id]}</span>
        </button>)}
      </div>
      <p role="status">Выбрано: {entered.length} из {targetLength}</p>
      {entered.length > 0 && <Chain sequence={entered} title="Твоя последовательность" />}
      <div className="light-chain__controls">
        <button className="light-chain__action" type="button" disabled={!full} ref={confirmButton}
          onClick={() => { if (full) submit(entered) }}>Подтвердить</button>
        <button className="light-chain__action" type="button" disabled={entered.length === 0}
          onClick={() => {
            if (full) moveFocus.current = true
            setEntered((previous) => previous.slice(0, -1))
          }}>Убрать последний</button>
        <button className="light-chain__action" type="button" onClick={showAgain}>Показать ещё раз</button>
      </div>
    </>}
  </section>
}
