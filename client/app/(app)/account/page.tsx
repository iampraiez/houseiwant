'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { resetAllCoachmarks } from '@/components/app/page-coachmark'
import { ConfirmModal } from '@/components/ui/confirm-modal'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { UserAvatar } from '@/components/ui/user-avatar'
import { ApiError, IS_API_MOCKING, apiFetch } from '@/lib/api/client'
import { resizeImageToDataUrl } from '@/lib/image-resize'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { haptic } from '@/lib/haptics'
import { validateImageFile } from '@/lib/security'
import type { PersonaRole, UserProfile } from '@/lib/data/types'
import { cn } from '@/lib/utils'

type SectionId = 'profile' | 'verification' | 'notifications' | 'security'

const SECTIONS: { id: SectionId; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'verification', label: 'Verification' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'security', label: 'Security & privacy' },
]

const NOTIF_CATEGORIES: {
  key: keyof UserProfile['notifications']
  label: string
  desc: string
}[] = [
  { key: 'priceDrops', label: 'Price & status drops', desc: 'Changes on saved homes and alerts' },
  { key: 'messages', label: 'Direct messages', desc: 'Replies from owners, landlords, and agents' },
  { key: 'offers', label: 'Offers & applications', desc: 'New versions, counters, and status updates' },
  { key: 'tours', label: 'Tours & viewings', desc: 'Confirmations, reschedules, and reminders' },
]

const MFA_SECRET = 'HIW4-9K2M-7P8Q-3R6T'
const RECOVERY_CODES = [
  'HIW-8421-K9',
  'HIW-3910-M4',
  'HIW-6752-P2',
  'HIW-1184-R7',
  'HIW-9043-T5',
  'HIW-5276-W8',
]

function VerifiedTick({ title = 'Verified' }: { title?: string }) {
  return (
    <span
      title={title}
      aria-label={title}
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF4FF] text-[#1f74d1]"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
        <path d="M12 2.25c-1.08 0-2.06.59-2.58 1.5a2.98 2.98 0 0 0-3.36.74 2.98 2.98 0 0 0-.74 3.36 2.98 2.98 0 0 0 0 5.16 2.98 2.98 0 0 0 .74 3.36 2.98 2.98 0 0 0 3.36.74 2.98 2.98 0 0 0 5.16 0 2.98 2.98 0 0 0 3.36-.74 2.98 2.98 0 0 0 .74-3.36 2.98 2.98 0 0 0 0-5.16 2.98 2.98 0 0 0-.74-3.36 2.98 2.98 0 0 0-3.36-.74A2.98 2.98 0 0 0 12 2.25Zm3.78 7.53-4.5 4.5a.75.75 0 0 1-1.06 0l-2-2a.75.75 0 1 1 1.06-1.06l1.47 1.47 3.97-3.97a.75.75 0 1 1 1.06 1.06Z" />
      </svg>
    </span>
  )
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

function AuthenticatorQrGraphic() {
  // Deterministic clean QR-style matrix for authenticator setup
  const pattern = [
    '1111111010101111111',
    '1000001001001000001',
    '1011101011101011101',
    '1011101000101011101',
    '1011101010101011101',
    '1000001001001000001',
    '1111111010101111111',
    '0000000011000000000',
    '1011011101101011010',
    '0100100010010100101',
    '1101101101101101101',
    '0000000010100101010',
    '1111111011011010101',
    '1000001000100101100',
    '1011101011011010011',
    '1011101001100101101',
    '1011101010011010110',
    '1000001011000101001',
    '1111111001110110111',
  ]
  return (
    <svg
      viewBox="0 0 19 19"
      className="h-36 w-36 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/[0.08]"
      aria-label="Authenticator QR code"
    >
      {pattern.map((row, y) =>
        row.split('').map((cell, x) =>
          cell === '1' ? (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={0.92}
              height={0.92}
              rx={0.18}
              fill="#0c2d4d"
            />
          ) : null,
        ),
      )}
    </svg>
  )
}

function AccountContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const {
    user,
    savedIds,
    savedNotes,
    savedSearches,
    tours,
    transactions,
    applyAuthSession,
    logout,
    deleteAccount,
    updateUser,
    uploadAvatar,
    deleteSavedSearch,
  } = useHouseIWant()

  const initialTab = searchParams.get('tab') as SectionId | null
  const [activeSection, setActiveSection] = useState<SectionId>(
    initialTab && SECTIONS.some((s) => s.id === initialTab) ? initialTab : 'profile',
  )

  useEffect(() => {
    const tabParam = searchParams.get('tab') as SectionId | null
    if (tabParam && SECTIONS.some((s) => s.id === tabParam)) {
      setActiveSection(tabParam)
    }
  }, [searchParams])

  // Inline auto-saved fields (only editable when not locked)
  const [nameInput, setNameInput] = useState(user.name)
  const [locationInput, setLocationInput] = useState(user.location)
  const [savedField, setSavedField] = useState<string | null>(null)

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [downgradeConfirmOpen, setDowngradeConfirmOpen] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [exportDone, setExportDone] = useState(false)
  const [hintsReset, setHintsReset] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  // Phone SMS OTP Verification Modal state
  const [phoneModalOpen, setPhoneModalOpen] = useState(false)
  const [phoneStep, setPhoneStep] = useState<'enter' | 'otp'>('enter')
  const [phoneDraft, setPhoneDraft] = useState(user.phone || '')
  const [phoneCode, setPhoneCode] = useState('')
  const [phoneBusy, setPhoneBusy] = useState(false)
  const [phoneError, setPhoneError] = useState<string | null>(null)

  // Layer 2 Identity (KYC) Verification Modal state
  const [kycModalOpen, setKycModalOpen] = useState(false)
  const [kycIdType, setKycIdType] = useState<'nin' | 'passport' | 'drivers_license'>('nin')
  const [kycIdNumber, setKycIdNumber] = useState('')
  const [kycLegalName, setKycLegalName] = useState(user.name)
  const [kycFileName, setKycFileName] = useState('')
  const [kycBusy, setKycBusy] = useState(false)
  const [kycError, setKycError] = useState<string | null>(null)

  // 2FA (MFA) Setup & Disable flow state
  const [mfaSetupOpen, setMfaSetupOpen] = useState(false)
  const [mfaDisableConfirm, setMfaDisableConfirm] = useState(false)
  const [mfaStep, setMfaStep] = useState<1 | 2 | 3>(1)
  const [mfaSecret, setMfaSecret] = useState(MFA_SECRET)
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>(RECOVERY_CODES)
  const [secretCopied, setSecretCopied] = useState(false)
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', ''])
  const [otpError, setOtpError] = useState<string | null>(null)
  const [otpVerifying, setOtpVerifying] = useState(false)
  const [codesCopied, setCodesCopied] = useState(false)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  const nameLocked = user.verifications.identity === 'verified'
  const phoneLocked = Boolean(user.phone.trim() && user.verifications.phone)
  const currency = user.currency ?? 'USD'

  useEffect(() => {
    if (!mfaSetupOpen && !phoneModalOpen && !kycModalOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMfaSetupOpen(false)
        setPhoneModalOpen(false)
        setKycModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mfaSetupOpen, phoneModalOpen, kycModalOpen])

  const flashSaved = (key: string) => {
    haptic.success()
    setSavedField(key)
    window.setTimeout(() => setSavedField((cur) => (cur === key ? null : cur)), 1600)
  }

  const commitLocation = () => {
    const trimmed = locationInput.trim()
    if (trimmed === user.location) return
    updateUser({ location: trimmed })
    flashSaved('location')
  }

  const commitName = () => {
    if (nameLocked) return
    const trimmed = nameInput.trim()
    if (!trimmed || trimmed === user.name) return
    updateUser({ name: trimmed })
    flashSaved('name')
  }

  const openPhoneVerification = () => {
    haptic.tap()
    setPhoneDraft(user.phone || '')
    setPhoneCode('')
    setPhoneError(null)
    setPhoneStep('enter')
    setPhoneModalOpen(true)
  }

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setPhoneError(null)
    if (!phoneDraft.trim()) {
      haptic.error()
      setPhoneError('Enter your phone number including country code (e.g. +234 or +1).')
      return
    }
    haptic.step()
    setPhoneBusy(true)
    try {
      await apiFetch('/api/auth/phone/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: phoneDraft.trim() }),
      })
      setPhoneBusy(false)
      setPhoneStep('otp')
      haptic.success()
    } catch (err) {
      setPhoneBusy(false)
      haptic.error()
      setPhoneError(err instanceof ApiError ? err.message : 'Unable to send SMS code right now.')
    }
  }

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setPhoneError(null)
    if (phoneCode.replace(/\D/g, '').length < 6) {
      haptic.error()
      setPhoneError('Enter the 6-digit SMS code.')
      return
    }
    haptic.step()
    setPhoneBusy(true)
    try {
      const res = await apiFetch<{ ok: boolean; user?: UserProfile }>('/api/auth/phone/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: phoneDraft.trim(), code: phoneCode.trim() }),
      })
      if (res.user) {
        await applyAuthSession(res.user)
      }
      setPhoneBusy(false)
      setPhoneModalOpen(false)
      flashSaved('phone')
    } catch (err) {
      setPhoneBusy(false)
      haptic.error()
      setPhoneCode('')
      setPhoneError(err instanceof ApiError ? err.message : 'Unable to verify SMS code.')
    }
  }

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault()
    setKycError(null)
    if (!kycLegalName.trim() || kycIdNumber.trim().length < 5 || !kycFileName) {
      haptic.error()
      setKycError('Confirm your legal full name, enter your ID number, and attach your ID photo.')
      return
    }
    haptic.step()
    setKycBusy(true)
    try {
      const res = await apiFetch<{ ok: boolean; user?: UserProfile }>('/api/kyc/submit', {
        method: 'POST',
        body: JSON.stringify({
          idType: kycIdType,
          idNumber: kycIdNumber.trim(),
          legalName: kycLegalName.trim(),
          fileName: kycFileName,
        }),
      })
      if (res.user) {
        await applyAuthSession(res.user)
      }
      setKycBusy(false)
      setKycModalOpen(false)
      haptic.success()
    } catch (err) {
      setKycBusy(false)
      haptic.error()
      setKycError(err instanceof ApiError ? err.message : 'Unable to submit KYC verification.')
    }
  }

  const handleMfaToggle = async (next: boolean) => {
    if (next) {
      setMfaStep(1)
      setOtpDigits(['', '', '', '', '', ''])
      setOtpError(null)
      setMfaSetupOpen(true)
      try {
        const res = await apiFetch<{ secret: string; recoveryCodes: string[] }>('/api/auth/2fa/setup', {
          method: 'POST',
        })
        if (res.secret) setMfaSecret(res.secret)
        if (res.recoveryCodes?.length) setRecoveryCodes(res.recoveryCodes)
      } catch {
        // Keep fallback secret for QR display if offline
      }
    } else {
      setMfaDisableConfirm(true)
    }
  }

  const handleOtpChange = (index: number, raw: string) => {
    setOtpError(null)
    const digits = raw.replace(/\D/g, '')
    if (!digits) {
      setOtpDigits((prev) => prev.map((d, i) => (i === index ? '' : d)))
      return
    }
    if (digits.length > 1) {
      const next = [...otpDigits]
      digits
        .slice(0, 6)
        .split('')
        .forEach((ch, offset) => {
          if (index + offset < 6) next[index + offset] = ch
        })
      setOtpDigits(next)
      otpRefs.current[Math.min(index + digits.length, 5)]?.focus()
      return
    }
    setOtpDigits((prev) => prev.map((d, i) => (i === index ? digits : d)))
    if (index < 5) otpRefs.current[index + 1]?.focus()
  }

  const handleVerifyMfaCode = async (e: React.FormEvent) => {
    e.preventDefault()
    const code = otpDigits.join('')
    if (code.length < 6) {
      haptic.error()
      setOtpError('Enter the 6-digit code from your authenticator app.')
      return
    }
    haptic.step()
    setOtpVerifying(true)
    try {
      const res = await apiFetch<{ ok: boolean; user?: UserProfile; recoveryCodes?: string[] }>(
        '/api/auth/2fa/verify',
        {
          method: 'POST',
          body: JSON.stringify({ code }),
        },
      )
      if (res.recoveryCodes?.length) setRecoveryCodes(res.recoveryCodes)
      if (res.user) {
        await applyAuthSession(res.user)
      } else {
        updateUser({ mfaEnabled: true })
      }
      setOtpVerifying(false)
      haptic.success()
      setMfaStep(3)
    } catch (err) {
      setOtpVerifying(false)
      haptic.error()
      setOtpDigits(['', '', '', '', '', ''])
      otpRefs.current[0]?.focus()
      setOtpError(
        err instanceof ApiError
          ? err.message
          : 'Invalid code — check your authenticator app and try again.',
      )
    }
  }

  const handleDownloadRecoveryCodes = () => {
    haptic.tap()
    const text = [
      'HOUSEIWANT Two-Factor Authentication Recovery Codes',
      'Keep these single-use codes somewhere safe:',
      '',
      ...recoveryCodes,
    ].join('\n')
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'houseiwant-recovery-codes.txt'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleExportData = () => {
    haptic.success()
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: user,
      savedListingIds: savedIds,
      privateNotes: savedNotes,
      savedSearches,
      tours,
      transactions,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `houseiwant-account-export-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setExportDone(true)
    window.setTimeout(() => setExportDone(false), 2400)
  }

  return (
    <>
      {/* Header — clean, no redundant global Save button since changes auto-save cleanly */}
      <div className="pb-5">
        <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
          Account & settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your identity, currency, notifications, and security controls.
        </p>
      </div>

      {/* Horizontal underline tab bar */}
      <nav
        data-tour="account-tabs"
        aria-label="Account sections"
        className="flex items-center gap-6 overflow-x-auto border-b border-black/[0.07]"
      >
        {SECTIONS.map((s) => {
          const active = activeSection === s.id
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                haptic.tap()
                setActiveSection(s.id)
              }}
              className={cn(
                'relative shrink-0 pb-3 text-xs font-medium transition-colors sm:text-sm',
                active ? 'text-[#1f74d1]' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s.label}
              {active && (
                <motion.span
                  layoutId="account-tab-indicator"
                  transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#62B2FE]"
                />
              )}
            </button>
          )
        })}
      </nav>

      {/* Main Content */}
      <div className="mt-8 max-w-4xl">
        {activeSection === 'profile' && (
          <section className="space-y-8">
            {/* Custom Profile Avatar Upload */}
            <div className="flex flex-wrap items-center gap-5 border-b border-black/[0.06] pb-6">
              <div className="relative">
                <UserAvatar
                  name={user.name}
                  avatarUrl={user.avatarUrl}
                  isPlus={user.subscription?.plan === 'plus'}
                  size="lg"
                />
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={async (e) => {
                    setAvatarError(null)
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    const err = validateImageFile(file)
                    if (err) {
                      haptic.error()
                      setAvatarError(err)
                      return
                    }
                    try {
                      const compactDataUrl = await resizeImageToDataUrl(file, 256, 0.85)
                      await uploadAvatar(compactDataUrl)
                      haptic.success()
                    } catch {
                      haptic.error()
                      setAvatarError('Could not process image. Please try another photo.')
                    }
                  }}
                />
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => avatarInputRef.current?.click()}
                  title="Upload profile photo"
                  aria-label="Upload profile photo"
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#1f74d1] shadow-sm ring-1 ring-black/[0.1] transition-colors hover:bg-[#EAF4FF]"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
                    <circle cx="12" cy="13" r="3" />
                  </svg>
                </motion.button>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-base font-semibold text-foreground">{user.name}</p>
                  {user.avatarUrl && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        haptic.tap()
                        void uploadAvatar(null)
                      }}
                      title="Remove profile photo"
                      aria-label="Remove profile photo"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-red-50 hover:text-[#d9435f]"
                    >
                      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                        <path d="M6 6l12 12M18 6 6 18" />
                      </svg>
                    </motion.button>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  JPG, PNG, or WEBP (max 10 MB) — shown on your messages and listings.
                </p>
                {avatarError && (
                  <p role="alert" className="mt-1 text-xs text-[#d9435f]">
                    {avatarError}
                  </p>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-base font-semibold text-foreground">Personal details</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Verified identity details (legal name, email, and phone) stay locked to protect your account and transaction history.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                {/* Legal Name — locked once identity verified (Airbnb / Stripe / Wise standard) */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-foreground/80">Legal full name</label>
                    {nameLocked && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground" title="Matches verified ID">
                        <LockIcon />
                        Verified ID
                      </span>
                    )}
                  </div>
                  {nameLocked ? (
                    <>
                      <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-black/[0.06] bg-black/[0.025] px-3.5 py-2.5 text-sm text-foreground/75">
                        <span className="truncate">{user.name}</span>
                        <VerifiedTick title="Matches verified identity" />
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Locked to match your verified ID.{' '}
                        <Link href="/help" className="link-fill font-medium text-[#1f74d1]">
                          Request legal update
                        </Link>
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="relative mt-1.5">
                        <input
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          onBlur={commitName}
                          onKeyDown={(e) => e.key === 'Enter' && commitName()}
                          className="w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 pr-9 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                        />
                        {savedField === 'name' && (
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#1f74d1]">
                            ✓
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Locks automatically once your identity is verified.
                      </p>
                    </>
                  )}
                </div>

                {/* Primary city — auto-saves cleanly on blur / Enter */}
                <div>
                  <label className="text-xs font-medium text-foreground/80">Primary city</label>
                  <div className="relative mt-1.5">
                    <input
                      type="text"
                      value={locationInput}
                      onChange={(e) => setLocationInput(e.target.value)}
                      onBlur={commitLocation}
                      onKeyDown={(e) => e.key === 'Enter' && commitLocation()}
                      placeholder="e.g. Lagos, Abuja, Portland"
                      className="w-full rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 pr-9 text-base text-foreground outline-none focus:border-[#62B2FE] sm:text-sm"
                    />
                    {savedField === 'location' && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#1f74d1]">
                        ✓
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Saves automatically when you finish editing.
                  </p>
                </div>

                {/* Locked Email */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-foreground/80">Email address</label>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground" title="Permanent once set">
                      <LockIcon />
                      Permanent
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-black/[0.06] bg-black/[0.025] px-3.5 py-2.5 text-sm text-foreground/75">
                    <span className="truncate">{user.email}</span>
                    {user.verifications.email && <VerifiedTick title="Email verified" />}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Cannot be changed once set.
                  </p>
                </div>

                {/* Locked Phone (locks permanently only once verified via SMS OTP) */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-foreground/80">Phone number</label>
                    {phoneLocked && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground" title="Verified & permanent">
                        <LockIcon />
                        Permanent
                      </span>
                    )}
                  </div>
                  {phoneLocked ? (
                    <>
                      <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-black/[0.06] bg-black/[0.025] px-3.5 py-2.5 text-sm text-foreground/75">
                        <span className="truncate">{user.phone}</span>
                        <VerifiedTick title="Phone verified" />
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Verified via SMS and permanently locked.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-black/[0.09] bg-white px-3.5 py-2 text-sm">
                        <span className={cn('truncate', user.phone ? 'text-foreground' : 'text-muted-foreground')}>
                          {user.phone || 'No verified phone number'}
                        </span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={openPhoneVerification}
                          className="shrink-0 rounded-full bg-[#EAF4FF] px-3 py-1 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                        >
                          {user.phone ? 'Verify via SMS' : 'Add & verify'}
                        </motion.button>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Verified via 6-digit SMS code, then locked permanently.
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Instant-save Currency & Role */}
            <div className="grid grid-cols-1 gap-6 border-t border-black/[0.07] pt-6 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Display currency</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Naira uses annual rent; US Dollar uses monthly rent.
                </p>
                <div className="mt-3 inline-flex rounded-full bg-white p-1 ring-1 ring-black/[0.08]">
                  {(
                    [
                      { id: 'NGN', label: '₦ NGN' },
                      { id: 'USD', label: '$ USD' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        updateUser({ currency: c.id })
                      }}
                      className={cn(
                        'rounded-full px-4 py-1.5 text-xs font-medium transition-colors',
                        currency === c.id
                          ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-foreground">Primary mode</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Tailors your sidebar and dashboard shortcuts.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(['buyer', 'renter', 'seller'] as const).map((r: PersonaRole) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        updateUser({ persona: r })
                      }}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition-colors',
                        user.persona === r
                          ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40'
                          : 'bg-white text-muted-foreground ring-1 ring-black/[0.08] hover:text-foreground',
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Current Subscription Plan & Billing */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/[0.07] pt-6">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">Current plan</h3>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                      user.subscription?.plan === 'plus'
                        ? 'bg-[#EAF4FF] text-[#1f74d1]'
                        : 'bg-black/[0.05] text-foreground/75',
                    )}
                  >
                    {user.subscription?.plan === 'plus' ? (
                      <>
                        <span aria-hidden>✦</span>
                        Plus · {user.subscription.billing === 'monthly' ? 'Monthly' : 'Yearly'}
                      </>
                    ) : (
                      'Free'
                    )}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {user.subscription?.plan === 'plus'
                    ? user.subscription.cancelAtPeriodEnd
                      ? `Auto-renewal cancelled · Plus remains active until ${user.subscription.renewsAt ?? 'the end of your billing cycle'}, then reverts to Free.`
                      : `Active · Renews ${user.subscription.renewsAt ?? 'automatically next cycle'}.`
                    : 'Browse homes, list properties, and message directly at zero cost. Upgrade anytime.'}
                </p>
              </div>

              {user.subscription?.plan === 'plus' ? (
                user.subscription.cancelAtPeriodEnd ? (
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      haptic.success()
                      updateUser({
                        subscription: { ...user.subscription!, cancelAtPeriodEnd: false },
                      })
                    }}
                    className="rounded-full bg-[#EAF4FF] px-4 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                  >
                    Resume auto-renewal
                  </motion.button>
                ) : (
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      haptic.tap()
                      setDowngradeConfirmOpen(true)
                    }}
                    className="rounded-full bg-red-50/80 px-4 py-1.5 text-xs font-medium text-[#d9435f] ring-1 ring-red-200/70 transition-colors hover:bg-red-100/80"
                  >
                    Cancel renewal
                  </motion.button>
                )
              ) : (
                <Link
                  href={`/checkout?currency=${currency}`}
                  onClick={() => haptic.tap()}
                  className="rounded-full bg-[#EAF4FF] px-4 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 transition-colors hover:bg-[#dceeff]"
                >
                  Upgrade to Plus →
                </Link>
              )}
            </div>
          </section>
        )}

        {activeSection === 'verification' && (
          <section className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-foreground">Verification status</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Verified accounts build trust across messages, viewings, and offers.
              </p>
            </div>

            <div className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Email address</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </div>
                {user.verifications.email ? (
                  <VerifiedTick title="Email verified" />
                ) : (
                  <Link
                    href={`/verify-email?email=${encodeURIComponent(user.email)}`}
                    className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200/70"
                  >
                    Verify email →
                  </Link>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Phone number</p>
                  <p className="text-xs text-muted-foreground">
                    {user.phone || 'No phone number added yet'}
                  </p>
                </div>
                {user.verifications.phone ? (
                  <VerifiedTick title="Phone verified" />
                ) : (
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={openPhoneVerification}
                    className="rounded-full bg-[#EAF4FF] px-4 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                  >
                    Verify phone
                  </motion.button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Identity verification{' '}
                    <span className="text-xs font-normal text-muted-foreground">(External partner)</span>
                  </p>
                  <p className="mt-0.5 max-w-lg text-xs text-muted-foreground">
                    Processed via a licensed Layer 2 identity partner (NIN / Passport / Driver’s License). HOUSEIWANT stores verification status only.
                  </p>
                  {user.verifications.identity === 'pending' && user.kycSubmission && (
                    <p className="mt-1 text-[11px] font-medium text-[#1f74d1]">
                      Submitted ({user.kycSubmission.idType.replace('_', ' ').toUpperCase()} {user.kycSubmission.idNumberMasked}) · Under review
                    </p>
                  )}
                </div>
                {user.verifications.identity === 'verified' ? (
                  <VerifiedTick title="Identity verified" />
                ) : user.verifications.identity === 'pending' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200/70">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Pending review
                  </span>
                ) : (
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      haptic.tap()
                      setKycLegalName(user.name)
                      setKycIdNumber('')
                      setKycFileName('')
                      setKycError(null)
                      setKycModalOpen(true)
                    }}
                    className="rounded-full bg-[#EAF4FF] px-4 py-1.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                  >
                    Verify identity
                  </motion.button>
                )}
              </div>
            </div>
          </section>
        )}

        {activeSection === 'notifications' && (
          <section className="space-y-8">
            <div>
              <h2 className="text-base font-semibold text-foreground">Notification channels</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Changes apply immediately across your account.
              </p>

              <div className="mt-5 divide-y divide-black/[0.06] border-t border-black/[0.06]">
                <div className="grid grid-cols-12 items-center py-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  <span className="col-span-6">Category</span>
                  <span className="col-span-3 text-center">In-app</span>
                  <span className="col-span-3 text-center">Email</span>
                </div>
                {NOTIF_CATEGORIES.map((cat) => {
                  const setting = user.notifications[cat.key]
                  return (
                    <div key={cat.key} className="grid grid-cols-12 items-center gap-2 py-4">
                      <div className="col-span-6">
                        <p className="text-sm font-medium text-foreground">{cat.label}</p>
                        <p className="text-xs text-muted-foreground">{cat.desc}</p>
                      </div>
                      <div className="col-span-3 flex justify-center">
                        <ToggleSwitch
                          checked={setting.inApp}
                          label={`${cat.label} in-app notifications`}
                          onChange={(val) =>
                            updateUser({
                              notifications: {
                                ...user.notifications,
                                [cat.key]: { ...setting, inApp: val },
                              },
                            })
                          }
                        />
                      </div>
                      <div className="col-span-3 flex justify-center">
                        <ToggleSwitch
                          checked={setting.email}
                          label={`${cat.label} email notifications`}
                          onChange={(val) =>
                            updateUser({
                              notifications: {
                                ...user.notifications,
                                [cat.key]: { ...setting, email: val },
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Saved search alerts summary */}
            <div className="border-t border-black/[0.07] pt-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">
                  Saved search alerts ({savedSearches.length})
                </h3>
                <Link
                  href="/saved"
                  title="Manage alerts on Saved"
                  aria-label="Manage alerts on Saved"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M7 17 17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </Link>
              </div>
              {savedSearches.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">No active search alerts.</p>
              ) : (
                <ul className="mt-3 divide-y divide-black/[0.05]">
                  {savedSearches.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div>
                        <span className="font-medium text-foreground">{s.name}</span>
                        <span className="ml-2 text-muted-foreground capitalize">
                          ({s.alertFrequency})
                        </span>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() => {
                          haptic.tap()
                          deleteSavedSearch(s.id)
                        }}
                        aria-label={`Remove ${s.name}`}
                        title="Remove alert"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-red-50/70 text-[#d9435f] transition-colors hover:bg-red-100/80"
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M3 6h18" />
                          <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        </svg>
                      </motion.button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {activeSection === 'security' && (
          <section className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-foreground">Security & data controls</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Protect your account with an authenticator app and export or remove your data anytime.
              </p>
            </div>

            <div className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                      Two-factor authentication (2FA)
                    </p>
                    {user.mfaEnabled && (
                      <span className="rounded-full bg-[#EAF4FF] px-2 py-0.5 text-[10px] font-medium text-[#1f74d1]">
                        Authenticator app
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Adds a 6-digit authenticator code when signing in or managing sensitive transactions.
                  </p>
                </div>
                <ToggleSwitch
                  checked={user.mfaEnabled}
                  label="Two-factor authentication"
                  onChange={handleMfaToggle}
                />
              </div>

              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Password reset</p>
                  <p className="text-xs text-muted-foreground">
                    Send a reset link to {user.email}.
                  </p>
                </div>
                <Link
                  href="/forgot-password"
                  onClick={() => haptic.tap()}
                  title="Reset password"
                  aria-label="Reset password"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-foreground/75 ring-1 ring-black/[0.09] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1] hover:ring-[#62B2FE]/45"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <circle cx="7.5" cy="15.5" r="5.5" />
                    <path d="m21 2-9.6 9.6" />
                    <path d="m15.5 7.5 3 3L22 7l-3-3" />
                  </svg>
                </Link>
              </div>

              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Export your data</p>
                  <p className="text-xs text-muted-foreground">
                    Download a JSON archive of your profile, saved homes, notes, tours, and offers.
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={handleExportData}
                  title={exportDone ? 'Downloaded' : 'Download JSON export'}
                  aria-label="Download JSON data export"
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                    exportDone
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                      : 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]',
                  )}
                >
                  {exportDone ? (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  )}
                </motion.button>
              </div>

              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Page walkthrough hints</p>
                  <p className="text-xs text-muted-foreground">
                    Replay the first-visit tips shown when exploring each workspace page.
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    haptic.success()
                    resetAllCoachmarks()
                    setHintsReset(true)
                    window.setTimeout(() => setHintsReset(false), 2200)
                  }}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                    hintsReset
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                      : 'bg-white text-foreground/80 ring-1 ring-black/[0.09] hover:border-[#62B2FE]/50 hover:text-[#1f74d1]',
                  )}
                >
                  {hintsReset ? 'Reset ✓' : 'Replay hints'}
                </motion.button>
              </div>

              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Sign out</p>
                  <p className="text-xs text-muted-foreground">
                    End your active session on this browser.
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={async () => {
                    haptic.tap()
                    await logout()
                    router.push('/login')
                  }}
                  className="rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-foreground/80 ring-1 ring-black/[0.09] hover:bg-red-50/70 hover:text-[#d9435f]"
                >
                  Sign out
                </motion.button>
              </div>

              <div className="flex items-center justify-between gap-4 py-5">
                <div>
                  <p className="text-sm font-medium text-foreground">Delete account</p>
                  <p className="text-xs text-muted-foreground">
                    Permanently delete your account & remove personal data.
                  </p>
                </div>
                <motion.button
                  type="button"
                  disabled={deletingAccount}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    haptic.tap()
                    setDeleteConfirmOpen(true)
                  }}
                  title="Delete account"
                  aria-label="Delete account"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50/85 text-[#d9435f] ring-1 ring-red-200/70 transition-colors hover:bg-red-100/80 disabled:opacity-50"
                >
                  {deletingAccount ? (
                    <Spinner className="h-3.5 w-3.5 text-[#d9435f]" />
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M3 6h18" />
                      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    </svg>
                  )}
                </motion.button>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* 3-Step 2FA Authenticator Setup Modal */}
      <AnimatePresence>
        {mfaSetupOpen && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mfa-modal-title"
          >
            <motion.button
              type="button"
              aria-label="Close 2FA setup"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMfaSetupOpen(false)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-[0_28px_70px_-34px_rgba(16,40,70,0.35)]"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#1f74d1]">
                    Step {mfaStep} of 3
                  </p>
                  <h2 id="mfa-modal-title" className="mt-0.5 text-base font-semibold text-foreground">
                    {mfaStep === 1 && 'Connect your authenticator app'}
                    {mfaStep === 2 && 'Verify 6-digit code'}
                    {mfaStep === 3 && 'Save your recovery codes'}
                  </h2>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setMfaSetupOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-black/[0.04] hover:text-foreground"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </motion.button>
              </div>

              {mfaStep === 1 && (
                <div className="mt-5 space-y-5">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Scan this QR code with Google Authenticator, Apple Passwords, Authy, or 1Password — or copy the setup key below.
                  </p>

                  <div className="flex justify-center">
                    <AuthenticatorQrGraphic />
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#fafaf8] px-3.5 py-2.5 ring-1 ring-black/[0.07]">
                    <code className="font-mono text-xs font-medium tracking-wider text-foreground">
                      {mfaSecret}
                    </code>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        void navigator.clipboard?.writeText(mfaSecret).catch(() => {})
                        haptic.success()
                        setSecretCopied(true)
                        window.setTimeout(() => setSecretCopied(false), 1800)
                      }}
                      title={secretCopied ? 'Copied' : 'Copy setup key'}
                      aria-label="Copy setup key"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#1f74d1] hover:bg-[#EAF4FF]"
                    >
                      {secretCopied ? (
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <rect x="9" y="9" width="13" height="13" rx="2" />
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                      )}
                    </motion.button>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setMfaSetupOpen(false)}
                      className="rounded-full bg-black/[0.04] px-4 py-2 text-xs font-medium text-foreground/80 hover:bg-black/[0.08]"
                    >
                      Cancel
                    </motion.button>
                    <motion.button
                      type="button"
                      whileHover={{ y: -1, scale: 1.01 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        haptic.step()
                        setMfaStep(2)
                        window.setTimeout(() => otpRefs.current[0]?.focus(), 100)
                      }}
                      className="rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white shadow-[0_8px_20px_-10px_rgba(31,116,209,0.7)] hover:bg-[#1965ba]"
                    >
                      Continue →
                    </motion.button>
                  </div>
                </div>
              )}

              {mfaStep === 2 && (
                <form onSubmit={handleVerifyMfaCode} className="mt-5 space-y-5">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Enter the 6-digit code shown in your authenticator app to confirm setup.
                  </p>

                  <div className="flex justify-between gap-2">
                    {otpDigits.map((digit, i) => (
                      <input
                        key={i}
                        ref={(el) => {
                          otpRefs.current[i] = el
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={digit}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Backspace' && !digit && i > 0) {
                            otpRefs.current[i - 1]?.focus()
                          }
                        }}
                        className="h-12 w-full rounded-xl border border-black/[0.1] bg-[#fafaf8] text-center font-mono text-base font-semibold text-foreground outline-none focus:border-[#62B2FE] focus:bg-white"
                      />
                    ))}
                  </div>

                  {otpError && <p className="text-xs text-[#d9435f]">{otpError}</p>}

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setMfaStep(1)}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      ← Back
                    </button>
                    <motion.button
                      type="submit"
                      disabled={otpVerifying}
                      whileHover={{ y: -1, scale: 1.01 }}
                      whileTap={{ scale: 0.96 }}
                      className="inline-flex min-w-[120px] items-center justify-center rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white shadow-[0_8px_20px_-10px_rgba(31,116,209,0.7)] hover:bg-[#1965ba] disabled:opacity-50"
                    >
                      {otpVerifying ? <Spinner className="h-3.5 w-3.5 text-white" /> : 'Verify code'}
                    </motion.button>
                  </div>
                </form>
              )}

              {mfaStep === 3 && (
                <div className="mt-5 space-y-5">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    2FA is now active. Store these single-use backup codes in case you lose access to your device.
                  </p>

                  <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#fafaf8] p-3.5 ring-1 ring-black/[0.06]">
                    {recoveryCodes.map((code) => (
                      <code
                        key={code}
                        className="rounded-lg bg-white px-2.5 py-1.5 text-center font-mono text-xs font-medium text-foreground ring-1 ring-black/[0.05]"
                      >
                        {code}
                      </code>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() => {
                          void navigator.clipboard?.writeText(recoveryCodes.join('\n')).catch(() => {})
                          haptic.success()
                          setCodesCopied(true)
                          window.setTimeout(() => setCodesCopied(false), 1800)
                        }}
                        title={codesCopied ? 'Copied' : 'Copy all codes'}
                        aria-label="Copy all recovery codes"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF4FF] text-[#1f74d1]"
                      >
                        {codesCopied ? (
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <rect x="9" y="9" width="13" height="13" rx="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        )}
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={handleDownloadRecoveryCodes}
                        title="Download recovery codes (.txt)"
                        aria-label="Download recovery codes"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF4FF] text-[#1f74d1]"
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                      </motion.button>
                    </div>

                    <motion.button
                      type="button"
                      whileHover={{ y: -1, scale: 1.01 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        haptic.success()
                        setMfaSetupOpen(false)
                      }}
                      className="rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white shadow-[0_8px_20px_-10px_rgba(31,116,209,0.7)] hover:bg-[#1965ba]"
                    >
                      Done
                    </motion.button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Phone SMS OTP Verification Modal */}
      <AnimatePresence>
        {phoneModalOpen && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Verify phone number"
          >
            <motion.button
              type="button"
              aria-label="Close"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPhoneModalOpen(false)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#1f74d1]">
                {phoneStep === 'enter' ? 'Step 1 of 2' : 'Step 2 of 2'}
              </p>
              <h3 className="mt-0.5 text-base font-semibold text-foreground">
                {phoneStep === 'enter' ? 'Verify your phone number' : 'Enter 6-digit SMS code'}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {phoneStep === 'enter'
                  ? 'We’ll send a one-time SMS code. Once verified, your phone number locks permanently to protect your account.'
                  : `Enter the 6-digit code sent to ${phoneDraft.trim()}.`}
              </p>

              {phoneStep === 'enter' ? (
                <form onSubmit={handleSendPhoneOtp} className="mt-5 space-y-4">
                  <label className="block">
                    <span className="text-xs font-medium text-foreground/80">Phone number</span>
                    <input
                      type="tel"
                      autoFocus
                      required
                      value={phoneDraft}
                      onChange={(e) => setPhoneDraft(e.target.value)}
                      placeholder="+234 803 000 0000 or +1 503 555 0148"
                      className="mt-1.5 w-full rounded-xl border border-black/[0.1] bg-[#fafaf8] px-3.5 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] focus:bg-white sm:text-sm"
                    />
                  </label>
                  {phoneError && <p className="text-xs text-[#d9435f]">{phoneError}</p>}
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPhoneModalOpen(false)}
                      className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={phoneBusy}
                      className="inline-flex min-w-[120px] items-center justify-center rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white hover:bg-[#1965ba] disabled:opacity-50"
                    >
                      {phoneBusy ? <Spinner className="h-3.5 w-3.5 text-white" /> : 'Send SMS code'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneOtp} className="mt-5 space-y-4">
                  <label className="block">
                    <span className="text-xs font-medium text-foreground/80">6-digit code</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      maxLength={6}
                      required
                      value={phoneCode}
                      onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="482916"
                      className="mt-1.5 w-full rounded-xl border border-black/[0.1] bg-[#fafaf8] px-3.5 py-2.5 text-center font-mono text-base font-semibold tracking-[0.25em] text-foreground outline-none focus:border-[#62B2FE] focus:bg-white"
                    />
                  </label>
                  {IS_API_MOCKING && (
                    <p className="rounded-xl bg-[#fafaf8] px-3 py-2 text-[11px] text-muted-foreground ring-1 ring-black/[0.05]">
                      Preview mode: enter <span className="font-semibold text-foreground">482916</span> to verify.
                    </p>
                  )}
                  {phoneError && <p className="text-xs text-[#d9435f]">{phoneError}</p>}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPhoneStep('enter')
                        setPhoneError(null)
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      ← Edit number
                    </button>
                    <button
                      type="submit"
                      disabled={phoneBusy}
                      className="inline-flex min-w-[120px] items-center justify-center rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white hover:bg-[#1965ba] disabled:opacity-50"
                    >
                      {phoneBusy ? <Spinner className="h-3.5 w-3.5 text-white" /> : 'Verify & lock'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Layer 2 Identity (KYC) Submission Modal */}
      <AnimatePresence>
        {kycModalOpen && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Identity verification"
          >
            <motion.button
              type="button"
              aria-label="Close"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setKycModalOpen(false)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.form
              onSubmit={handleSubmitKyc}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative z-10 w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#1f74d1]">
                Layer 2 Identity Check
              </p>
              <h3 className="mt-0.5 text-base font-semibold text-foreground">
                Verify government identity
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Processed via our licensed identity partner. Once verified, your legal full name locks to match your ID.
              </p>

              <div className="mt-4 space-y-3.5">
                <div>
                  <span className="text-xs font-medium text-foreground/80">Document type</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'nin', label: 'NIN' },
                        { id: 'passport', label: 'Passport' },
                        { id: 'drivers_license', label: 'Driver’s ID' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          haptic.tap()
                          setKycIdType(opt.id)
                        }}
                        className={cn(
                          'rounded-xl py-2 text-xs font-medium transition-colors',
                          kycIdType === opt.id
                            ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                            : 'bg-[#fafaf8] text-muted-foreground ring-1 ring-black/[0.07]',
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-foreground/80">Legal full name on ID</span>
                  <input
                    type="text"
                    required
                    value={kycLegalName}
                    onChange={(e) => setKycLegalName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-black/[0.1] bg-[#fafaf8] px-3.5 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] focus:bg-white sm:text-sm"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-foreground/80">
                    {kycIdType === 'nin'
                      ? '11-digit NIN'
                      : kycIdType === 'passport'
                        ? 'Passport number'
                        : 'License number'}
                  </span>
                  <input
                    type="text"
                    required
                    value={kycIdNumber}
                    onChange={(e) => setKycIdNumber(e.target.value)}
                    placeholder={kycIdType === 'nin' ? 'e.g. 29481037562' : 'e.g. A09482716'}
                    className="mt-1.5 w-full rounded-xl border border-black/[0.1] bg-[#fafaf8] px-3.5 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] focus:bg-white sm:text-sm"
                  />
                </label>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.14] bg-[#fafaf8] px-4 py-4 text-center transition-colors hover:border-[#62B2FE]">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#1f74d1]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  <span className="mt-1 text-xs font-medium text-foreground">
                    {kycFileName || 'Attach government ID image or PDF'}
                  </span>
                  <span className="mt-0.5 text-[11px] text-muted-foreground">
                    JPG, PNG, WEBP, or PDF (max 10 MB)
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      setKycError(null)
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      if (!f) return
                      if (f.size > 10 * 1024 * 1024) {
                        haptic.error()
                        setKycError('ID document must be 10 MB or smaller.')
                        return
                      }
                      haptic.tap()
                      setKycFileName(f.name)
                    }}
                  />
                </label>
              </div>

              {kycError && <p className="mt-3 text-xs text-[#d9435f]">{kycError}</p>}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setKycModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={kycBusy}
                  className="inline-flex min-w-[140px] items-center justify-center rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white hover:bg-[#1965ba] disabled:opacity-50"
                >
                  {kycBusy ? <Spinner className="h-3.5 w-3.5 text-white" /> : 'Submit for check'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Disable 2FA */}
      <ConfirmModal
        open={mfaDisableConfirm}
        title="Disable two-factor authentication?"
        description="Your account will rely on your password alone when signing in or managing offers, listings, and documents."
        confirmLabel="Disable 2FA"
        tone="destructive"
        onCancel={() => setMfaDisableConfirm(false)}
        onConfirm={async () => {
          setMfaDisableConfirm(false)
          try {
            const res = await apiFetch<{ ok: boolean; user?: UserProfile }>('/api/auth/2fa/disable', {
              method: 'POST',
            })
            if (res.user) {
              await applyAuthSession(res.user)
            } else {
              updateUser({ mfaEnabled: false })
            }
          } catch {
            updateUser({ mfaEnabled: false })
          }
        }}
      />

      {/* Confirm Cancel Auto-Renewal (keeps Plus active until period ends) */}
      <ConfirmModal
        open={downgradeConfirmOpen}
        title="Cancel Plus auto-renewal?"
        description={`You’ll keep full Plus access until ${user.subscription?.renewsAt ?? 'the end of your current billing period'}. After that, your account reverts to Free automatically with no further charges.`}
        confirmLabel="Cancel renewal"
        tone="destructive"
        onCancel={() => setDowngradeConfirmOpen(false)}
        onConfirm={() => {
          updateUser({
            subscription: {
              ...(user.subscription ?? { plan: 'plus', billing: 'yearly', status: 'active' }),
              cancelAtPeriodEnd: true,
            },
          })
          setDowngradeConfirmOpen(false)
        }}
      />

      {/* Confirm Delete Account */}
      <ConfirmModal
        open={deleteConfirmOpen}
        title="Permanently delete your account?"
        description="Your account, saved homes, and search alerts will be deleted immediately and your session will sign out."
        confirmLabel="Delete account"
        tone="destructive"
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={async () => {
          setDeleteConfirmOpen(false)
          setDeletingAccount(true)
          try {
            await deleteAccount()
            router.push('/')
          } catch {
            setDeletingAccount(false)
          }
        }}
      />
    </>
  )
}

export default function AccountPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AccountContent />
    </Suspense>
  )
}
