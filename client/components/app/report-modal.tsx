'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { haptic } from '@/lib/haptics'
import type { ModerationItem } from '@/lib/data/types'

interface ReportModalProps {
  open: boolean
  onClose: () => void
  targetType: ModerationItem['targetType']
  targetId: string
  targetTitle: string
}

const REASONS = [
  'Inaccurate pricing or availability',
  'Suspected scam or duplicate listing',
  'Fair housing or discriminatory content',
  'Abusive or inappropriate message',
  'Other concern',
]

export function ReportModal({
  open,
  onClose,
  targetType,
  targetId,
  targetTitle,
}: ReportModalProps) {
  const { flagContent } = useHouseIWant()
  const [reason, setReason] = useState(REASONS[0])
  const [details, setDetails] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const closeAndReset = () => {
    setSubmitted(false)
    setDetails('')
    setReason(REASONS[0])
    onClose()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSubmitted(false)
        setDetails('')
        setReason(REASONS[0])
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    haptic.success()
    flagContent(
      targetType,
      targetId,
      targetTitle,
      details.trim() ? `${reason} — ${details.trim()}` : reason,
    )
    setSubmitted(true)
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Report content">
          <motion.button
            type="button"
            aria-label="Close report dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAndReset}
            className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
          >
            {submitted ? (
              <div className="py-4 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand-tint text-brand-ink">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </span>
                <h3 className="mt-4 text-lg font-medium text-foreground">Report received</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Thank you. This item has been queued for our moderation team to review.
                </p>
                <button
                  type="button"
                  onClick={closeAndReset}
                  className="mt-6 rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <h3 className="text-lg font-medium text-foreground">Report an issue</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Flagging: <span className="font-medium text-foreground">{targetTitle}</span>
                </p>

                <fieldset className="mt-4 space-y-2">
                  <legend className="text-xs font-medium text-muted-foreground">Reason</legend>
                  {REASONS.map((r) => (
                    <label
                      key={r}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border px-3.5 py-2.5 text-sm text-foreground transition-colors hover:bg-muted/50"
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        checked={reason === r}
                        onChange={() => setReason(r)}
                        className="accent-[#1f74d1]"
                      />
                      {r}
                    </label>
                  ))}
                </fieldset>

                <label className="mt-4 block">
                  <span className="text-xs font-medium text-muted-foreground">
                    Additional context (optional)
                  </span>
                  <textarea
                    rows={3}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Share anything that helps our moderation team verify this report..."
                    className="mt-1.5 w-full rounded-2xl border border-border bg-background/60 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#62B2FE] focus:outline-none"
                  />
                </label>

                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeAndReset}
                    className="rounded-full px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-full bg-[#62B2FE] px-5 py-2 text-sm font-medium text-[#04121f] transition-opacity hover:opacity-90"
                  >
                    Submit report
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
