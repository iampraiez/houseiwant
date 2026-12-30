'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { haptic } from '@/lib/haptics'
import { safeInternalPath } from '@/lib/security'

interface UnsavedChangesGuardProps {
  isDirty: boolean
  onSave?: () => void
  title?: string
  description?: string
}

export function UnsavedChangesGuard({
  isDirty,
  onSave,
  title = 'You have unsaved changes',
  description = 'Would you like to save your changes before leaving this page, or discard them?',
}: UnsavedChangesGuardProps) {
  const router = useRouter()
  const [pendingHref, setPendingHref] = useState<string | null>(null)

  // Browser tab close / hard refresh guard
  useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  // Intercept internal link clicks while dirty
  useEffect(() => {
    if (!isDirty) return
    const handleClick = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
      const target = e.target as HTMLElement | null
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null
      if (!anchor) return
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:')) {
        return
      }
      if (href === window.location.pathname + window.location.search) return
      e.preventDefault()
      e.stopPropagation()
      haptic.tap()
      setPendingHref(href)
    }
    document.addEventListener('click', handleClick, true)
    return () => document.removeEventListener('click', handleClick, true)
  }, [isDirty])

  // Escape closes prompt
  useEffect(() => {
    if (!pendingHref) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPendingHref(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pendingHref])

  const handleDiscard = () => {
    const dest = pendingHref
    setPendingHref(null)
    haptic.step()
    if (dest) router.push(safeInternalPath(dest))
  }

  const handleSaveAndLeave = () => {
    const dest = pendingHref
    onSave?.()
    setPendingHref(null)
    haptic.success()
    if (dest) router.push(safeInternalPath(dest))
  }

  return (
    <AnimatePresence>
      {pendingHref && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="unsaved-guard-title"
          aria-describedby="unsaved-guard-desc"
        >
          <motion.button
            type="button"
            aria-label="Stay on page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPendingHref(null)}
            className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 w-full max-w-sm rounded-3xl border border-black/[0.08] bg-white p-6 shadow-[0_28px_70px_-34px_rgba(16,40,70,0.35)]"
          >
            <h3 id="unsaved-guard-title" className="text-base font-semibold text-foreground">
              {title}
            </h3>
            <p
              id="unsaved-guard-desc"
              className="mt-2 text-xs leading-relaxed text-muted-foreground"
            >
              {description}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  haptic.tap()
                  setPendingHref(null)
                }}
                className="rounded-full bg-black/[0.04] px-3.5 py-2 text-xs font-medium text-foreground/80 hover:bg-black/[0.08]"
              >
                Stay
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleDiscard}
                className="rounded-full bg-red-50/85 px-3.5 py-2 text-xs font-medium text-[#d9435f] ring-1 ring-red-200/70 hover:bg-red-100/80"
              >
                Discard
              </motion.button>

              {onSave && (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleSaveAndLeave}
                  className="rounded-full bg-[#1f74d1] px-4 py-2 text-xs font-medium text-white shadow-[0_8px_20px_-10px_rgba(31,116,209,0.65)] hover:bg-[#1965ba]"
                >
                  Save & leave
                </motion.button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
