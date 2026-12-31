'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

const STORAGE_KEY = 'houseiwant-seen-coachmarks-v2'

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
      body: 'Click here (or press ⌘K) anytime to search properties, offers, tours, messages, and documents without digging through menus.',
      target: '[data-tour="quick-search"]',
    },
    {
      title: 'Needs your attention',
      body: 'Active counter-offers, rental applications, and upcoming tours surface at the top so you never miss a counterparty deadline.',
    },
    {
      title: 'Switch consumer roles anytime',
      body: 'Use your profile menu to tailor the sidebar between Buyer, Renter, and Seller views—or sign out cleanly.',
      target: '[data-tour="sidebar-persona"]',
    },
  ],
  '/search': [
    {
      title: 'Server-indexed Buy & Rent search',
      body: 'Switch Buy or Rent, type any city or neighbourhood (Lagos, Abuja, Portland…), and combine property-type, bedroom, and budget filters.',
      target: '[data-tour="quick-search"]',
    },
    {
      title: 'Full-width Map & Google Maps handoff',
      body: 'Toggle Show map to explore properties on a real interactive map while keeping all your active filters intact, or jump straight to Google Maps.',
    },
    {
      title: 'Save searches & get alerts',
      body: 'Tap Save search to receive Daily or Weekly digests for free—or unlock real-time Instant alerts with Plus before good homes go.',
    },
  ],
  '/saved': [
    {
      title: 'Organise into collections',
      body: 'Group shortlisted homes into custom collections (e.g. Top Picks or Backup Rentals) and switch between them in one tap.',
      target: '[data-tour="saved-collections"]',
    },
    {
      title: 'Share public shortlists',
      body: 'Tap the Share icon to copy a clean read-only link that family, partners, or roommates can open—even without signing in.',
    },
    {
      title: 'Side-by-side comparison & private notes',
      body: 'Select 2 homes on Free (up to 4 with Plus) to compare price, dues, and amenities side-by-side, and attach private notes only you can see.',
    },
  ],
  '/tours': [
    {
      title: 'Conflict-free viewing scheduler',
      body: 'Request in-person or virtual tours in your local timezone—overlapping slots are automatically flagged before booking.',
      target: '[data-tour="schedule-tour"]',
    },
    {
      title: 'Calendar invites & virtual rooms',
      body: 'Download a .ics calendar invite for any tour, open Google Maps for in-person directions, or launch virtual tour links directly.',
    },
    {
      title: 'Post-viewing ratings & host confirmations',
      body: 'Rate properties 1–5 stars with private viewing notes after visiting, and confirm incoming tour requests if you are the host.',
    },
  ],
  '/messages': [
    {
      title: 'Private relay messaging',
      body: 'Every conversation stays tied to a specific property so your personal phone number and email remain hidden until you choose to share.',
    },
    {
      title: 'Quick replies & file sharing',
      body: 'Use one-tap template replies for common questions, attach validated documents, or mute noisy threads anytime.',
    },
    {
      title: 'Convert chat to offer or application',
      body: 'Ready to move forward? Convert any active conversation directly into a tracked offer or rental application in one tap.',
    },
  ],
  '/activity': [
    {
      title: 'Vertical milestone timeline',
      body: 'Track every inquiry, offer version (v1 → vN), and rental application with a timestamped, immutable audit trail.',
    },
    {
      title: 'Version diffing & structured responses',
      body: 'Open any offer to see side-by-side term changes, propose a counter-offer, accept, decline, or withdraw with confirmation guards.',
    },
    {
      title: 'Direct / off-platform check-ins',
      body: 'Settling directly with a landlord after inspecting the property? Log it cleanly via Follow-up check-in—zero forced paperwork.',
    },
  ],
  '/documents': [
    {
      title: 'Party-scoped Document Centre',
      body: 'Upload disclosures, IDs, or agreements linked to a property or offer—restricted strictly to verified transaction parties.',
      target: '[data-tour="upload-doc"]',
    },
    {
      title: 'In-app preview & e-signature lifecycle',
      body: 'Open any file in the Document Viewer to inspect details, request e-signatures (Plus), and sign documents with timestamped status updates.',
    },
    {
      title: 'Clear legal boundaries',
      body: 'Digital documents and e-sign status are always optional and coordinate exchange—wet-ink deeds and land registry checks remain with licensed professionals.',
    },
  ],
  '/my-listings': [
    {
      title: '5-step wizard with walkthrough video',
      body: 'Publish properties with reordered photos and room-by-room walkthrough videos in your native currency (₦ NGN or $ USD).',
      target: '[data-tour="new-listing"]',
    },
    {
      title: 'Private drafts & transparent moderation',
      body: 'Save unlimited drafts privately—drafts never show fake views or appear in search until you submit for review and moderation approves them.',
    },
    {
      title: 'Showing availability & unsaved guards',
      body: 'Set your weekly viewing days and time windows below; unsaved edits are protected automatically before you leave the page.',
    },
  ],
  '/account': [
    {
      title: 'Profile, currency & locked identity',
      body: 'Upload a custom profile photo, switch NGN / USD currency, and manage your plan. Verified email, phone, and legal name lock automatically.',
      target: '[data-tour="account-tabs"]',
    },
    {
      title: 'SMS phone & Layer 2 KYC verification',
      body: 'Verify your phone via 6-digit SMS OTP and submit NIN, Passport, or Driver’s License verification from the Verification tab.',
    },
    {
      title: 'Authenticator 2FA & data controls',
      body: 'Enable 6-digit TOTP 2FA with recovery codes, export a full JSON archive of your data, or replay these page guides anytime.',
    },
  ],
  '/admin': [
    {
      title: 'Traffic, demand & live Layer 2 pings',
      body: 'Monitor 7d/30d visits and conversion rates, inspect zero-result search demand, and ping external integrations live.',
      target: '[data-tour="admin-tabs"]',
    },
    {
      title: 'Master-detail moderation queue',
      body: 'Review pending listings and user KYC checks in read-only mode—approve, request changes with feedback, or reject with confirmation modals.',
    },
    {
      title: 'User trust, flags & CSV audit log',
      body: 'Verify IDs, suspend or restore accounts (immediately notifying suspended users), toggle platform feature flags, and export sanitized CSV audit logs.',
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
  const [viewport, setViewport] = useState({ w: 1280, h: 800 })

  const tip = tips ? (tips[stepIdx] ?? tips[0]) : null

  const measureTarget = useCallback(() => {
    if (typeof window !== 'undefined') {
      setViewport({ w: window.innerWidth, h: window.innerHeight })
    }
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
    // Skip spotlight if element is completely outside the visible viewport (e.g. hidden desktop sidebar on mobile)
    if (r.right <= 0 || r.left >= window.innerWidth || r.bottom <= 0 || r.top >= window.innerHeight) {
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
      if (el && el.getBoundingClientRect().width > 0) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
      }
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

  const vw = viewport.w
  const vh = viewport.h
  const isMobile = vw < 640
  const pad = 16
  const holePad = 6
  const estimatedCardHeight = 230
  const actualWidth = Math.min(352, vw - pad * 2)

  let cardStyle: React.CSSProperties
  if (isMobile) {
    // Bulletproof mobile positioning: dock cleanly inside safe-area bounds (never clips horizontally or vertically)
    const targetInLowerHalf = rect ? rect.top + rect.height / 2 > vh * 0.55 : false
    cardStyle = targetInLowerHalf
      ? {
          top: 'max(16px, env(safe-area-inset-top))',
          left: pad,
          right: pad,
          maxHeight: `calc(100dvh - 32px)`,
        }
      : {
          bottom: 'max(16px, env(safe-area-inset-bottom))',
          left: pad,
          right: pad,
          maxHeight: `calc(100dvh - 32px)`,
        }
  } else if (rect) {
    const preferBelow = rect.top + rect.height + estimatedCardHeight + 24 < vh
    const top = preferBelow
      ? Math.min(vh - estimatedCardHeight - pad, rect.top + rect.height + 16)
      : Math.max(pad, rect.top - estimatedCardHeight - 16)
    const idealLeft = rect.left + rect.width / 2 - actualWidth / 2
    const left = Math.max(pad, Math.min(vw - actualWidth - pad, idealLeft))
    cardStyle = { top, left, width: actualWidth }
  } else {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: actualWidth,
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
                    width={Math.min(vw - 8, rect.width + holePad * 2)}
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
                width: Math.min(vw - 8, rect.width + holePad * 2),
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
        <motion.div
          key={`${pathname}-${stepIdx}`}
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          style={cardStyle}
          className="fixed z-10 overflow-y-auto rounded-3xl border border-black/[0.08] bg-white p-5 shadow-[0_28px_70px_-28px_rgba(16,40,70,0.42)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#62B2FE]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1f74d1]">
                Quick tip {tips.length > 1 ? `· ${stepIdx + 1}/${tips.length}` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss tip"
              className="-mr-1 -mt-1 flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground"
            >
              ×
            </button>
          </div>

          <h3 className="mt-2.5 text-sm font-semibold text-foreground">{tip.title}</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{tip.body}</p>

          <div className="mt-4 flex items-center justify-between gap-2 pt-1">
            {tips.length > 1 ? (
              <div className="flex items-center gap-1.5">
                {tips.map((_, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      'h-1.5 rounded-full transition-all',
                      idx === stepIdx ? 'w-4 bg-[#62B2FE]' : 'w-1.5 bg-black/15',
                    )}
                  />
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-muted-foreground">Replay anytime in Account</span>
            )}

            <div className="flex items-center gap-2">
              {!isLast && (
                <button
                  type="button"
                  onClick={dismiss}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Skip
                </button>
              )}
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={next}
                className="rounded-full bg-[#1f74d1] px-4 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-[#1965ba]"
              >
                {isLast ? 'Got it' : 'Next →'}
              </motion.button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
