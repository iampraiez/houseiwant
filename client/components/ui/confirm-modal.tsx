'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

interface ConfirmModalProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'default' | 'destructive'
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'default',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          aria-describedby="confirm-modal-desc"
        >
          <motion.button
            type="button"
            aria-label="Close confirmation dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white p-6 shadow-[0_28px_70px_-34px_rgba(16,40,70,0.35)]"
          >
            <h3 id="confirm-modal-title" className="text-base font-semibold text-foreground">
              {title}
            </h3>
            <p
              id="confirm-modal-desc"
              className="mt-2 text-xs leading-relaxed text-muted-foreground"
            >
              {description}
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  haptic.tap()
                  onCancel()
                }}
                className="rounded-full bg-black/[0.04] px-4 py-2 text-xs font-medium text-foreground/80 transition-colors hover:bg-black/[0.08] hover:text-foreground"
              >
                {cancelLabel}
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  if (tone === 'destructive') {
                    haptic.step()
                  } else {
                    haptic.success()
                  }
                  onConfirm()
                }}
                className={cn(
                  'rounded-full px-4 py-2 text-xs font-medium transition-all',
                  tone === 'destructive'
                    ? 'bg-[#e15c76] text-white shadow-[0_8px_20px_-10px_rgba(225,92,118,0.65)] hover:bg-[#d14965]'
                    : 'bg-[#1f74d1] text-white shadow-[0_8px_20px_-10px_rgba(31,116,209,0.65)] hover:bg-[#1965ba]',
                )}
              >
                {confirmLabel}
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
