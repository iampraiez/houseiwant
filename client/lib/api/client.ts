/**
 * Single HTTP client for HOUSEIWANT frontend requests.
 *
 * Architecture features:
 * - `credentials: 'include'` by default so HttpOnly session cookies work seamlessly across origins
 * - Clean header construction (only sends `Content-Type: application/json` when a JSON body exists,
 *   avoiding unnecessary CORS preflights on GET and preserving multipart boundaries on FormData)
 * - Safe empty-body handling (`204` or empty `200`/`201`)
 * - Bounded LRU response cache with stale-while-revalidate metadata (`cachedAt`)
 * - In-flight GET request deduplication (safe with AbortController cancellation)
 * - Scoped prefix invalidation + subscriber notifications so active queries stay fresh
 *
 * When the real backend is ready, set:
 *   NEXT_PUBLIC_API_BASE_URL=https://api.houseiwant.com
 *   NEXT_PUBLIC_API_MOCKING=false
 * and every call connects to the real backend with zero frontend code changes.
 */
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/$/, '')
export const IS_API_MOCKING = process.env.NEXT_PUBLIC_API_MOCKING !== 'false'

const MAX_CACHE_ENTRIES = 200

export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export interface ApiFetchOptions extends RequestInit {
  /** Freshness window in ms for GET responses (default 15s). Set 0 to bypass cache. */
  cacheTtlMs?: number
  /** Force a fresh network fetch even if a fresh cache entry exists (used for SWR revalidation). */
  bypassCache?: boolean
}

interface CacheEntry {
  cachedAt: number
  expiresAt: number
  data: unknown
}

const inflightGets = new Map<string, Promise<unknown>>()
const responseCache = new Map<string, CacheEntry>()
const cacheListeners = new Set<(prefix?: string) => void>()

export function resolveApiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

export function getCachedApiEntry<T>(path: string): { data: T; cachedAt: number; isFresh: boolean } | null {
  const url = resolveApiUrl(path)
  const entry = responseCache.get(url)
  if (!entry) return null
  return {
    data: entry.data as T,
    cachedAt: entry.cachedAt,
    isFresh: entry.expiresAt > Date.now(),
  }
}

export function subscribeApiCache(listener: (prefix?: string) => void): () => void {
  cacheListeners.add(listener)
  return () => {
    cacheListeners.delete(listener)
  }
}

function setCacheEntry(url: string, data: unknown, ttlMs: number) {
  if (responseCache.has(url)) {
    responseCache.delete(url)
  } else if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value
    if (oldestKey !== undefined) {
      responseCache.delete(oldestKey)
    }
  }
  const now = Date.now()
  responseCache.set(url, {
    cachedAt: now,
    expiresAt: now + ttlMs,
    data,
  })
}

export function invalidateApiCache(prefix?: string) {
  if (!prefix) {
    responseCache.clear()
  } else {
    const resolvedPrefix = resolveApiUrl(prefix)
    for (const key of responseCache.keys()) {
      if (key.startsWith(resolvedPrefix)) {
        responseCache.delete(key)
      }
    }
  }
  cacheListeners.forEach((listener) => listener(prefix))
}

export function clearApiCache() {
  invalidateApiCache()
}

export async function apiFetch<T>(path: string, init?: ApiFetchOptions): Promise<T> {
  const url = resolveApiUrl(path)
  const method = (init?.method ?? 'GET').toUpperCase()
  const cacheTtlMs = init?.cacheTtlMs ?? (method === 'GET' ? 15_000 : 0)
  const bypassCache = Boolean(init?.bypassCache)

  if (method === 'GET' && !bypassCache) {
    const cached = responseCache.get(url)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T
    }
    if (!init?.signal) {
      const existing = inflightGets.get(url)
      if (existing) {
        return existing as Promise<T>
      }
    }
  }

  const headers = new Headers(init?.headers)
  const hasBody = init?.body !== undefined && init?.body !== null
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData
  if (hasBody && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const run = (async () => {
    const res = await fetch(url, {
      ...init,
      method,
      credentials: init?.credentials ?? 'include',
      headers,
    })

    if (!res.ok) {
      let message = `Request failed (${res.status})`
      let errCode: string | undefined
      try {
        const text = await res.text()
        if (text) {
          const data = JSON.parse(text) as { error?: string; message?: string; code?: string }
          message = data.error ?? data.message ?? message
          errCode = data.code
        }
      } catch {
        // Ignore non-JSON error body
      }
      throw new ApiError(message, res.status, errCode)
    }

    if (method !== 'GET') {
      invalidateApiCache()
    }

    if (res.status === 204) return undefined as T
    const text = await res.text()
    const data = (text ? JSON.parse(text) : undefined) as T
    if (method === 'GET' && cacheTtlMs > 0 && data !== undefined) {
      setCacheEntry(url, data, cacheTtlMs)
    }
    return data
  })()

  if (method === 'GET' && !init?.signal) {
    inflightGets.set(url, run)
    try {
      return await run
    } finally {
      inflightGets.delete(url)
    }
  }

  return run
}
