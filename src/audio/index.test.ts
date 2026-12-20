import { describe, expect, it, vi } from 'vitest'
import { createSchoolAudio, selectLocalRussianVoice } from './index'

function voice(lang: string, localService: boolean): SpeechSynthesisVoice {
  return { lang, localService, default: false, name: lang, voiceURI: lang }
}

function speechHost(list: SpeechSynthesisVoice[]) {
  const synth = Object.assign(new EventTarget(), {
    getVoices: vi.fn(() => list),
    speak: vi.fn<(utterance: SpeechSynthesisUtterance) => void>(),
    cancel: vi.fn(),
  })
  const ctor = vi.fn(class {
    constructor(public text: string) {}
  })
  return { host: { speechSynthesis: synth, SpeechSynthesisUtterance: ctor } as unknown as Window, synth, ctor }
}

describe('optional original audio', () => {
  it('prefers local ru-RU to other local Russian dialects; never chooses remote Russian or local non-Russian', () => {
    const preferred = voice('ru-RU', true)
    const dialect = voice('ru-UA', true)
    const ineligible = [voice('ru-RU', false), voice('en-US', true), voice('ruish', true)]
    expect(selectLocalRussianVoice([...ineligible, dialect, preferred])).toBe(preferred)
    expect(selectLocalRussianVoice([...ineligible, dialect])).toBe(dialect)
    expect(selectLocalRussianVoice(ineligible)).toBeUndefined()
  })

  it('keeps narration silent on initialization and when only non-Russian/remote voices exist', async () => {
    const { host, synth, ctor } = speechHost([voice('en-US', true), voice('ru-RU', false)])
    const audio = createSchoolAudio(host)
    expect(synth.getVoices).not.toHaveBeenCalled()
    expect(audio.hasLocalVoice()).toBe(false)
    expect(audio.speak('Проверь письмо.')).toBe('unavailable')
    expect(await audio.playCue('success')).toBe(false)
    audio.stop()
    expect(ctor).not.toHaveBeenCalled()
    expect(synth.speak).not.toHaveBeenCalled()
    expect(synth.cancel).not.toHaveBeenCalled()
  })

  it('uses the exact local voice, supersedes its own readout and reports a runtime voice error', () => {
    const local = voice('ru-RU', true)
    const { host, synth } = speechHost([local])
    const audio = createSchoolAudio(host)
    const finished = vi.fn()
    expect(audio.speak('   ')).toBe('empty')
    expect(audio.speak(' Проверь письмо. ', finished)).toBe('started')
    const first = synth.speak.mock.calls[0][0]
    expect(first).toMatchObject({ text: 'Проверь письмо.', voice: local, lang: 'ru-RU' })
    expect(audio.speak('Отправь письмо.', finished)).toBe('started')
    const second = synth.speak.mock.calls[1][0]
    expect(synth.cancel).toHaveBeenCalledTimes(1)
    first.onerror?.(new Event('error') as SpeechSynthesisErrorEvent)
    expect(finished).not.toHaveBeenCalled()
    second.onerror?.(new Event('error') as SpeechSynthesisErrorEvent)
    expect(finished).toHaveBeenCalledExactlyOnceWith('error')
    audio.stop()
    expect(synth.cancel).toHaveBeenCalledTimes(1)
  })

  it('re-reads voices when asynchronously loaded and unsubscribes', () => {
    const available: SpeechSynthesisVoice[] = []
    const { host, synth } = speechHost(available)
    const audio = createSchoolAudio(host)
    const listener = vi.fn()
    const unsubscribe = audio.onVoicesChanged(listener)
    expect(audio.hasLocalVoice()).toBe(false)
    available.push(voice('ru_RU', true))
    synth.dispatchEvent(new Event('voiceschanged'))
    expect(listener).toHaveBeenCalledOnce()
    expect(audio.hasLocalVoice()).toBe(true)
    unsubscribe()
    synth.dispatchEvent(new Event('voiceschanged'))
    expect(listener).toHaveBeenCalledOnce()
  })

  it('creates cues lazily after opt-in and disconnects their bus on mute', async () => {
    const disconnect = vi.fn()
    const gain = () => ({ connect: vi.fn(), disconnect, gain: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() } })
    const start = vi.fn()
    const constructed = vi.fn()
    class MockAudio {
      constructor() { constructed() }
      state = 'running'
      currentTime = 3
      destination = {}
      createGain = gain
      createOscillator() {
        return { frequency: { value: 0 }, connect: vi.fn((node: ReturnType<typeof gain>) => node), start, stop: vi.fn() }
      }
    }
    const audio = createSchoolAudio({ AudioContext: MockAudio } as unknown as Window)
    expect(await audio.playCue('send')).toBe(false)
    expect(constructed).not.toHaveBeenCalled()
    audio.setEffectsEnabled(true)
    expect(constructed).not.toHaveBeenCalled()
    expect(await audio.playCue('send')).toBe(true)
    expect(constructed).toHaveBeenCalledOnce()
    expect(start).toHaveBeenCalledTimes(2)
    audio.setEffectsEnabled(false)
    expect(disconnect).toHaveBeenCalledOnce()
    expect(await audio.playCue('send')).toBe(false)
  })
})
