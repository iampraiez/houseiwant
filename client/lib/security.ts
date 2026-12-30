/**
 * Frontend URL, redirect, file-upload & CSV sanitization helpers.
 * Prevents `javascript:`/`data:` XSS schemes, open redirects, SVG script uploads,
 * and CSV/Excel formula injection (DDE).
 */

const SAFE_EXTERNAL_PROTOCOLS = new Set(['https:', 'http:'])

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime'])

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024 // 100 MB

/**
 * Validates an external URL (e.g., virtual tour link, walkthrough video URL).
 * Allows `https:`, `http:`, and local preview `blob:` URLs when permitted.
 * Returns `null` for unsafe schemes like `javascript:` or `data:`.
 */
export function sanitizeExternalUrl(
  raw: string | undefined | null,
  options?: { allowBlob?: boolean },
): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  if (options?.allowBlob && trimmed.startsWith('blob:')) {
    return trimmed
  }

  try {
    const parsed = new URL(trimmed)
    if (SAFE_EXTERNAL_PROTOCOLS.has(parsed.protocol)) {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

/**
 * Validates an internal Next.js navigation target.
 * Rejects protocol-relative URLs (`//evil.com`) and external origins.
 */
export function safeInternalPath(raw: string | undefined | null, fallback = '/dashboard'): string {
  if (!raw) return fallback
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback
  }
  return trimmed
}

/**
 * Neutralizes CSV formula injection (`=`, `+`, `-`, `@`, tab, CR) before spreadsheet export.
 */
export function sanitizeCsvCell(value: string): string {
  const str = String(value ?? '')
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  return `"${neutralized.replace(/"/g, '""')}"`
}

/**
 * Validates uploaded image files (explicitly blocks `image/svg+xml` XSS vectors).
 */
export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return 'Only JPG, PNG, WEBP, or AVIF images are allowed.'
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Each photo must be under 10 MB.'
  }
  return null
}

/**
 * Validates uploaded walkthrough video files.
 */
export function validateVideoFile(file: File): string | null {
  if (!ALLOWED_VIDEO_MIME.has(file.type)) {
    return 'Only MP4, MOV, or WEBM walkthrough videos are allowed.'
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return 'Walkthrough video must be under 100 MB.'
  }
  return null
}
