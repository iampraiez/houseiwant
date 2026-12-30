'use client'

import { motion } from 'motion/react'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

interface ToggleSwitchProps {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
  className?: string
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
  className,
}: ToggleSwitchProps) {
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      onClick={() => {
        if (disabled) return
        haptic.tap()
        onChange(!checked)
      }}
      className={cn(
        'group relative inline-flex h-[26px] w-[46px] shrink-0 cursor-pointer items-center rounded-full p-[3px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#62B2FE]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fafaf8] disabled:cursor-not-allowed disabled:opacity-45',
        checked
          ? 'bg-[#62B2FE] shadow-[inset_0_1px_2px_rgba(12,45,77,0.16)]'
          : 'bg-black/[0.11] shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)] hover:bg-black/[0.15]',
        className,
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 540, damping: 32 }}
        className={cn(
          'flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-[0_2px_6px_-1px_rgba(16,40,70,0.28),0_1px_2px_rgba(16,40,70,0.12)]',
          checked ? 'ml-auto text-[#1f74d1]' : 'mr-auto text-black/25',
        )}
      >
        {checked ? (
          <svg
            viewBox="0 0 16 16"
            className="h-2.5 w-2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
          </svg>
        ) : (
          <span className="h-1 w-1 rounded-full bg-current" aria-hidden />
        )}
      </motion.span>
    </motion.button>
  )
}
