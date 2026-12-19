import { SAVE_KEY, writeProgress } from './browser'
import { inspectProgress, progressSchema, type Progress } from './progress-schema'

export const PROGRESS_DB = 'wind-islands.school.progress'
const STORE = 'snapshots'
const KEY = 'current'
type Result = ReturnType<typeof inspectProgress>
type Status = 'saved' | 'protected' | 'unavailable' | 'superseded'
type Options = { storage?: Pick<Storage, 'getItem' | 'setItem'> | null; indexedDB?: IDBFactory | null }
const empty = { kind: 'empty' } as const
const writable = (result: Result) => result.kind === 'empty' || result.kind === 'ready'

function defaultStorage() {
  try { return globalThis.localStorage } catch { return undefined }
}

/** An origin-scoped mirror. localStorage is the synchronous, reload-safe front copy. */
export function createIndexedProgress(options: Options = {}) {
  const storage = options.storage === undefined ? defaultStorage() : options.storage
  const factory = options.indexedDB === undefined ? globalThis.indexedDB : options.indexedDB
  let opened: Promise<IDBDatabase | undefined> | undefined
  let tail = Promise.resolve()
  let closed = false

  function queue<T>(task: () => Promise<T>) {
    const queued = tail.then(task)
    tail = queued.then(() => undefined, () => undefined)
    return queued
  }

  function open() {
    if (!factory) return Promise.resolve(undefined)
    return opened ??= new Promise<IDBDatabase | undefined>((resolve) => {
      let abandoned = false
      try {
        const request = factory.open(PROGRESS_DB, 1)
        request.onupgradeneeded = () => {
          if (abandoned) request.transaction?.abort()
          else if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE)
        }
        request.onblocked = () => { abandoned = true; resolve(undefined) }
        request.onerror = () => resolve(undefined)
        request.onsuccess = () => {
          const database = request.result
          if (abandoned) { database.close(); return }
          database.onversionchange = () => { database.close(); opened = undefined }
          resolve(database)
        }
      } catch { resolve(undefined) }
    })
  }

  function readImmediate(): Result {
    if (!storage) return empty
    try {
      const raw = storage.getItem(SAVE_KEY)
      if (raw === null) return empty
      const parsed: unknown = JSON.parse(raw)
      return parsed === null ? { kind: 'invalid' } : inspectProgress(parsed)
    } catch { return { kind: 'invalid' } }
  }

  async function transact<T>(mode: IDBTransactionMode, unavailable: T, visit: (value: Result, store: IDBObjectStore) => T) {
    const database = await open()
    if (!database) return unavailable
    return new Promise<T>((resolve) => {
      try {
        const tx = database.transaction(STORE, mode)
        const store = tx.objectStore(STORE)
        let output = unavailable
        tx.oncomplete = () => resolve(output)
        tx.onabort = () => resolve(unavailable)
        const accept = (result: Result) => {
          try { output = visit(result, store) } catch { tx.abort() }
        }
        const get = store.getKey(KEY)
        get.onsuccess = () => {
          if (get.result === undefined) { accept(empty); return }
          const value = store.get(KEY)
          value.onsuccess = () => {
            // A present null/undefined is corrupt, not a missing entry.
            accept(value.result == null ? { kind: 'invalid' } : inspectProgress(value.result))
          }
        }
      } catch { resolve(unavailable) }
    })
  }

  return {
    readImmediate,
    read(): Promise<Result> {
      if (closed) return Promise.resolve(readImmediate())
      return queue(async () => {
        const front = readImmediate()
        if (front.kind === 'ready') return front
        const mirror = await transact<Result>('readonly', empty, (value) => value)
        const latest = readImmediate()
        if (latest.kind === 'ready') return latest
        if (mirror.kind === 'ready') return mirror
        return latest.kind !== 'empty' ? latest : mirror
      })
    },
    write(progress: Progress): Promise<{ fallback: Status; mirror: Status }> {
      if (closed) return Promise.resolve({ fallback: 'unavailable', mirror: 'unavailable' })
      const snapshot = progressSchema.parse(progress)
      let fallback: Status = 'unavailable'
      if (storage) {
        if (!writable(readImmediate())) fallback = 'protected'
        else try { writeProgress(storage, snapshot); fallback = 'saved' } catch { /* IndexedDB may still work. */ }
      }
      return queue(async () => {
        const mirror = await transact<Status>('readwrite', 'unavailable', (existing, store) => {
          if (!writable(existing)) return 'protected'
          if (fallback === 'saved') {
            const latest = readImmediate()
            if (latest.kind !== 'ready' || JSON.stringify(latest.progress) !== JSON.stringify(snapshot)) return 'superseded'
          }
          store.put(snapshot, KEY)
          return 'saved'
        })
        return { fallback, mirror }
      })
    },
    async close() {
      closed = true
      await tail
      const database = await opened
      database?.close()
      opened = undefined
    },
  }
}
