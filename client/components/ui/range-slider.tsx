'use client'

import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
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
 * Refined, frameless single-thumb slider (Apple / Linear aesthetic):
 * hairline 4px track, crisp 18px physical white thumb, floating drag tooltip,
 * full pointer & keyboard accessibility, and tactile haptic detents.
 */
export function RangeSlider({
  min,
  max,
  step,
  value,
  onChange,
  formatValue,
  label = 'Range',
  className,
}: RangeSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [hovered, setHovered] = useState(false)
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
  const formatted = formatValue(value)

  return (
    <div className={cn('w-full py-1', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span
          className={cn(
            'text-sm font-semibold tracking-[-0.015em] tabular-nums transition-colors duration-200',
            dragging ? 'text-[#1f74d1]' : 'text-foreground',
          )}
        >
          {formatted}
        </span>
      </div>

      {/* Interactive hairline track */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={formatted}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onKeyDown={onKeyDown}
        className="group relative mt-3.5 flex h-7 cursor-pointer touch-none select-none items-center focus-visible:outline-none"
      >
        {/* Hairline 4px track */}
        <div className="relative h-[4px] w-full overflow-hidden rounded-full bg-black/[0.08]">
          <div
            className="h-full rounded-full bg-[#62B2FE] transition-[background-color] duration-200 group-hover:bg-[#3b95ee]"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Crisp physical thumb + floating drag pill */}
        <div
          style={{ left: `${pct}%` }}
          className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          <AnimatePresence>
            {dragging && (
              <motion.span
                initial={{ opacity: 0, y: 4, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.92 }}
                transition={{ duration: 0.14 }}
                className="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#0c0d0f] px-2.5 py-1 text-[11px] font-medium text-white shadow-md tabular-nums"
              >
                {formatted}
              </motion.span>
            )}
          </AnimatePresence>

          <motion.span
            animate={{ scale: dragging ? 1.16 : hovered ? 1.08 : 1 }}
            transition={{ type: 'spring', stiffness: 520, damping: 30 }}
            className={cn(
              'block h-[18px] w-[18px] rounded-full border bg-white transition-shadow duration-200',
              dragging
                ? 'border-[#62B2FE] shadow-[0_2px_10px_rgba(31,116,209,0.35),0_0_0_4px_rgba(98,178,254,0.2)]'
                : 'border-black/[0.16] shadow-[0_1px_4px_rgba(12,13,15,0.22)] group-hover:border-[#62B2FE]',
            )}
          />
        </div>
      </div>

      <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground/75 tabular-nums">
        <span>{formatValue(min)}</span>
        <span>{formatValue(max)}</span>
      </div>
    </div>
  )
}
