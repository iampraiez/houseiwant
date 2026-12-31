import type { ListingStatus, SavedSearch } from '@/lib/data/types'

/**
 * Pre-rendered static slugs emitted by `generateStaticParams()`.
 * Any newly created or backend-fetched UUID/ID routes cleanly through
 * static-export-safe `/listing/view?id=...` and `/offer/view?id=...`
 * so `output: "export"` and CDN hosts never 404 on dynamic IDs.
 */
export const PRERENDERED_LISTING_IDS = new Set([
  'alder-lane-14',
  'mercer-loft-402',
  'hawthorne-townhome-88',
  'kearney-condo-1205',
  'division-studio-19',
  'fremont-bungalow-51',
  'yaba-miniflat-12',
  'ibadan-bodija-04',
  'surulere-flat-28',
  'gbagada-flat-09',
  'gwarinpa-bungalow-15',
  'ph-gra-21',
  'wuse2-apt-07',
  'lekki-terrace-18',
  'vi-serviced-44',
  'enugu-indep-14',
  'chevron-duplex-11',
  'ikeja-gra-terrace-06',
  'maitama-villa-08',
  'ikoyi-penthouse-03',
])

export const PRERENDERED_OFFER_IDS = new Set([
  'offer-alder-1',
  'app-mercer-1',
])

export function getListingHref(
  id: string,
  options?: { status?: ListingStatus; forcePreview?: boolean },
): string {
  const status = options?.status
  const isDraftOrPrivate =
    options?.forcePreview ||
    (status !== undefined && status !== 'live' && status !== 'under_offer')

  if (isDraftOrPrivate) {
    return `/my-listings/preview?id=${encodeURIComponent(id)}`
  }
  if (PRERENDERED_LISTING_IDS.has(id)) {
    return `/listing/${id}`
  }
  return `/listing/view?id=${encodeURIComponent(id)}`
}

export function getOfferHref(id: string): string {
  if (PRERENDERED_OFFER_IDS.has(id)) {
    return `/offer/${id}`
  }
  return `/offer/view?id=${encodeURIComponent(id)}`
}

export function getSavedSearchHref(s: Pick<SavedSearch, 'mode' | 'query' | 'maxPrice' | 'minBeds'>): string {
  const params = new URLSearchParams({ mode: s.mode })
  if (s.query.trim()) params.set('q', s.query.trim())
  if (s.maxPrice && s.maxPrice > 0) params.set('maxPrice', String(s.maxPrice))
  if (s.minBeds && s.minBeds > 0) params.set('minBeds', String(s.minBeds))
  return `/search?${params.toString()}`
}

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  lagos: { lat: 6.4541, lng: 3.4246 },
  lekki: { lat: 6.4474, lng: 3.4723 },
  ikoyi: { lat: 6.4549, lng: 3.4346 },
  'victoria island': { lat: 6.4281, lng: 3.4219 },
  ikeja: { lat: 6.6018, lng: 3.3515 },
  yaba: { lat: 6.5095, lng: 3.3711 },
  abuja: { lat: 9.0765, lng: 7.4983 },
  maitama: { lat: 9.0882, lng: 7.4934 },
  wuse: { lat: 9.0679, lng: 7.4665 },
  asokoro: { lat: 9.0479, lng: 7.5245 },
  'port harcourt': { lat: 4.8156, lng: 7.0498 },
  ibadan: { lat: 7.3775, lng: 3.947 },
  enugu: { lat: 6.4584, lng: 7.5464 },
  kano: { lat: 12.0022, lng: 8.592 },
  portland: { lat: 45.5231, lng: -122.6765 },
  austin: { lat: 30.2672, lng: -97.7431 },
  seattle: { lat: 47.6062, lng: -122.3321 },
  london: { lat: 51.5072, lng: -0.1276 },
}

export function resolveMapBbox(options: {
  city?: string
  neighborhood?: string
  state?: string
  lat?: number
  lng?: number
  span?: number
}): string {
  const span = options.span ?? 0.045
  if (typeof options.lat === 'number' && typeof options.lng === 'number') {
    const { lat, lng } = options
    return `${(lng - span).toFixed(4)},${(lat - span * 0.7).toFixed(4)},${(lng + span).toFixed(4)},${(lat + span * 0.7).toFixed(4)}`
  }

  const candidates = [options.neighborhood, options.city, options.state]
    .filter(Boolean)
    .map((x) => x!.trim().toLowerCase())

  for (const c of candidates) {
    for (const [key, coords] of Object.entries(CITY_COORDS)) {
      if (c.includes(key)) {
        return `${(coords.lng - span).toFixed(4)},${(coords.lat - span * 0.7).toFixed(4)},${(coords.lng + span).toFixed(4)},${(coords.lat + span * 0.7).toFixed(4)}`
      }
    }
  }

  // Default fallback (Portland seed market)
  const d = CITY_COORDS.portland
  return `${(d.lng - span).toFixed(4)},${(d.lat - span * 0.7).toFixed(4)},${(d.lng + span).toFixed(4)},${(d.lat + span * 0.7).toFixed(4)}`
}
