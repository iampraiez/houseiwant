import type { ListingMode } from '@/lib/data/types'

/**
 * Multi-currency real estate pricing formatter (Airbnb / Property24 / Booking standard):
 * - Every listing stores its native `price` + `currency` ('NGN' or 'USD') as entered by the seller/landlord.
 * - When the listing's native currency matches the viewer's currency, it displays exact native figures
 *   (zero rounding distortion: e.g. ₦650,000/yr, ₦1.8M/yr, ₦115M, $2,650/mo, $745,000).
 * - When viewing a listing in a different currency, it converts cleanly (NGN annual rent <-> USD monthly rent).
 */
export const NGN_RATE = 1550

export function convertListingPrice(
  amount: number,
  mode: ListingMode,
  sourceCurrency: 'USD' | 'NGN' = 'USD',
  targetCurrency: 'USD' | 'NGN' = 'USD',
): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0
  if (sourceCurrency === targetCurrency) return amount
  if (sourceCurrency === 'USD' && targetCurrency === 'NGN') {
    return mode === 'rent' ? amount * 12 * NGN_RATE : amount * NGN_RATE
  }
  // NGN -> USD
  return mode === 'rent'
    ? Math.max(1, Math.round(amount / (12 * NGN_RATE)))
    : Math.max(1, Math.round(amount / NGN_RATE))
}

export function formatListingPrice(
  amount: number,
  mode: ListingMode,
  viewerCurrency: 'USD' | 'NGN' = 'USD',
  sourceCurrency: 'USD' | 'NGN' = 'USD',
): string {
  const display = convertListingPrice(amount, mode, sourceCurrency, viewerCurrency)

  if (viewerCurrency === 'NGN') {
    const suffix = mode === 'rent' ? '/yr' : ''
    if (display >= 1_000_000_000) {
      return `₦${(display / 1_000_000_000).toFixed(2).replace(/\.00$/, '')}B${suffix}`
    }
    if (display >= 1_000_000) {
      return `₦${(display / 1_000_000).toFixed(1).replace(/\.0$/, '')}M${suffix}`
    }
    return `₦${Math.round(display).toLocaleString()}${suffix}`
  }

  const suffix = mode === 'rent' ? '/mo' : ''
  return `$${Math.round(display).toLocaleString()}${suffix}`
}

export function displayToBaseUsd(
  displayAmount: number,
  mode: ListingMode,
  currency: 'USD' | 'NGN' = 'USD',
): number {
  return convertListingPrice(displayAmount, mode, currency, 'USD')
}

export function baseUsdToDisplay(
  priceUsd: number,
  mode: ListingMode,
  currency: 'USD' | 'NGN' = 'USD',
): number {
  return Math.round(convertListingPrice(priceUsd, mode, 'USD', currency))
}
