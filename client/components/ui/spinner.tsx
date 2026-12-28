import { cn } from '@/lib/utils'

/** Minimal circular loader for in-button submitting states. */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role="status" className="inline-flex items-center justify-center">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
        className={cn('spinner h-[18px] w-[18px] animate-spin', className)}
      >
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2.5" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  )
}
