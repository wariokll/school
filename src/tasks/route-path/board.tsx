import { useState, type KeyboardEvent } from 'react'
import { ROUTE_DIRECTIONS, samePoint, walkRoute, type RouteBoardConfig, type RouteDirection } from './schema'
import './route-path.css'

const keys: Record<string, RouteDirection> = {
  ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left',
}
const labels: Record<RouteDirection, string> = {
  up: 'Вверх', right: 'Вправо', down: 'Вниз', left: 'Влево',
}
const arrows: Record<RouteDirection, string> = {
  up: '↑', right: '→', down: '↓', left: '←',
}

const cellNames: Record<string, string> = { S: 'Старт', G: 'Цель', '#': 'Преграда', '.': 'Дорожка' }
const cellPictures: Record<string, string> = { S: '⚑', G: '★', '#': '▧', '.': '·' }

type Props = {
  board: RouteBoardConfig
  submit: (answer: readonly RouteDirection[]) => void
}

export function RoutePathBoard({ board, submit }: Props) {
  const [route, setRoute] = useState<RouteDirection[]>([])
  const [notice, setNotice] = useState('')
  const path = walkRoute(board, route) ?? []
  const current = path.at(-1)
  const atGoal = current && board.grid[current[0]][current[1]] === 'G'

  function move(direction: RouteDirection) {
    if (route.length === board.budget) {
      setNotice('Шаги закончились. Можно отменить последний ход.')
      return
    }
    const revised = [...route, direction]
    if (!walkRoute(board, revised)) {
      setNotice(`${labels[direction]} пройти нельзя: край поля или преграда.`)
      return
    }
    setNotice('')
    setRoute(revised)
  }

  function handleArrow(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || !Object.hasOwn(keys, event.key)) return
    event.preventDefault()
    move(keys[event.key])
  }

  return <section className="route-path" aria-label="Проложи маршрут">
    <p className="route-path__instruction">Дойди от старта до цели. Не наступай на преграды.</p>
    <table className="route-path__grid" aria-label="Карта маршрута: сверху вниз, слева направо">
      <tbody>{board.grid.map((line, row) => <tr key={row}>
        {[...line].map((cell, column) => {
          const here = current ? samePoint(current, [row, column]) : false
          const visited = path.some((point) => samePoint(point, [row, column]))
          const label = `Строка ${row + 1}, столбец ${column + 1}: ${cellNames[cell]}${here ? ', ты здесь' : visited ? ', пройдено' : ''}`
          return <td key={column} data-kind={cell === '#' ? 'wall' : cell === 'S' ? 'start' : cell === 'G' ? 'goal' : 'open'}
            data-visited={visited} data-current={here}>
            <span className="route-path__sr">{label}</span>
            <span aria-hidden="true">{here ? '◆' : visited && cell === '.' ? '●' : cellPictures[cell]}</span>
            <small aria-hidden="true">{cell === 'S' || cell === 'G' ? cellNames[cell] : ''}</small>
          </td>
        })}
      </tr>)}</tbody>
    </table>
    <p role="status">
      {current ? `Строка ${current[0] + 1}, столбец ${current[1] + 1}. ` : ''}
      Шагов: {route.length} из {board.budget}. {atGoal ? 'Ты у цели. Подтверди маршрут. ' : ''}{notice}
    </p>
    <div className="route-path__directions" role="group" aria-label="Шаги: кнопки или клавиши со стрелками"
      onKeyDown={handleArrow}>
      {ROUTE_DIRECTIONS.map((direction) => <button key={direction} type="button" onClick={() => move(direction)}>
        <span aria-hidden="true">{arrows[direction]}</span> {labels[direction]}
      </button>)}
    </div>
    <div className="route-path__controls">
      <button type="button" disabled={route.length === 0} onClick={() => { setNotice(''); setRoute(route.slice(0, -1)) }}>Отменить шаг</button>
      <button type="button" disabled={route.length === 0} onClick={() => { setNotice(''); setRoute([]) }}>Сначала</button>
      <button type="button" disabled={route.length === 0}
        onClick={() => { if (route.length > 0) submit(route) }}>Подтвердить</button>
    </div>
  </section>
}
