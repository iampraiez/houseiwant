export type PersonaRole = 'buyer' | 'renter' | 'seller' | 'admin'

export type ListingMode = 'buy' | 'rent'

export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'live'
  | 'under_offer'
  | 'sold'
  | 'rented'
  | 'expired'

export type PropertyType = 'house' | 'condo' | 'townhome' | 'apartment'

export interface ListingProvenance {
  source: string
  lastUpdated: string
  publicRecordNote: string
}

export interface ListingHost {
  id: string
  name: string
  role: 'Owner' | 'Landlord' | 'Listing Agent'
  verified: boolean
  responseTime: string
}

export interface Listing {
  id: string
  title: string
  address: string
  neighborhood: string
  city: string
  state: string
  zip: string
  mode: ListingMode
  /** Native currency entered by the seller/landlord (defaults to 'USD' if omitted). */
  currency?: 'USD' | 'NGN'
  price: number
  previousPrice?: number
  beds: number
  baths: number
  sqft: number
  yearBuilt: number
  propertyType: PropertyType
  status: ListingStatus
  images: { url: string; alt: string }[]
  videoUrl?: string
  videoDuration?: string
  description: string
  amenities: string[]
  /** Percentage coordinates (0-100) for the synchronized interactive map view. */
  mapPos: { x: number; y: number }
  /** Optional geographic coordinates for real OpenStreetMap viewport centering. */
  lat?: number
  lng?: number
  provenance: ListingProvenance
  taxAnnual?: number
  hoaMonthly?: number
  depositAmount?: number
  availableFrom?: string
  hasVirtualTour?: boolean
  hasFloorPlan?: boolean
  host: ListingHost
  isOwnListing?: boolean
  metrics: {
    views: number
    saves: number
    inquiries: number
    tours: number
  }
  moderationFeedback?: string
}

export interface SavedCollection {
  id: string
  name: string
  listingIds: string[]
}

export interface SavedSearch {
  id: string
  name: string
  mode: ListingMode
  currency?: 'USD' | 'NGN'
  query: string
  maxPrice?: number
  minBeds?: number
  alertFrequency: 'instant' | 'daily' | 'weekly'
  createdAt: string
}

export type TourType = 'in_person' | 'virtual'
export type TourStatus = 'requested' | 'confirmed' | 'completed' | 'cancelled'

export interface TourRequest {
  id: string
  listingId: string
  date: string
  timeSlot: string
  timezone: string
  type: TourType
  status: TourStatus
  virtualLink?: string
  postViewingNotes?: string
  postViewingRating?: number
}

export interface ChatMessage {
  id: string
  sender: 'me' | 'other' | 'system'
  senderName: string
  text: string
  timestamp: string
  read: boolean
  attachmentName?: string
}

export interface Conversation {
  id: string
  listingId: string
  counterpartyName: string
  counterpartyRole: string
  unreadCount: number
  lastActivity: string
  muted?: boolean
  messages: ChatMessage[]
}

export type TransactionKind = 'inquiry' | 'offer' | 'rental_application'

export type TransactionStatus =
  | 'inquiry_sent'
  | 'submitted'
  | 'under_review'
  | 'countered'
  | 'accepted'
  | 'off_platform'
  | 'completed'
  | 'withdrawn'
  | 'declined'

export interface OfferVersion {
  version: number
  createdAt: string
  createdBy: string
  amount: number
  deposit?: number
  targetDate: string
  financingType?: 'Pre-approved mortgage' | 'Cash' | 'Standard lease'
  contingencies: string[]
  note?: string
}

export interface AuditEntry {
  id: string
  timestamp: string
  actor: string
  action: string
  source: 'platform' | 'external_update'
}

export interface TransactionItem {
  id: string
  kind: TransactionKind
  listingId: string
  counterpartyName: string
  status: TransactionStatus
  updatedAt: string
  nextAction: string
  externalBoundaryNote: string
  versions: OfferVersion[]
  auditLog: AuditEntry[]
  conversationId?: string
}

export type ESignStatus = 'not_requested' | 'sent' | 'viewed' | 'signed'

export interface DocumentItem {
  id: string
  title: string
  category: 'Offer / Contract' | 'Rental Application' | 'Disclosure' | 'Identity / Proof' | 'Tour Notes'
  listingId?: string
  transactionId?: string
  fileName: string
  fileSize: string
  fileUrl?: string
  uploadedAt: string
  uploadedBy: string
  version: number
  eSignStatus: ESignStatus
  signedAt?: string
  signedBy?: string
  partyOnly: boolean
  retentionNotice: string
}

export interface NotificationItem {
  id: string
  category: 'price_drop' | 'message' | 'offer' | 'tour' | 'system'
  title: string
  body: string
  timestamp: string
  read: boolean
  href: string
}

export interface ModerationItem {
  id: string
  targetType: 'listing' | 'message' | 'user'
  targetId: string
  title: string
  reason: string
  submittedBy: string
  submittedAt: string
  status: 'pending' | 'approved' | 'changes_requested' | 'rejected'
  publicRecordSummary?: string
}

export interface UserProfile {
  name: string
  email: string
  phone: string
  location: string
  avatarUrl?: string
  persona: PersonaRole
  /** Server-issued admin privilege flag — never self-assignable from the UI. */
  isAdmin?: boolean
  /** Account standing controlled strictly by Admin / Trust & Safety. */
  accountStatus?: 'active' | 'suspended'
  suspensionReason?: string
  currency?: 'USD' | 'NGN'
  hasCompletedOnboarding?: boolean
  subscription?: {
    plan: 'free' | 'plus'
    billing?: 'monthly' | 'yearly'
    status: 'active'
    renewsAt?: string
    cancelAtPeriodEnd?: boolean
  }
  verifications: {
    email: boolean
    phone: boolean
    identity: 'verified' | 'pending' | 'unstarted'
  }
  kycSubmission?: {
    idType: 'nin' | 'passport' | 'drivers_license'
    idNumberMasked: string
    fileName: string
    submittedAt: string
  }
  showingAvailability?: {
    days: string[]
    window: string
    autoConfirmVerified: boolean
  }
  notifications: {
    priceDrops: { email: boolean; inApp: boolean }
    messages: { email: boolean; inApp: boolean }
    offers: { email: boolean; inApp: boolean }
    tours: { email: boolean; inApp: boolean }
  }
  mfaEnabled: boolean
}

export interface SupportTicket {
  id: string
  category: string
  subject: string
  message?: string
  status: 'open' | 'resolved'
  createdAt: string
}

export interface AdminManagedUser {
  id: string
  name: string
  email: string
  role: 'Buyer' | 'Renter' | 'Seller'
  verified: boolean
  status: 'active' | 'suspended'
  listings: number
  joined: string
}

export interface AdminFeatureFlag {
  key: string
  label: string
  desc: string
  enabled: boolean
}

export interface AdminAuditLogEntry {
  id: string
  timestamp: string
  actor: string
  action: string
  target: string
}
