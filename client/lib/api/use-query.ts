'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch, getCachedApiEntry, subscribeApiCache } from '@/lib/api/client'
import { useMswStatus } from '@/components/providers/msw-provider'

export interface UseApiQueryOptions<T> {
  /** Skip network fetching when false (e.g. empty search input). */
  enabled?: boolean
  /** Freshness window in ms before background revalidation triggers (default 30s). */
  staleTimeMs?: number
  /** Keep showing previous query's data while a new filter/page fetches (prevents layout jump). */
  keepPreviousData?: boolean
  /** Optional fallback data if network/mock is unavailable. */
  fallbackData?: T
  /** Cache key prefix that should trigger automatic revalidation on invalidation. */
  invalidationPrefix?: string
}

export interface UseApiQueryResult<T> {
  data: T | undefined
  error: Error | null
  /** True only on initial load when no data (or kept previous data) is available yet. */
  isLoading: boolean
  /** True whenever an active network fetch / background revalidation is in flight. */
  isFetching: boolean
  /** Manually re-fetch the current query. */
  refetch: () => void
}

/**
 * Lightweight Stale-While-Revalidate (SWR) query hook with:
 * - Synchronous LRU cache hydration (0ms repeat visits)
 * - Automatic AbortController cancellation on query change or unmount
 * - `keepPreviousData` to eliminate CLS / flashes when filtering or paginating
 * - Scoped cache invalidation subscriptions
 */
export function useApiQuery<T>(
  path: string | null,
  options: UseApiQueryOptions<T> = {},
): UseApiQueryResult<T> {
  const {
    enabled = true,
    staleTimeMs = 30_000,
    keepPreviousData = true,
    fallbackData,
    invalidationPrefix,
  } = options

  const mswStatus = useMswStatus()
  const cachedInitial = path ? getCachedApiEntry<T>(path) : null

  const [data, setData] = useState<T | undefined>(cachedInitial?.data ?? fallbackData)
  const [error, setError] = useState<Error | null>(null)
  const [isFetching, setIsFetching] = useState(false)
  const [revision, setRevision] = useState(0)

  const latestPathRef = useRef(path)
  latestPathRef.current = path

  const refetch = useCallback(() => {
    setRevision((r) => r + 1)
  }, [])

  // Subscribe to cache invalidations (e.g., when a listing is created, edited, or moderated)
  useEffect(() => {
    if (!path || !enabled) return
    return subscribeApiCache((prefix) => {
      if (!prefix) {
        setRevision((r) => r + 1)
        return
      }
      const matchTarget = invalidationPrefix ?? path
      if (matchTarget.startsWith(prefix) || path.startsWith(prefix)) {
        setRevision((r) => r + 1)
      }
    })
  }, [path, enabled, invalidationPrefix])

  useEffect(() => {
    if (!enabled || !path || mswStatus === 'pending') return

    const cached = getCachedApiEntry<T>(path)
    if (cached) {
      setData(cached.data)
      setError(null)
      // If still fresh and not a manual invalidation/refetch, skip network completely
      if (cached.isFresh && revision === 0) {
        setIsFetching(false)
        return
      }
    } else if (!keepPreviousData) {
      setData(fallbackData)
    }

    const controller = new AbortController()
    let active = true
    setIsFetching(true)

    apiFetch<T>(path, {
      signal: controller.signal,
      cacheTtlMs: staleTimeMs,
      bypassCache: revision > 0,
    })
      .then((next) => {
        if (!active || latestPathRef.current !== path) return
        setData(next)
        setError(null)
        setIsFetching(false)
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return
        setError(err instanceof Error ? err : new Error('Request failed'))
        setIsFetching(false)
      })

    return () => {
      active = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, enabled, mswStatus, staleTimeMs, revision])

  const isLoading = Boolean(enabled && path && isFetching && data === undefined)

  return { data, error, isLoading, isFetching, refetch }
}

/**
 * Debounces fast-changing values (like search box input) so network requests
 * only fire once the user pauses typing.
 */
export function useDebouncedValue<T>(value: T, delayMs = 240): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(id)
  }, [value, delayMs])

  return debounced
}
