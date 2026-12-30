'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

const STORAGE_KEY = 'houseiwant-seen-coachmarks-v1'

interface CoachTip {
  title: string
  body: string
  /** Optional `data-tour="..."` target selector to spotlight directly on the page. */
  target?: string
}

const PAGE_TIPS: Record<string, CoachTip[]> = {
  '/dashboard': [
    {
      title: 'Jump anywhere with ⌘K',
      body: 'Click here (or press ⌘K) anytime to search homes, offers, tours, messages, and documents instantly.',
      target: '[data-tour="quick-search"]',
    },
    {
      title: 'Switch roles anytime',
      body: 'Switch between Buyer, Renter, Seller, and Admin views right from your profile menu.',
      target: '[data-tour="sidebar-persona"]',
    },
  ],
  '/search': [
    {
      title: 'Filter & map in sync',
      body: 'Adjust your budget or filters, then toggle full-width Map View — your search state stays intact across both views.',
      target: '[data-tour="quick-search"]',
    },
  ],
  '/saved': [
    {
      title: 'Collections, sharing & comparison',
      body: 'Group saved homes into custom folders, copy a public link anyone can open, or select 2–4 homes to compare side by side.',
      target: '[data-tour="saved-collections"]',
    },
  ],
  '/tours': [
    {
      title: 'Schedule conflict-free viewings',
      body: 'Request in-person or virtual tours in your local timezone, export .ics calendar invites, and keep private ratings.',
      target: '[data-tour="schedule-tour"]',
    },
  ],
  '/messages': [
    {
      title: 'Private relay messaging',
      body: 'Every thread stays linked to a property so your phone number and email remain hidden until you choose to share.',
    },
  ],
  '/activity': [
    {
      title: 'Vertical milestone timeline & direct check-ins',
      body: 'Track every offer version and audit entry, or log direct off-platform landlord agreements without forced paperwork.',
    },
  ],
  '/documents': [
    {
      title: 'Party-scoped Document Centre',
      body: 'Upload disclosures, IDs, or agreements restricted strictly to verified transaction parties — always optional for direct deals.',
      target: '[data-tour="upload-doc"]',
    },
  ],
  '/my-listings': [
    {
      title: 'Create listings with walkthrough video',
      body: 'Publish properties with reordered photos and a room-by-room walkthrough video. Drafts stay private until approved.',
      target: '[data-tour="new-listing"]',
    },
  ],
  '/account': [
    {
      title: 'Verified identity & 2FA controls',
      body: 'Navigate between Profile, Verification, Notifications, and Security & privacy. Verified legal details lock automatically.',
      target: '[data-tour="account-tabs"]',
    },
  ],
  '/admin': [
    {
      title: 'Operations console',
      body: 'Switch between live traffic analytics, master-detail moderation, user management, and exportable audit logs.',
      target: '[data-tour="admin-tabs"]',
    },
  ],
}

export function resetAllCoachmarks() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

function readSeen(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

function markSeen(route: string) {
  try {
    const next = { ...readSeen(), [route]: true }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage errors
  }
}

interface TargetRect {
  top: number
  left: number
  width: number
  height: number
  radius: number
}

export function PageCoachmark() {
  const pathname = usePathname()
  const tips = PAGE_TIPS[pathname] ?? null

  const [visible, setVisible] = useState(false)
  const [stepIdx, setStepIdx] = useState(0)
  const [rect, setRect] = useState<TargetRect | null>(null)

  const tip = tips ? (tips[stepIdx] ?? tips[0]) : null

  const measureTarget = useCallback(() => {
    if (!visible || !tip?.target) {
      setRect(null)
      return
    }
    const el = document.querySelector(tip.target) as HTMLElement | null
    if (!el) {
      setRect(null)
      return
    }
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) {
      setRect(null)
      return
    }
    const computed = window.getComputedStyle(el)
    const parsedRadius = parseFloat(computed.borderRadius)
    const maxRadius = Math.min(r.width, r.height) / 2 + 6
    const radius = Number.isFinite(parsedRadius)
      ? Math.min(maxRadius, Math.max(12, parsedRadius + 4))
      : 16
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
      radius,
    })
  }, [visible, tip?.target])

  useEffect(() => {
    setStepIdx(0)
    setRect(null)
    if (!tips || tips.length === 0) {
      setVisible(false)
      return
    }
    const seen = readSeen()
    if (seen[pathname]) {
      setVisible(false)
      return
    }
    const timer = window.setTimeout(() => setVisible(true), 550)
    return () => window.clearTimeout(timer)
  }, [pathname, tips])

  useEffect(() => {
    if (!visible) return
    if (tip?.target) {
      const el = document.querySelector(tip.target) as HTMLElement | null
      el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
    }
    const raf = window.requestAnimationFrame(measureTarget)
    const t = window.setTimeout(measureTarget, 260)
    window.addEventListener('resize', measureTarget)
    window.addEventListener('scroll', measureTarget, true)
    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(t)
      window.removeEventListener('resize', measureTarget)
      window.removeEventListener('scroll', measureTarget, true)
    }
  }, [visible, stepIdx, tip?.target, measureTarget])

  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markSeen(pathname)
        setVisible(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, pathname])

  if (!tips || !tip || !visible) return null

  const isLast = stepIdx >= tips.length - 1

  const dismiss = () => {
    haptic.tap()
    markSeen(pathname)
    setVisible(false)
  }

  const next = () => {
    if (isLast) {
      haptic.success()
      markSeen(pathname)
      setVisible(false)
    } else {
      haptic.tap()
      setStepIdx((i) => i + 1)
    }
  }

  const cardWidth = 336
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const pad = 16
  const holePad = 6

  let cardStyle: React.CSSProperties
  if (rect) {
    const preferBelow = rect.top + rect.height + 210 < vh
    const top = preferBelow
      ? Math.min(vh - 200, rect.top + rect.height + 18)
      : Math.max(pad, rect.top - 196)
    const idealLeft = rect.left + rect.width / 2 - cardWidth / 2
    const left = Math.max(pad, Math.min(vw - cardWidth - pad, idealLeft))
    cardStyle = { top, left, width: Math.min(cardWidth, vw - pad * 2) }
  } else {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: Math.min(360, vw - pad * 2),
    }
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[88]" role="dialog" aria-modal="true" aria-label="Page guide">
        {/* Clean SVG spotlight cutout matching the target element's exact border radius */}
        {rect ? (
          <>
            <svg
              aria-hidden
              onClick={dismiss}
              className="fixed inset-0 h-full w-full cursor-default"
            >
              <defs>
                <mask id="hiw-spotlight-mask">
                  <rect width="100%" height="100%" fill="white" />
                  <rect
                    x={Math.max(4, rect.left - holePad)}
                    y={Math.max(4, rect.top - holePad)}
                    width={rect.width + holePad * 2}
                    height={rect.height + holePad * 2}
                    rx={rect.radius}
                    ry={rect.radius}
                    fill="black"
                  />
                </mask>
              </defs>
              <rect
                width="100%"
                height="100%"
                fill="rgba(12, 18, 28, 0.34)"
                mask="url(#hiw-spotlight-mask)"
              />
            </svg>

            {/* Whisper-clean single hairline focus hug */}
            <motion.div
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              style={{
                top: Math.max(4, rect.top - holePad),
                left: Math.max(4, rect.left - holePad),
                width: rect.width + holePad * 2,
                height: rect.height + holePad * 2,
                borderRadius: rect.radius,
                boxShadow: '0 0 0 1.5px rgba(98, 178, 254, 0.9), 0 0 0 5px rgba(98, 178, 254, 0.16)',
              }}
              className="pointer-events-none fixed"
            />
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={dismiss}
            className="fixed inset-0 bg-[#0c121c]/34 backdrop-blur-[1.5px]"
          />
        )}

        {/* Anchored focus tooltip card */}
        <motion.aside
          key={`${pathname}-${stepIdx}`}
          initial={{ opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
          style={cardStyle}
          className="fixed z-10 rounded-3xl border border-black/[0.08] bg-white p-5 shadow-[0_24px_60px_-24px_rgba(12,24,42,0.38)]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {tips.map((_, idx) => (
                <span
                  key={idx}
                  className={cn(
                    'h-1.5 rounded-full transition-all',
                    idx === stepIdx ? 'w-4 bg-[#62B2FE]' : 'w-1.5 bg-black/[0.12]',
                  )}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss page guide"
              className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <h3 className="mt-3 text-sm font-semibold text-foreground">{tip.title}</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{tip.body}</p>

          <div className="mt-5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={dismiss}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Skip
            </button>

            <motion.button
              type="button"
              whileHover={{ y: -1, scale: 1.01 }}
              whileTap={{ scale: 0.96 }}
              onClick={next}
              className="rounded-full bg-[#1f74d1] px-4 py-1.5 text-xs font-medium text-white shadow-[0_8px_20px_-10px_rgba(31,116,209,0.7)] hover:bg-[#1965ba]"
            >
              {isLast ? 'Got it' : 'Next →'}
            </motion.button>
          </div>
        </motion.aside>
      </div>
    </AnimatePresence>
  )
}
