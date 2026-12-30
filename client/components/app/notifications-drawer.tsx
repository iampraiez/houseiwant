'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { cn } from '@/lib/utils'

interface NotificationsDrawerProps {
  open: boolean
  onClose: () => void
}

const CATEGORY_LABEL = {
  offer: 'Offer',
  price_drop: 'Price drop',
  message: 'Message',
  tour: 'Viewing',
  system: 'Update',
} as const

export function NotificationsDrawer({ open, onClose }: NotificationsDrawerProps) {
  const { user, notifications, markNotificationRead, markAllNotificationsRead } = useHouseIWant()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Respect the user's in-app notification channel preferences from /account
  const visibleNotifications = notifications.filter((n) => {
    if (n.category === 'price_drop') return user.notifications.priceDrops.inApp
    if (n.category === 'message') return user.notifications.messages.inApp
    if (n.category === 'offer') return user.notifications.offers.inApp
    if (n.category === 'tour') return user.notifications.tours.inApp
    return true
  })

  const unreadCount = visibleNotifications.filter((n) => !n.read).length

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75]" role="dialog" aria-modal="true" aria-label="Notifications">
          <motion.button
            type="button"
            aria-label="Close notifications"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-foreground/20 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-0 right-0 top-0 z-10 flex w-[min(92vw,24rem)] flex-col overflow-hidden border-l border-black/[0.07] bg-[#fafaf8] pt-[env(safe-area-inset-top)] shadow-[0_30px_80px_-24px_rgba(16,40,70,0.3)] sm:bottom-3 sm:right-3 sm:top-3 sm:rounded-3xl sm:border sm:bg-white sm:pt-0"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-base font-medium text-foreground">Notifications</h2>
                <p className="text-xs text-muted-foreground">
                  {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="rounded-full px-2.5 py-1 text-xs font-medium text-brand-ink transition-colors hover:bg-brand-tint"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notifications"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-foreground/60 transition-colors hover:bg-muted hover:text-foreground"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="thin-scroll flex-1 space-y-2 overflow-y-auto p-3">
              {visibleNotifications.length === 0 ? (
                <div className="px-4 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">No notifications yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Price drops, viewing updates, and offer milestones will appear here.
                  </p>
                </div>
              ) : (
                visibleNotifications.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href}
                    onClick={() => {
                      markNotificationRead(n.id)
                      onClose()
                    }}
                    className={cn(
                      'block rounded-2xl p-3.5 transition-colors',
                      n.read ? 'bg-transparent hover:bg-muted/60' : 'bg-brand-tint/55 hover:bg-brand-tint/80',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-ink">
                        {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-[#62B2FE]" />}
                        {CATEGORY_LABEL[n.category]}
                      </span>
                      <span className="text-[11px] text-muted-foreground">{n.timestamp}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-foreground">{n.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{n.body}</p>
                  </Link>
                ))
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
