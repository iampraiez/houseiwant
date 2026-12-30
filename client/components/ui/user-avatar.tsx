'use client'

import Image from 'next/image'
import { cn } from '@/lib/utils'

interface UserAvatarProps {
  name: string
  avatarUrl?: string
  isPlus?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-16 w-16 text-lg',
} as const

export function UserAvatar({
  name,
  avatarUrl,
  isPlus = false,
  size = 'sm',
  className,
}: UserAvatarProps) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full select-none',
        SIZE_CLASSES[size],
        isPlus
          ? 'ring-[1.5px] ring-[#62B2FE]/70 ring-offset-2 ring-offset-[#fafaf8]'
          : 'ring-1 ring-black/[0.08]',
        className,
      )}
    >
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={name}
          fill
          unoptimized
          sizes={size === 'lg' ? '64px' : size === 'md' ? '40px' : '32px'}
          className="object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
          style={{
            background:
              'radial-gradient(120% 120% at 20% 15%, #e3f2ff 0%, #c6e3ff 42%, #8cc7ff 100%)',
          }}
        >
          {/* Subtle architectural diagonal light sheen */}
          <span
            className="pointer-events-none absolute -right-1/4 -top-1/4 h-3/4 w-3/4 rounded-full bg-white/45 blur-[4px]"
            aria-hidden
          />
          <span className="relative font-semibold tracking-[-0.03em] text-[#0c2d4d]">
            {initials || 'HI'}
          </span>
        </span>
      )}
    </span>
  )
}
