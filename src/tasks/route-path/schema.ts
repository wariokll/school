import { z } from 'zod'

export const ROUTE_DIRECTIONS = ['up', 'right', 'down', 'left'] as const
const directionSchema = z.enum(ROUTE_DIRECTIONS)
export type RouteDirection = z.infer<typeof directionSchema>
export type Point = readonly [row: number, column: number]

const offsets: Record<RouteDirection, Point> = {
  up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1],
}

export function samePoint(a: Point, b: Point) {
  return a[0] === b[0] && a[1] === b[1]
}

function position(grid: readonly string[], symbol: 'S' | 'G'): Point | undefined {
  for (const [row, line] of grid.entries()) {
    const column = line.indexOf(symbol)
    if (column !== -1) return [row, column]
  }
}

export function step(grid: readonly string[], current: Point, direction: RouteDirection): Point | undefined {
  const delta = offsets[direction]
  const row = current[0] + delta[0]
  const column = current[1] + delta[1]
  const char = grid[row]?.[column]
  return char === '.' || char === 'G' || char === 'S' ? [row, column] : undefined
}

function shortestDistance(grid: readonly string[], start: Point, goal: Point): number | undefined {
  const queue: { point: Point; distance: number }[] = [{ point: start, distance: 0 }]
  const visited = new Set([start.join(',')])
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const { point, distance } = queue[cursor]
    if (samePoint(point, goal)) return distance
    for (const direction of ROUTE_DIRECTIONS) {
      const next = step(grid, point, direction)
      if (!next || visited.has(next.join(','))) continue
      visited.add(next.join(','))
      queue.push({ point: next, distance: distance + 1 })
    }
  }
}

function boardSchema(size: number) {
  return z.strictObject({
    grid: z.array(z.string().length(size).refine((line) => !/[^SG#.]/.test(line), 'Unsupported map symbol')).length(size),
    budget: z.number().int().min(1).max(size ** 2 - 1),
    hint: z.string().trim().min(1).max(120),
  }).superRefine(({ grid, budget }, ctx) => {
    const map = grid.join('')
    const start = position(grid, 'S')
    const goal = position(grid, 'G')
    if (!start || !goal || map.indexOf('S') !== map.lastIndexOf('S') || map.indexOf('G') !== map.lastIndexOf('G')) {
      ctx.addIssue({ code: 'custom', path: ['grid'], message: 'Expected one start and one goal' })
      return
    }
    const distance = shortestDistance(grid, start, goal)
    if (distance === undefined) ctx.addIssue({ code: 'custom', path: ['grid'], message: 'Goal is unreachable' })
    else if (distance > budget) ctx.addIssue({ code: 'custom', path: ['budget'], message: 'Budget is shorter than the shortest route' })
  })
}

export const routePathSchema = z.strictObject({
  levels: z.tuple([boardSchema(3), boardSchema(4), boardSchema(5)]),
})
export type RoutePathConfig = z.infer<typeof routePathSchema>
export type RouteBoardConfig = RoutePathConfig['levels'][number]

const directionsSchema = z.array(directionSchema).max(24)

export function walkRoute(board: RouteBoardConfig, route: unknown): Point[] | null {
  const parsed = directionsSchema.safeParse(route)
  const start = position(board.grid, 'S')
  if (!parsed.success || parsed.data.length > board.budget || !start) return null
  const path = [start]
  for (const direction of parsed.data) {
    const walked = step(board.grid, path[path.length - 1], direction)
    if (!walked) return null
    path.push(walked)
  }
  return path
}
