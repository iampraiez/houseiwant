'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

interface ShareModalProps {
  open: boolean
  onClose: () => void
  title: string
  path: string
}

export function ShareModal({ open, onClose, title, path }: ShareModalProps) {
  const [copied, setCopied] = useState(false)
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${path}` : `https://houseiwant.com${path}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback ignored
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Share">
          <motion.button
            type="button"
            aria-label="Close share dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-medium text-foreground">Share</h3>
                <p className="mt-1 text-xs text-muted-foreground">{title}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full text-foreground/60 hover:bg-muted"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <div className="mt-5 flex items-center gap-2 rounded-2xl border border-border bg-background/70 p-2 pl-3.5">
              <span className="flex-1 truncate text-xs text-muted-foreground">{shareUrl}</span>
              <button
                type="button"
                onClick={copy}
                className="shrink-0 rounded-xl bg-[#62B2FE] px-3.5 py-2 text-xs font-medium text-[#04121f] transition-opacity hover:opacity-90"
              >
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
