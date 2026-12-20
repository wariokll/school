export type Cue = 'send' | 'success' | 'retry' | 'unlock'
export type SpeechResult = 'started' | 'unavailable' | 'empty'

type Note = readonly [hertz: number, offsetSeconds: number, lengthSeconds: number]
const notes: Record<Cue, readonly Note[]> = {
  send: [[523.25, 0, .11], [659.25, .085, .15]],
  success: [[523.25, 0, .13], [659.25, .1, .14], [783.99, .2, .19]],
  retry: [[392, 0, .14], [440, .13, .18]],
  unlock: [[392, 0, .14], [523.25, .12, .15], [659.25, .24, .16], [1046.50, .36, .24]],
}

/** Never select the browser default or a network voice. `localService` is the browser's own declaration. */
export function selectLocalRussianVoice(voices: readonly SpeechSynthesisVoice[]) {
  const local = voices.filter((voice) => voice.localService === true && /^ru(?:-|$)/i.test(voice.lang.replaceAll('_', '-')))
  return local.find((voice) => /^ru-ru$/i.test(voice.lang.replaceAll('_', '-'))) ?? local[0]
}

type AudioHost = {
  AudioContext?: typeof AudioContext
  webkitAudioContext?: typeof AudioContext
  speechSynthesis?: SpeechSynthesis
  SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance
}

/** Build lazily; no audio context, utterance or playback is started by initialization. */
export function createSchoolAudio(host: AudioHost | undefined = typeof window === 'undefined' ? undefined : window) {
  let enabled = false
  let context: AudioContext | undefined
  let cueBus: GainNode | undefined
  let active: SpeechSynthesisUtterance | undefined
  let generation = 0
  let playback = 0
  const voices = () => selectLocalRussianVoice(host?.speechSynthesis?.getVoices() ?? [])

  function stopCue() {
    playback++
    cueBus?.disconnect()
    cueBus = undefined
  }

  function stopSpeech() {
    if (!active) return
    active = undefined
    host?.speechSynthesis?.cancel()
  }

  return {
    setEffectsEnabled(value: boolean) {
      enabled = value
      generation++
      if (!enabled) stopCue()
    },
    async playCue(cue: Cue) {
      if (!enabled || !host) return false
      const Audio = host.AudioContext ?? host.webkitAudioContext
      if (!Audio) return false
      stopCue()
      const createdFor = generation
      const cueId = playback
      try {
        context ??= new Audio()
        if (context.state === 'suspended') await context.resume()
        if (!enabled || createdFor !== generation || cueId !== playback || context.state !== 'running') return false
        const start = context.currentTime
        const bus = context.createGain()
        cueBus = bus
        bus.gain.value = .12
        bus.connect(context.destination)
        const pattern = notes[cue]
        for (const [frequency, offset, duration] of pattern) {
          const oscillator = context.createOscillator()
          const envelope = context.createGain()
          const from = start + offset
          oscillator.type = 'sine'
          oscillator.frequency.value = frequency
          envelope.gain.setValueAtTime(.0001, from)
          envelope.gain.exponentialRampToValueAtTime(.65, from + .02)
          envelope.gain.exponentialRampToValueAtTime(.0001, from + duration)
          oscillator.connect(envelope).connect(bus)
          if (offset === pattern.at(-1)?.[1]) oscillator.onended = () => {
            if (cueBus === bus) stopCue()
          }
          oscillator.start(from)
          oscillator.stop(from + duration)
        }
        return true
      } catch {
        if (cueId === playback) stopCue()
        return false
      }
    },
    hasLocalVoice() { return Boolean(voices()) },
    onVoicesChanged(listener: () => void) {
      const synth = host?.speechSynthesis
      synth?.addEventListener('voiceschanged', listener)
      return () => synth?.removeEventListener('voiceschanged', listener)
    },
    speak(text: string, onFinish?: (result: 'ended' | 'error') => void): SpeechResult {
      const phrase = text.trim()
      if (!phrase) return 'empty'
      const synth = host?.speechSynthesis
      const Utterance = host?.SpeechSynthesisUtterance
      const voice = voices()
      if (!synth || !Utterance || !voice) return 'unavailable'
      stopSpeech()
      const utterance = new Utterance(phrase)
      utterance.voice = voice
      if(utterance.voice!==voice) return 'unavailable'
      utterance.lang = voice.lang
      utterance.rate = .88
      active = utterance
      const finish = (result: 'ended' | 'error') => {
        if (active !== utterance) return
        active = undefined
        onFinish?.(result)
      }
      utterance.onend = () => finish('ended')
      utterance.onerror = () => finish('error')
      try {
        synth.speak(utterance)
        return 'started'
      } catch {
        active = undefined
        return 'unavailable'
      }
    },
    stop() {
      stopCue()
      stopSpeech()
    },
  }
}
