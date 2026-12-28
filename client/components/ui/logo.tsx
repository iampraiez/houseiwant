import { cn } from '@/lib/utils'

/** Inline mini wordmark matching the header font, tracking, and sky-blue brand color. */
export function BrandName({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'font-sans text-[0.92em] font-semibold tracking-[0.08em] text-[#62B2FE]',
        className,
      )}
    >
      HOUSEIWANT
    </span>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5 text-[#62B2FE]"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
      </svg>
      <BrandName className="text-[15px]" />
    </span>
  )
}
