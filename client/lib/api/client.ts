/**
 * Single HTTP client for HOUSEIWANT frontend requests.
 *
 * Includes:
 * - In-flight GET request deduplication (prevents duplicate concurrent fetches)
 * - Lightweight TTL response cache for GET requests (auto-invalidated on mutations)
 *
 * During frontend development, MSW intercepts `/api/*` requests transparently.
 * When the real backend is ready, set:
 *   NEXT_PUBLIC_API_BASE_URL=https://api.houseiwant.com
 *   NEXT_PUBLIC_API_MOCKING=false
 * and every call connects to the real backend with zero frontend code changes.
 */
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface ApiFetchOptions extends RequestInit {
  /** Optional TTL in ms to cache successful GET responses in memory. */
  cacheTtlMs?: number
}

const inflightGets = new Map<string, Promise<unknown>>()
const responseCache = new Map<string, { expiresAt: number; data: unknown }>()

export function clearApiCache() {
  responseCache.clear()
}

export async function apiFetch<T>(path: string, init?: ApiFetchOptions): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
  const method = (init?.method ?? 'GET').toUpperCase()
  const cacheTtlMs = init?.cacheTtlMs ?? (method === 'GET' ? 10_000 : 0)

  if (method === 'GET') {
    const cached = responseCache.get(url)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T
    }
    const existing = inflightGets.get(url)
    if (existing) {
      return existing as Promise<T>
    }
  } else {
    // Any mutating call invalidates cached GET snapshots so fresh state is read next time
    responseCache.clear()
  }

  const run = (async () => {
    const res = await fetch(url, {
      ...init,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    })

    if (!res.ok) {
      let message = `Request failed (${res.status})`
      try {
        const data = (await res.json()) as { error?: string; message?: string }
        message = data.error ?? data.message ?? message
      } catch {
        // Ignore non-JSON error body
      }
      throw new ApiError(message, res.status)
    }

    if (res.status === 204) return undefined as T
    const data = (await res.json()) as T
    if (method === 'GET' && cacheTtlMs > 0) {
      responseCache.set(url, { expiresAt: Date.now() + cacheTtlMs, data })
    }
    return data
  })()

  if (method === 'GET') {
    inflightGets.set(url, run)
    try {
      return await run
    } finally {
      inflightGets.delete(url)
    }
  }

  return run
}
