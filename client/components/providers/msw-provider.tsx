'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type MswStatus = 'pending' | 'ready' | 'disabled' | 'unavailable'

const MswStatusContext = createContext<MswStatus>('pending')

export function useMswStatus() {
  return useContext(MswStatusContext)
}

let workerStartPromise: Promise<MswStatus> | null = null

function startMswOnce(): Promise<MswStatus> {
  if (workerStartPromise) return workerStartPromise
  workerStartPromise = (async () => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return 'unavailable' as const
    }
    try {
      const { worker } = await import('@/mocks/browser')
      await worker.start({
        onUnhandledFrame: 'bypass',
        quiet: true,
      })
      return 'ready' as const
    } catch {
      return 'unavailable' as const
    }
  })()
  return workerStartPromise
}

/**
 * Boots Mock Service Worker (MSW) once per tab (safe under React 19 StrictMode)
 * unless disabled via NEXT_PUBLIC_API_MOCKING=false.
 */
export function MswProvider({ children }: { children: ReactNode }) {
  const isDisabled = process.env.NEXT_PUBLIC_API_MOCKING === 'false'
  const [status, setStatus] = useState<MswStatus>(isDisabled ? 'disabled' : 'pending')

  useEffect(() => {
    if (isDisabled) {
      setStatus('disabled')
      return
    }
    let active = true
    startMswOnce().then((next) => {
      if (active) setStatus(next)
    })
    return () => {
      active = false
    }
  }, [isDisabled])

  return <MswStatusContext.Provider value={status}>{children}</MswStatusContext.Provider>
}
