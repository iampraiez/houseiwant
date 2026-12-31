import type { Listing, UserProfile } from '@/lib/data/types'

export interface PlanLimits {
  maxSavedSearches: number
  allowInstantAlerts: boolean
  maxCollections: number
  maxCompareHomes: number
  maxDocuments: number
  allowESign: boolean
  maxActiveListings: number
  showFullListingAnalytics: boolean
  prioritySearchBoost: boolean
}

export const FREE_LIMITS: PlanLimits = {
  maxSavedSearches: 1,
  allowInstantAlerts: false,
  maxCollections: 1,
  maxCompareHomes: 2,
  maxDocuments: 3,
  allowESign: false,
  maxActiveListings: 1,
  showFullListingAnalytics: false,
  prioritySearchBoost: false,
}

export const PLUS_LIMITS: PlanLimits = {
  maxSavedSearches: Number.POSITIVE_INFINITY,
  allowInstantAlerts: true,
  maxCollections: Number.POSITIVE_INFINITY,
  maxCompareHomes: 4,
  maxDocuments: Number.POSITIVE_INFINITY,
  allowESign: true,
  maxActiveListings: Number.POSITIVE_INFINITY,
  showFullListingAnalytics: true,
  prioritySearchBoost: true,
}

export function isPlusUser(user: UserProfile): boolean {
  return Boolean(user.isAdmin || user.subscription?.plan === 'plus')
}

export function getPlanLimits(user: UserProfile): PlanLimits {
  return isPlusUser(user) ? PLUS_LIMITS : FREE_LIMITS
}

export function countActiveOwnListings(listings: Listing[], excludeId?: string): number {
  return listings.filter(
    (l) =>
      l.isOwnListing &&
      l.id !== excludeId &&
      (l.status === 'live' || l.status === 'pending_review' || l.status === 'under_offer'),
  ).length
}
