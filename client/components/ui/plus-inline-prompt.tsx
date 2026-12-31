'use client'

import Link from 'next/link'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

interface PlusInlinePromptProps {
  title: string
  description: string
  currency?: 'USD' | 'NGN'
  onDismiss?: () => void
  className?: string
}

/**
 * Calm, non-intrusive inline upgrade callout triggered only when a Free user
 * reaches a natural scale/speed limit (Instant alerts, 3+ compare homes,
 * 2+ collections, 4+ documents, e-sign, or 2+ active listings).
 */
export function PlusInlinePrompt({
  title,
  description,
  currency = 'USD',
  onDismiss,
  className,
}: PlusInlinePromptProps) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#62B2FE]/35 bg-[#EAF4FF]/55 px-4 py-3',
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#0c2d4d]">
          <span className="text-[#1f74d1]" aria-hidden>
            ✦
          </span>
          {title}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onDismiss && (
          <button
            type="button"
            onClick={() => {
              haptic.tap()
              onDismiss()
            }}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Not now
          </button>
        )}
        <Link
          href={`/checkout?currency=${currency}`}
          onClick={() => haptic.tap()}
          className="rounded-full bg-[#1f74d1] px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-[#1965ba]"
        >
          Upgrade to Plus →
        </Link>
      </div>
    </div>
  )
}
