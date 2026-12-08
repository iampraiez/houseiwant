import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Size = 'sm' | 'md' | 'lg'
type Variant = 'dark' | 'accent'

interface BaseProps {
  children: ReactNode
  size?: Size
  variant?: Variant
  fullWidth?: boolean
  className?: string
}

type AnchorProps = BaseProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof BaseProps> & { href: string }
type NativeButtonProps = BaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps> & { href?: undefined }

export type LiquidMetalButtonProps = AnchorProps | NativeButtonProps

const travellingLight =
  'conic-gradient(from var(--lm-angle), transparent 0deg, rgba(98,178,254,0.2) 40deg, #62b2fe 70deg, #ffffff 82deg, #3b95ee 96deg, transparent 140deg, transparent 200deg, rgba(125,211,252,0.7) 250deg, transparent 290deg)'

const sizes: Record<Size, string> = {
  sm: 'px-5 py-2.5 text-sm gap-2',
  md: 'px-7 py-3.5 text-sm sm:text-base gap-2',
  lg: 'px-8 py-4 text-base sm:px-10 sm:py-5 sm:text-lg gap-3',
}

const glow: Record<Size, string> = {
  sm: 'opacity-20 blur-md group-hover:opacity-50',
  md: 'opacity-30 blur-md group-hover:opacity-60',
  lg: 'opacity-45 blur-lg group-hover:opacity-80',
}

const fills: Record<Variant, string> = {
  dark: 'bg-[radial-gradient(120%_120%_at_50%_0%,#2a2d33_0%,#111215_60%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
  accent:
    'bg-[linear-gradient(180deg,#86c4ff_0%,#62b2fe_55%,#4ea1f2_100%)] text-[#04121f] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] group-hover:brightness-105',
}

/**
 * Pill button with a brushed-metal rim and a soft light that travels along its edge.
 * Renders an anchor when `href` is set, otherwise a native button.
 */
export function LiquidMetalButton(props: LiquidMetalButtonProps) {
  const { children, size = 'md', variant = 'dark', fullWidth = false, className, ...rest } = props

  const outer = cn(
    'group relative isolate inline-flex rounded-full p-[1.5px] transition-transform duration-300 hover:scale-[1.02] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50',
    fullWidth && 'w-full',
    className,
  )

  const content = (
    <>
      {/* Static brushed-metal rim */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 rounded-full bg-[linear-gradient(135deg,#e9ecf0,#9aa1ab_30%,#f4f6f8_55%,#8d949e_80%,#d9dde2)]"
      />
      {/* Travelling light */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 rounded-full animate-[lm-spin_4.5s_linear_infinite]"
        style={{ background: travellingLight }}
      />
      {/* Soft outer glow following the light */}
      <span
        aria-hidden
        className={cn(
          'absolute -inset-1 -z-20 rounded-full transition-opacity duration-500 animate-[lm-spin_4.5s_linear_infinite]',
          glow[size],
        )}
        style={{ background: travellingLight }}
      />
      <span
        className={cn(
          'relative inline-flex items-center justify-center rounded-full font-medium transition-[filter] duration-300',
          fullWidth && 'w-full',
          sizes[size],
          fills[variant],
        )}
      >
        {children}
      </span>
    </>
  )

  if (rest.href !== undefined) {
    return (
      <a {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)} className={outer}>
        {content}
      </a>
    )
  }

  const { type = 'button', ...buttonRest } = rest as ButtonHTMLAttributes<HTMLButtonElement>
  return (
    <button type={type} {...buttonRest} className={outer}>
      {content}
    </button>
  )
}

export default LiquidMetalButton
