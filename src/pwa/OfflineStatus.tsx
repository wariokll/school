import { useEffect, useState } from 'react'
import './offline-status.css'

type Availability = 'preparing' | 'ready' | 'unavailable'

export function OfflineStatus() {
  const [online, setOnline] = useState(navigator.onLine)
  const [availability, setAvailability] = useState<Availability>('preparing')

  useEffect(() => {
    const connectivityChanged = () => setOnline(navigator.onLine)
    window.addEventListener('online', connectivityChanged)
    window.addEventListener('offline', connectivityChanged)
    connectivityChanged()
    const networkCleanup = () => {
      window.removeEventListener('online', connectivityChanged)
      window.removeEventListener('offline', connectivityChanged)
    }

    if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator)) {
      setAvailability('unavailable')
      return networkCleanup
    }

    const appBase = new URL(import.meta.env.BASE_URL, document.baseURI)
    const workerUrl = new URL('island-post-sw.js', appBase).href
    const workers = navigator.serviceWorker
    let cancelled = false
    const isControlled = () => workers.controller?.scriptURL === workerUrl
    const refresh = () => {
      if (isControlled()) setAvailability('ready')
    }
    const fail = () => {
      if (!cancelled && !isControlled()) setAvailability('unavailable')
    }
    const tracked = new Map<ServiceWorker, () => void>()
    const watch = (worker: ServiceWorker | null) => {
      if (!worker || tracked.has(worker)) return
      const changed = () => {
        if (worker.state === 'redundant') fail()
        if (worker.state === 'activated') refresh()
      }
      tracked.set(worker, changed)
      worker.addEventListener('statechange', changed)
      changed()
    }
    let unwatch: (() => void) | undefined
    workers.addEventListener('controllerchange', refresh)
    refresh()
    void workers.register(workerUrl, { scope: appBase.href, updateViaCache: 'none' }).then(registration => {
      if (cancelled) return
      const update = () => watch(registration.installing)
      registration.addEventListener('updatefound', update)
      unwatch = () => registration.removeEventListener('updatefound', update)
      update()
      watch(registration.active)
      refresh()
    }).catch(fail)

    return () => {
      cancelled = true
      unwatch?.()
      workers.removeEventListener('controllerchange', refresh)
      for (const [worker, callback] of tracked) worker.removeEventListener('statechange', callback)
      networkCleanup()
    }
  }, [])

  const offlineText = availability === 'ready'
    ? 'Нет сети. Уроки доступны офлайн.'
    : 'Нет сети. Чтобы сохранить уроки офлайн, сначала откройте игру с интернетом.'
  const onlineText = availability === 'ready'
    ? 'Уроки готовы к работе офлайн.'
    : availability === 'preparing'
      ? 'Подготовка уроков для игры без интернета…'
      : 'Офлайн-режим недоступен. Попробуйте снова открыть игру с интернетом.'

  return <p className="island-offline-status" data-offline={!online} role="status">{online ? onlineText : offlineText}</p>
}
