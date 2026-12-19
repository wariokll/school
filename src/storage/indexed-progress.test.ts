import { describe, expect, it } from 'vitest'
import { blankProgress, SAVE_KEY } from './browser'
import { createIndexedProgress } from './indexed-progress'

function memory(raw?: string) {
  const values = new Map(raw === undefined ? [] : [[SAVE_KEY, raw]])
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) } }
}

const senior = { ...blankProgress(), settings: { mode: 'senior', sound: true, narration: false } as const }

describe('IndexedDB/local fallback progress', () => {
  it('updates fallback synchronously before transaction yields, suitable for reload', async () => {
    const storage = memory()
    const mirror = createIndexedProgress({ storage, indexedDB: null })
    const pending = mirror.write(senior)
    const afterReload = createIndexedProgress({ storage, indexedDB: null })
    expect(afterReload.readImmediate()).toEqual({kind:'ready',progress:senior})
    expect(await pending).toEqual({fallback:'saved',mirror:'unavailable'})
    await mirror.close()
    expect(await mirror.write(blankProgress())).toEqual({fallback:'unavailable',mirror:'unavailable'})
    expect(await afterReload.read()).toEqual({kind:'ready',progress:senior})
  })

  it.each(['null', '[invalid', '{"version":12}', '{"version":1,"settings":null}'])('protects stored %s', async (raw) => {
    const storage = memory(raw)
    const mirror = createIndexedProgress({ storage, indexedDB: null })
    expect(await mirror.write(senior)).toEqual({fallback:'protected',mirror:'unavailable'})
    expect(storage.getItem(SAVE_KEY)).toBe(raw)
    expect((await mirror.read()).kind).toBe(raw.includes('12') ? 'unsupported' : 'invalid')
  })

  it('never stores invalid payloads', () => {
    const storage = memory()
    const mirror = createIndexedProgress({ storage, indexedDB: null })
    expect(() => mirror.write({...senior, version: 12} as unknown as typeof senior)).toThrow()
    expect(storage.getItem(SAVE_KEY)).toBeNull()
  })
})
