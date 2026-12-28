'use client'

import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { motion } from 'motion/react'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'

interface RangeSliderProps {
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
  formatValue: (value: number) => string
  label?: string
  className?: string
}

/**
 * Clean, custom pointer- and keyboard-accessible single-thumb slider
 * styled to match the HOUSEIWANT sky-blue aesthetic with tactile haptics.
 */
export function RangeSlider({
  min,
  max,
  step,
  value,
  onChange,
  formatValue,
  label = 'Custom budget',
  className,
}: RangeSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const lastSnappedRef = useRef(value)

  const clampAndSnap = useCallback(
    (raw: number) => {
      const clamped = Math.min(max, Math.max(min, raw))
      const snapped = Math.round((clamped - min) / step) * step + min
      return Math.min(max, Math.max(min, snapped))
    },
    [min, max, step],
  )

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current
      if (!track) return
      const rect = track.getBoundingClientRect()
      const ratio = (clientX - rect.left) / Math.max(1, rect.width)
      const next = clampAndSnap(min + ratio * (max - min))
      if (next !== lastSnappedRef.current) {
        lastSnappedRef.current = next
        haptic.tap()
        onChange(next)
      }
    },
    [clampAndSnap, max, min, onChange],
  )

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    updateFromClientX(e.clientX)
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    updateFromClientX(e.clientX)
  }

  const onPointerUp = () => {
    if (dragging) setDragging(false)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next = value
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = clampAndSnap(value + step)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = clampAndSnap(value - step)
    else if (e.key === 'Home') next = min
    else if (e.key === 'End') next = max
    else return

    e.preventDefault()
    if (next !== value) {
      lastSnappedRef.current = next
      haptic.tap()
      onChange(next)
    }
  }

  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0

  return (
    <div className={cn('rounded-2xl border border-[#62B2FE]/40 bg-white p-5 shadow-[0_14px_34px_-24px_rgba(31,116,209,0.3)]', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </span>
        <span className="text-xl font-semibold tracking-[-0.02em] text-foreground tabular-nums">
          {formatValue(value)}
        </span>
      </div>

      {/* Interactive track */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={formatValue(value)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="relative mt-5 flex h-8 cursor-pointer touch-none select-none items-center focus-visible:outline-none"
      >
        {/* Recessed track */}
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-foreground/[0.07] shadow-[inset_0_1px_2px_rgba(12,13,15,0.08)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#7dd3fc] via-[#62B2FE] to-[#1f74d1]"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Tactile thumb */}
        <motion.div
          animate={{ scale: dragging ? 1.18 : 1 }}
          transition={{ type: 'spring', stiffness: 450, damping: 26 }}
          style={{ left: `${pct}%` }}
          className={cn(
            'pointer-events-none absolute top-1/2 -ml-3 -mt-3 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#62B2FE] bg-white shadow-[0_4px_14px_-2px_rgba(31,116,209,0.5)]',
            dragging && 'ring-4 ring-[#62B2FE]/20',
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#62B2FE]" />
        </motion.div>
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-muted-foreground tabular-nums">
        <span>{formatValue(min)}</span>
        <span>{formatValue(max)}</span>
      </div>
    </div>
  )
}
