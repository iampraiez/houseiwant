'use client'

import { cn } from '@/lib/utils'

interface PageSkeletonProps {
  variant?: 'grid' | 'split' | 'detail'
  className?: string
}

export function PageSkeleton({ variant = 'grid', className }: PageSkeletonProps) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className={cn('animate-pulse space-y-8', className)}
    >
      {/* Header shimmer */}
      <div className="space-y-2.5 border-b border-black/[0.05] pb-6">
        <div className="h-7 w-48 rounded-full bg-black/[0.06]" />
        <div className="h-3.5 w-80 max-w-full rounded-full bg-black/[0.04]" />
      </div>

      {/* Filter pills shimmer */}
      <div className="flex flex-wrap gap-2">
        {[84, 72, 112, 68].map((w, i) => (
          <div
            key={i}
            style={{ width: w }}
            className="h-7 rounded-full bg-black/[0.05]"
          />
        ))}
      </div>

      {variant === 'grid' && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[16/10] w-full rounded-3xl bg-black/[0.055]" />
              <div className="h-5 w-28 rounded-full bg-black/[0.06]" />
              <div className="h-3.5 w-48 rounded-full bg-black/[0.045]" />
              <div className="h-3 w-36 rounded-full bg-black/[0.04]" />
            </div>
          ))}
        </div>
      )}

      {variant === 'split' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-28 rounded-2xl bg-black/[0.05]" />
            ))}
          </div>
          <div className="space-y-5 lg:col-span-7">
            <div className="h-6 w-56 rounded-full bg-black/[0.06]" />
            <div className="space-y-4 pt-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="h-5 w-5 shrink-0 rounded-full bg-black/[0.06]" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-4 w-44 rounded-full bg-black/[0.055]" />
                    <div className="h-3 w-72 max-w-full rounded-full bg-black/[0.04]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {variant === 'detail' && (
        <div className="space-y-6">
          <div className="aspect-[16/8.5] w-full rounded-[2rem] bg-black/[0.055]" />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <div className="h-8 w-52 rounded-full bg-black/[0.06]" />
              <div className="h-4 w-96 max-w-full rounded-full bg-black/[0.045]" />
              <div className="h-28 w-full rounded-2xl bg-black/[0.04]" />
            </div>
            <div className="h-64 rounded-3xl bg-black/[0.05] lg:col-span-4" />
          </div>
        </div>
      )}
    </div>
  )
}
