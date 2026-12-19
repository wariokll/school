import { inspectProgress, progressSchema, type Progress } from './progress-schema'
export const SAVE_KEY = 'wind-islands.school.v1'

export function blankProgress(): Progress {
  return {version:1, settings:{mode:'junior',sound:false,narration:false}, completed:{},
    artifacts:[], streak:{lastLocalDay:null,days:0}}
}

export function readProgress(storage: Pick<Storage,'getItem'>) {
  try {
    const raw = storage.getItem(SAVE_KEY)
    return inspectProgress(raw === null ? null : JSON.parse(raw))
  } catch {
    return {kind:'invalid'} as const
  }
}

function dayKey(now: Date) {
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
}

export function recordFinish(progress: Progress,id: string,stars:1|2|3,now=new Date()): Progress {
  const reward = 'first-delivery'
  const today = dayKey(now)
  const yesterday = dayKey(new Date(now.getFullYear(),now.getMonth(),now.getDate()-1,12))
  const previous = progress.streak
  const days = previous.lastLocalDay===today ? previous.days : previous.lastLocalDay===yesterday ? previous.days+1 : 1
  return progressSchema.parse({...progress,
    completed:{...progress.completed,[id]:Math.max(progress.completed[id]??0,stars)},
    artifacts:progress.artifacts.includes(reward) ? progress.artifacts : [...progress.artifacts,reward],
    streak:{lastLocalDay:today,days}})
}

export function writeProgress(storage: Pick<Storage,'setItem'>, progress: Progress) {
  storage.setItem(SAVE_KEY,JSON.stringify(progressSchema.parse(progress)))
}
