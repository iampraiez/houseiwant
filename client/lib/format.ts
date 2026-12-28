import type { ListingMode } from '@/lib/data/types'

/**
 * Formats property prices consistently across the app in USD or NGN.
 * Note: Seed prices are stored in USD; when displaying NGN in preview mode,
 * we apply a clean illustrative display conversion so users can inspect both currencies.
 */
const NGN_RATE = 1550

export function formatListingPrice(
  priceUsd: number,
  mode: ListingMode,
  currency: 'USD' | 'NGN' = 'USD',
): string {
  if (currency === 'NGN') {
    const ngn = mode === 'rent' ? priceUsd * 12 * NGN_RATE : priceUsd * NGN_RATE
    const suffix = mode === 'rent' ? '/yr' : ''
    if (ngn >= 1_000_000_000) {
      return `₦${(ngn / 1_000_000_000).toFixed(2).replace(/\.00$/, '')}B${suffix}`
    }
    if (ngn >= 1_000_000) {
      return `₦${(ngn / 1_000_000).toFixed(1).replace(/\.0$/, '')}M${suffix}`
    }
    return `₦${Math.round(ngn).toLocaleString()}${suffix}`
  }

  const suffix = mode === 'rent' ? '/mo' : ''
  return `$${priceUsd.toLocaleString()}${suffix}`
}
