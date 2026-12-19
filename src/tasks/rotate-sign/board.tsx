import { useState } from 'react'
import { ROTATIONS, rotateMatrix, type RotateSignBoardConfig, type Rotation } from './schema'
import './rotate-sign.css'

function describeMatrix(matrix: readonly string[]): string {
  return matrix.map((row, index) => {
    const marked = [...row].flatMap((cell, column) => cell === '#' ? [column + 1] : [])
    return `Строка ${index + 1}: ${marked.length ? 'отмечены клетки ' + marked.join(', ') : 'нет отметок'}.`
  }).join(' ')
}

function SignMatrix({ matrix, label }: { matrix: readonly string[]; label: string }) {
  const size = matrix.length
  return <figure className="rotate-sign__figure">
    <figcaption>{label}</figcaption>
    <svg viewBox={`0 0 ${size * 32} ${size * 32}`} role="img"
      aria-label={`${label}. ${size} на ${size}. ${describeMatrix(matrix)}`}
      className="rotate-sign__matrix">
      {matrix.flatMap((row, y) => [...row].map((cell, x) => (
        <g key={`${x}-${y}`}>
          <rect x={x * 32 + 1} y={y * 32 + 1} width={30} height={30} rx={3} />
          {cell === '#' && <path className="rotate-sign__mark"
            d={`M${x * 32 + 16} ${y * 32 + 5}l11 11-11 11-11-11Z`} />}
        </g>
      )))}
    </svg>
  </figure>
}

type Props = {
  board: RotateSignBoardConfig
  submit: (answer: Rotation) => void
}

export function RotateSignBoard({ board, submit }: Props) {
  const [angle, setAngle] = useState<Rotation>(0)
  function turn(direction: 'left' | 'right') {
    const offset = direction === 'left' ? -1 : 1
    setAngle((previous) => ROTATIONS[(ROTATIONS.indexOf(previous) + offset + ROTATIONS.length) % ROTATIONS.length])
  }
  return <section className="rotate-sign" aria-label="Поверни табличку">
    <p className="rotate-sign__instruction">Поверни свою табличку, чтобы отметки совпали с образцом.</p>
    <div className="rotate-sign__figures">
      <SignMatrix matrix={rotateMatrix(board.source, angle)} label="Твоя табличка" />
      <SignMatrix matrix={board.target} label="Образец" />
    </div>
    <p role="status">Угол твоей таблички: {angle}° по часовой стрелке.</p>
    <div className="rotate-sign__controls">
      <button type="button" onClick={() => turn('left')}><span aria-hidden="true">↶ </span>Налево</button>
      <button type="button" onClick={() => turn('right')}><span aria-hidden="true">↷ </span>Направо</button>
      <button type="button" onClick={() => submit(angle)}>Подтвердить</button>
    </div>
  </section>
}
