import { useEffect, useRef, useState } from 'react'
import type { FindChangeBoardConfig, WindowState } from './schema'
import './find-change.css'

const descriptions: Record<WindowState, string> = {
  dark: 'темно', candle: 'свеча', lantern: 'фонарь', star: 'звезда',
}

function WindowIcon({ state }: { state: WindowState }) {
  return <svg className={`window-change__icon window-change__icon--${state}`} viewBox="0 0 64 64" aria-hidden="true">
    <rect className="window-change__frame" x="6" y="6" width="52" height="52" rx="8" />
    {state === 'dark' && <path className="window-change__cross" d="M22 22l20 20m0-20L22 42" />}
    {state === 'candle' && <path d="M25 35h14v14H25zM31 15q13 13 1 17-11-3-1-17z" />}
    {state === 'lantern' && <path d="M24 24h16l4 24H20zm3 0v-5q0-5 5-5t5 5v5m-8 9v9m6-9v9" />}
    {state === 'star' && <path d="m32 14 5.2 11 12 1.7-8.6 8.6 2 12.1L32 42l-10.6 5.4 2-12.1-8.6-8.6 12-1.7Z" />}
  </svg>
}

type Props = {
  board: FindChangeBoardConfig
  submit: (answer: readonly string[]) => void
}

export function FindChangeBoard({ board, submit }: Props) {
  const [before, setBefore] = useState(true)
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())
  const explanation = useRef<HTMLParagraphElement>(null)
  const firstOption = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(false)
  const changeCount = board.windows.filter((window) => window.before !== window.after).length

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    const target = before ? explanation : firstOption
    target.current?.focus()
  }, [before])

  function show(original: boolean) {
    moveFocus.current = true
    setBefore(original)
  }

  function toggle(id: string) {
    setSelected((previous) => {
      const updated = new Set(previous)
      if (!updated.delete(id)) updated.add(id)
      return updated
    })
  }

  return <section className="window-change" aria-label="Найди перемену">
    <p className="window-change__instruction" aria-live="polite" tabIndex={-1} ref={explanation}>
      {before ? 'Первый показ. Запомни, что в каждом окне.'
        : changeCount === 1 ? 'Второй показ. Выбери одно окно, которое изменилось.'
          : 'Второй показ. Выбери два окна, которые изменились.'}
    </p>
    <ol className="window-change__grid" role="list" aria-label={before ? 'Окна в первом показе' : 'Окна во втором показе'}>
      {board.windows.map((window, index) => {
        const state = before ? window.before : window.after
        const title = `Окно ${index + 1}: ${descriptions[state]}`
        return <li key={window.id}>
          {before ? <div className="window-change__sample">
            <WindowIcon state={state} />
            <span>{title}</span>
          </div> : <button className="window-change__option" type="button" ref={index === 0 ? firstOption : undefined}
            aria-pressed={selected.has(window.id)} onClick={() => toggle(window.id)}>
            <WindowIcon state={state} />
            <span>{title}</span>
            <span className="window-change__check" aria-hidden="true">{selected.has(window.id) ? '✓' : ''}</span>
          </button>}
        </li>
      })}
    </ol>
    {before ? <button className="window-change__action" type="button"
      onClick={() => show(false)}>Показать второй набор</button> : <div className="window-change__controls">
      <button className="window-change__action" type="button" onClick={() => show(true)}>Показать первый набор ещё раз</button>
      <button className="window-change__action" type="button" disabled={selected.size === 0}
        onClick={() => { if (selected.size > 0) submit([...selected]) }}>Подтвердить</button>
    </div>}
  </section>
}
