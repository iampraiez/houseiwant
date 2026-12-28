/**
 * Single HTTP client for HOUSEIWANT frontend requests.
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

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
  const res = await fetch(url, {
    ...init,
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
  return (await res.json()) as T
}
