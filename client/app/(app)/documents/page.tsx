'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { ConfirmModal } from '@/components/ui/confirm-modal'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { PlusInlinePrompt } from '@/components/ui/plus-inline-prompt'
import { Spinner } from '@/components/ui/spinner'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { getPlanLimits } from '@/lib/entitlements'
import { getListingHref, getOfferHref } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { DocumentItem, ESignStatus } from '@/lib/data/types'
import { cn } from '@/lib/utils'

const CATEGORIES: DocumentItem['category'][] = [
  'Offer / Contract',
  'Rental Application',
  'Disclosure',
  'Identity / Proof',
  'Tour Notes',
]

const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.docx']
const MAX_BYTES = 15 * 1024 * 1024

const ESIGN_META: Record<ESignStatus, { label: string; cls: string }> = {
  not_requested: { label: 'No e-sign requested', cls: 'bg-black/[0.04] text-muted-foreground' },
  sent: { label: 'E-sign sent', cls: 'bg-[#EAF4FF] text-[#1f74d1]' },
  viewed: { label: 'Viewed by party', cls: 'bg-amber-50 text-amber-800' },
  signed: { label: 'E-signed', cls: 'bg-emerald-50 text-emerald-700' },
}

const SPRING = { type: 'spring' as const, stiffness: 460, damping: 28 }

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function downloadDocumentFile(doc: DocumentItem, propertyAddress?: string) {
  if (doc.fileUrl) {
    const a = document.createElement('a')
    a.href = doc.fileUrl
    a.download = doc.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    return
  }
  const summary = [
    `HOUSEIWANT Document Record`,
    `Title: ${doc.title}`,
    `File: ${doc.fileName} (${doc.fileSize})`,
    `Category: ${doc.category}`,
    `Property: ${propertyAddress ?? 'General / Account'}`,
    `Version: v${doc.version}`,
    `Uploaded by: ${doc.uploadedBy} (${doc.uploadedAt})`,
    `E-signature status: ${doc.eSignStatus}${doc.signedBy ? ` by ${doc.signedBy} (${doc.signedAt})` : ''}`,
    `Access: ${doc.partyOnly ? 'Transaction parties only' : 'Private to your account'}`,
    `Retention: ${doc.retentionNotice}`,
  ].join('\n')

  const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = doc.fileName.replace(/\.[^.]+$/, '') + '-record.txt'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function DocumentsContent() {
  const searchParams = useSearchParams()
  const {
    user,
    listings,
    transactions,
    documents,
    addDocument,
    requestESignature,
    signDocument,
    deleteDocument,
  } = useHouseIWant()

  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentItem['category']>('all')
  const [propertyFilter, setPropertyFilter] = useState<string>(
    () => searchParams.get('listingId') || 'all',
  )
  const [uploadOpen, setUploadOpen] = useState(false)
  const [previewDocId, setPreviewDocId] = useState<string | null>(
    () => searchParams.get('doc') || null,
  )
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<DocumentItem | null>(null)
  const [pendingESign, setPendingESign] = useState<DocumentItem | null>(null)
  const [plusPrompt, setPlusPrompt] = useState<{ title: string; description: string } | null>(null)

  const currency = user.currency ?? 'USD'
  const limits = getPlanLimits(user)
  const atDocLimit = documents.length >= limits.maxDocuments

  // Upload form state
  const fileRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<DocumentItem['category']>('Offer / Contract')
  const [listingId, setListingId] = useState<string>(
    () => searchParams.get('listingId') || listings[0]?.id || '',
  )
  const [transactionId, setTransactionId] = useState<string>(
    () => searchParams.get('transactionId') || '',
  )
  const [partyOnly, setPartyOnly] = useState(true)
  const [selectedFile, setSelectedFile] = useState<{
    name: string
    size: string
    fileUrl?: string
  } | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const previewDoc = useMemo(
    () => (previewDocId ? documents.find((d) => d.id === previewDocId) ?? null : null),
    [documents, previewDocId],
  )

  useEffect(() => {
    const docParam = searchParams.get('doc')
    if (docParam) setPreviewDocId(docParam)
    const listingParam = searchParams.get('listingId')
    if (listingParam) {
      setPropertyFilter(listingParam)
      setListingId(listingParam)
    }
    const txParam = searchParams.get('transactionId')
    if (txParam) setTransactionId(txParam)
  }, [searchParams])

  // Auto-mark 'sent' document as 'viewed' when opened in Document Viewer
  useEffect(() => {
    if (previewDoc && previewDoc.eSignStatus === 'sent') {
      signDocument(previewDoc.id, 'viewed')
    }
  }, [previewDoc, signDocument])

  useEffect(() => {
    if (!uploadOpen && !previewDocId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUploadOpen(false)
        setPreviewDocId(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [uploadOpen, previewDocId])

  const referencedListings = useMemo(() => {
    const ids = new Set(documents.map((d) => d.listingId).filter(Boolean) as string[])
    return listings.filter((l) => ids.has(l.id))
  }, [documents, listings])

  const filteredDocs = useMemo(() => {
    return documents.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false
      if (propertyFilter !== 'all' && d.listingId !== propertyFilter) return false
      return true
    })
  }, [documents, categoryFilter, propertyFilter])

  const handleFileChange = (file?: File) => {
    setFileError(null)
    if (!file) return
    const lower = file.name.toLowerCase()
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
    if (!validExt) {
      haptic.error()
      setFileError('Supported formats: PDF, PNG, JPG, or DOCX.')
      return
    }
    if (file.size > MAX_BYTES) {
      haptic.error()
      setFileError('File exceeds the 15 MB limit.')
      return
    }
    haptic.tap()
    const sizeLabel = formatBytes(file.size)
    // Keep inline dataURL preview for compact files (<= 1.5 MB)
    if (file.size <= 1.5 * 1024 * 1024) {
      const reader = new FileReader()
      reader.onload = () => {
        setSelectedFile({
          name: file.name,
          size: sizeLabel,
          fileUrl: typeof reader.result === 'string' ? reader.result : undefined,
        })
      }
      reader.readAsDataURL(file)
    } else {
      setSelectedFile({ name: file.name, size: sizeLabel, fileUrl: URL.createObjectURL(file) })
    }
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '))
    }
  }

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !selectedFile) {
      haptic.error()
      setFileError('Choose a supported file and add a short title.')
      return
    }
    haptic.step()
    setUploading(true)
    await new Promise((res) => window.setTimeout(res, 240))
    addDocument({
      title: title.trim(),
      category,
      listingId: listingId || undefined,
      transactionId: transactionId || undefined,
      fileName: selectedFile.name,
      fileSize: selectedFile.size,
      fileUrl: selectedFile.fileUrl,
      uploadedBy: user.name,
      eSignStatus: 'not_requested',
      partyOnly,
      retentionNotice: partyOnly
        ? 'Shared only with verified transaction parties · Retained 24 months.'
        : 'Private to your account until shared.',
    })
    setUploading(false)
    haptic.success()
    setTitle('')
    setSelectedFile(null)
    setFileError(null)
    setUploadOpen(false)
  }

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.06] pb-6">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Document Centre
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Store disclosures, IDs, rental packets, and agreements securely — always optional for direct deals.
          </p>
        </div>

        <div data-tour="upload-doc">
          <LiquidMetalButton
            variant="accent"
            onClick={() => {
              haptic.tap()
              if (atDocLimit) {
                setPlusPrompt({
                  title: `Document vault limit reached (${limits.maxDocuments} on Free)`,
                  description:
                    'Free includes up to 3 stored transaction files. Upgrade to Plus for unlimited document storage and e-signature requests.',
                })
                return
              }
              setUploadOpen(true)
            }}
          >
            Upload document
          </LiquidMetalButton>
        </div>
      </div>

      {plusPrompt && (
        <PlusInlinePrompt
          className="mt-4"
          title={plusPrompt.title}
          description={plusPrompt.description}
          currency={currency}
          onDismiss={() => setPlusPrompt(null)}
        />
      )}

      {/* Filters: Property + Category */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              haptic.tap()
              setCategoryFilter('all')
            }}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
              categoryFilter === 'all'
                ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                : 'bg-white/80 text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
            )}
          >
            All ({documents.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                haptic.tap()
                setCategoryFilter(cat)
              }}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                categoryFilter === cat
                  ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                  : 'bg-white/80 text-foreground/70 ring-1 ring-black/[0.07] hover:text-foreground',
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {referencedListings.length > 0 && (
          <select
            value={propertyFilter}
            onChange={(e) => {
              haptic.tap()
              setPropertyFilter(e.target.value)
            }}
            aria-label="Filter documents by property"
            className="rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 text-base text-foreground/80 outline-none focus:border-[#62B2FE] sm:text-xs"
          >
            <option value="all">All properties</option>
            {referencedListings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.address}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Documents grid — balanced 2-column frameless layout on desktop */}
      {filteredDocs.length === 0 ? (
        <section className="py-20 text-center">
          <p className="font-serif text-3xl text-foreground/85">No documents in this view</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Upload disclosures, proof of funds, tenancy drafts, or identity documents when needed.
          </p>
          <div className="mt-6 flex justify-center">
            <LiquidMetalButton
              onClick={() => {
                haptic.tap()
                setUploadOpen(true)
              }}
            >
              Upload a document
            </LiquidMetalButton>
          </div>
        </section>
      ) : (
        <section className="mt-7 grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-2">
          {filteredDocs.map((doc) => {
            const listing = doc.listingId ? listings.find((l) => l.id === doc.listingId) : null
            const esign = ESIGN_META[doc.eSignStatus]
            const isCopied = copiedId === doc.id

            return (
              <article
                key={doc.id}
                className="flex flex-col justify-between border-t border-black/[0.08] pt-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF4FF] text-[#1f74d1]">
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
                          <path d="M14 3v5h5M9 13h6M9 17h4" />
                        </svg>
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-sm font-semibold text-foreground">
                            {doc.title}
                          </h2>
                          <span className="rounded-full bg-black/[0.04] px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            v{doc.version}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {doc.fileName} · {doc.fileSize} · {doc.category}
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                        esign.cls,
                      )}
                    >
                      {esign.label}
                    </span>
                  </div>

                  {/* Metadata row */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      By <strong className="font-medium text-foreground/85">{doc.uploadedBy}</strong> ·{' '}
                      {doc.uploadedAt}
                    </span>
                    {listing && (
                      <Link
                        href={getListingHref(listing.id, { status: listing.status })}
                        onClick={() => haptic.tap()}
                        className="link-fill font-medium text-[#1f74d1]"
                      >
                        {listing.address}
                      </Link>
                    )}
                    {doc.transactionId && (
                      <Link
                        href={getOfferHref(doc.transactionId)}
                        onClick={() => haptic.tap()}
                        className="link-fill font-medium text-[#1f74d1]"
                      >
                        Linked deal →
                      </Link>
                    )}
                    <span className="inline-flex items-center gap-1" title="Access control">
                      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <rect x="3" y="11" width="18" height="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      {doc.partyOnly ? 'Party-only' : 'Private'}
                    </span>
                  </div>
                </div>

                {/* Action strip + retention notice */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        haptic.tap()
                        setPreviewDocId(doc.id)
                      }}
                      className="rounded-full bg-white px-3 py-1 text-xs font-medium text-foreground/80 ring-1 ring-black/[0.09] transition-colors hover:border-[#62B2FE]/50 hover:text-[#1f74d1]"
                    >
                      {doc.eSignStatus === 'sent' || doc.eSignStatus === 'viewed'
                        ? 'Review & sign'
                        : 'Preview'}
                    </motion.button>

                    {doc.eSignStatus === 'not_requested' && (
                      <motion.button
                        type="button"
                        whileHover={{ y: -1, scale: 1.01 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING}
                        onClick={() => {
                          haptic.tap()
                          if (!limits.allowESign) {
                            setPlusPrompt({
                              title: 'E-signature requests unlock with Plus',
                              description:
                                'Manual file sharing stays free forever. Upgrade to Plus to send one-click e-signature requests and track signing status.',
                            })
                            return
                          }
                          setPendingESign(doc)
                        }}
                        className="rounded-full bg-[#EAF4FF] px-3 py-1 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/35 transition-colors hover:bg-[#dceeff]"
                      >
                        Request e-sign{!limits.allowESign ? ' ✦' : ''}
                      </motion.button>
                    )}
                    <span className="text-[11px] text-muted-foreground">{doc.retentionNotice}</span>
                  </div>

                  {/* Icon-only utility actions: Download, Copy link, Delete */}
                  <div className="flex items-center gap-1">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        haptic.tap()
                        downloadDocumentFile(doc, listing?.address)
                      }}
                      title="Download document"
                      aria-label={`Download ${doc.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        const url =
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/documents?doc=${encodeURIComponent(doc.id)}`
                            : `https://houseiwant.com/documents?doc=${encodeURIComponent(doc.id)}`
                        void navigator.clipboard?.writeText(url).catch(() => {})
                        haptic.success()
                        setCopiedId(doc.id)
                        window.setTimeout(() => setCopiedId(null), 1800)
                      }}
                      title={isCopied ? 'Link copied' : 'Copy reference link'}
                      aria-label={isCopied ? 'Link copied' : `Copy link for ${doc.title}`}
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-full transition-colors',
                        isCopied
                          ? 'bg-[#EAF4FF] text-[#1f74d1]'
                          : 'text-foreground/70 hover:bg-[#EAF4FF] hover:text-[#1f74d1]',
                      )}
                    >
                      {isCopied ? (
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
                          <polyline points="16 6 12 2 8 6" />
                          <line x1="12" y1="2" x2="12" y2="15" />
                        </svg>
                      )}
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        haptic.tap()
                        setPendingDelete(doc)
                      }}
                      title="Delete document"
                      aria-label={`Delete ${doc.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-red-50/70 text-[#d9435f] transition-colors hover:bg-red-100/80"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M3 6h18" />
                        <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      </svg>
                    </motion.button>
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      )}

      {/* Layer 3 Legal Execution Boundary Notice */}
      <p className="mt-12 border-t border-black/[0.06] pt-5 text-[11px] leading-relaxed text-muted-foreground">
        HOUSEIWANT coordinates document exchange and connected e-signature status updates. It does not replace wet-ink execution, notarisation, title verification (such as C of O / Deed of Assignment), or legal recording where required by local law.
      </p>

      {/* Upload Document Modal */}
      <AnimatePresence>
        {uploadOpen && (
          <div
            className="fixed inset-0 z-[85] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-doc-title"
          >
            <motion.button
              type="button"
              aria-label="Close upload modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setUploadOpen(false)}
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
                <h2 id="upload-doc-title" className="text-base font-semibold text-foreground">
                  Upload document
                </h2>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    haptic.tap()
                    setUploadOpen(false)
                  }}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-black/[0.04] hover:text-foreground"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </motion.button>
              </div>

              <form onSubmit={handleUploadSubmit} className="mt-5 space-y-4">
                {/* Icon-first file upload dropzone */}
                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.docx"
                    className="hidden"
                    onChange={(e) => {
                      handleFileChange(e.target.files?.[0])
                      e.target.value = ''
                    }}
                  />
                  {selectedFile ? (
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#EAF4FF]/65 px-4 py-3 ring-1 ring-[#62B2FE]/40">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#1f74d1]">
                          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
                            <path d="M14 3v5h5" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-foreground">
                            {selectedFile.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">{selectedFile.size}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          haptic.tap()
                          setSelectedFile(null)
                        }}
                        aria-label="Remove selected file"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-white hover:text-[#d9435f]"
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                          <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                      </button>
                    </div>
                  ) : (
                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      transition={SPRING}
                      onClick={() => fileRef.current?.click()}
                      aria-label="Select file to upload"
                      title="Select file (PDF, PNG, JPG, DOCX)"
                      className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#62B2FE]/60 bg-[#EAF4FF]/30 py-7 transition-colors hover:bg-[#EAF4FF]/60"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#1f74d1] shadow-sm ring-1 ring-[#62B2FE]/25">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                      </span>
                      <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
                        PDF · PNG · JPG · DOCX (max 15 MB)
                      </span>
                    </motion.button>
                  )}
                  {fileError && <p className="mt-1.5 text-[11px] text-[#d9435f]">{fileError}</p>}
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground/80">Document title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Tenancy Agreement or Proof of ID"
                    className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-[#fafaf8] px-3.5 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] focus:bg-white sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-medium text-foreground/80">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as DocumentItem['category'])}
                      className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-[#fafaf8] px-3 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] focus:bg-white sm:text-sm"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-foreground/80">Property</label>
                    <select
                      value={listingId}
                      onChange={(e) => setListingId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-[#fafaf8] px-3 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] focus:bg-white sm:text-sm"
                    >
                      <option value="">General / Personal</option>
                      {listings.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.address}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {transactions.length > 0 && (
                  <div>
                    <label className="text-xs font-medium text-foreground/80">
                      Link to offer / application{' '}
                      <span className="font-normal text-muted-foreground">(optional)</span>
                    </label>
                    <select
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-black/[0.09] bg-[#fafaf8] px-3 py-2.5 text-base text-foreground outline-none focus:border-[#62B2FE] focus:bg-white sm:text-sm"
                    >
                      <option value="">Not linked to a specific deal</option>
                      {transactions.map((tx) => {
                        const txListing = listings.find((l) => l.id === tx.listingId)
                        return (
                          <option key={tx.id} value={tx.id}>
                            {txListing?.address ?? tx.counterpartyName} ({tx.kind.replace('_', ' ')})
                          </option>
                        )
                      })}
                    </select>
                  </div>
                )}

                <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={partyOnly}
                    onChange={(e) => setPartyOnly(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#1f74d1]"
                  />
                  Restrict access to verified transaction parties only
                </label>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setUploadOpen(false)}
                    className="rounded-full bg-black/[0.04] px-4 py-2 text-xs font-medium text-foreground/80 hover:bg-black/[0.08]"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    type="submit"
                    disabled={uploading}
                    whileHover={{ y: -1, scale: 1.015 }}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING}
                    className="inline-flex min-w-[130px] items-center justify-center rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white shadow-[0_10px_24px_-12px_rgba(31,116,209,0.75)] hover:bg-[#1965ba] disabled:opacity-50"
                  >
                    {uploading ? <Spinner className="h-3.5 w-3.5 text-white" /> : 'Save document'}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Document Viewer & Closed-Loop E-Signature Modal */}
      <AnimatePresence>
        {previewDoc && (
          <div
            className="fixed inset-0 z-[88] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Preview ${previewDoc.title}`}
          >
            <motion.button
              type="button"
              aria-label="Close document viewer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewDocId(null)}
              className="fixed inset-0 bg-foreground/25 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative z-10 w-full max-w-lg rounded-3xl border border-black/[0.08] bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={cn(
                      'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                      ESIGN_META[previewDoc.eSignStatus].cls,
                    )}
                  >
                    {ESIGN_META[previewDoc.eSignStatus].label}
                  </span>
                  <h3 className="mt-2 text-lg font-medium text-foreground">{previewDoc.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {previewDoc.fileName} · {previewDoc.fileSize} · v{previewDoc.version}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewDocId(null)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-black/[0.04]"
                >
                  ×
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-black/[0.07] bg-[#fafaf8] p-4 text-xs leading-relaxed text-muted-foreground">
                {previewDoc.fileUrl && previewDoc.fileUrl.startsWith('data:image/') ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewDoc.fileUrl}
                    alt={previewDoc.title}
                    className="max-h-64 w-full rounded-xl object-contain"
                  />
                ) : (
                  <>
                    <p className="font-medium text-foreground">Verified Document Record</p>
                    <p className="mt-1.5">
                      Category: <span className="text-foreground">{previewDoc.category}</span>
                    </p>
                    <p>
                      Uploaded by <span className="text-foreground">{previewDoc.uploadedBy}</span> (
                      {previewDoc.uploadedAt})
                    </p>
                    {previewDoc.signedBy && (
                      <p className="mt-1 font-medium text-emerald-700">
                        Digitally signed by {previewDoc.signedBy} ({previewDoc.signedAt})
                      </p>
                    )}
                    <p className="mt-2 text-[11px]">{previewDoc.retentionNotice}</p>
                  </>
                )}
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                Layer 2 e-signature status is coordinated for convenience and does not replace wet-ink notarisation or statutory land registry execution where required.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    const linked = listings.find((l) => l.id === previewDoc.listingId)
                    downloadDocumentFile(previewDoc, linked?.address)
                  }}
                  className="rounded-full bg-white px-4 py-2 text-xs font-medium text-foreground ring-1 ring-black/[0.09] hover:text-[#1f74d1]"
                >
                  Download file
                </button>

                <div className="flex items-center gap-2">
                  {previewDoc.eSignStatus === 'not_requested' && (
                    <button
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        requestESignature(previewDoc.id)
                      }}
                      className="rounded-full bg-[#EAF4FF] px-4 py-2 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40"
                    >
                      Request e-sign
                    </button>
                  )}
                  {(previewDoc.eSignStatus === 'sent' || previewDoc.eSignStatus === 'viewed') && (
                    <button
                      type="button"
                      onClick={() => {
                        haptic.success()
                        signDocument(previewDoc.id, 'signed')
                      }}
                      className="rounded-full bg-[#1f74d1] px-5 py-2 text-xs font-medium text-white shadow-sm hover:bg-[#1965ba]"
                    >
                      Sign document ✓
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewDocId(null)}
                    className="rounded-full bg-black/[0.05] px-4 py-2 text-xs font-medium text-foreground/80"
                  >
                    Done
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm E-Sign Request */}
      <ConfirmModal
        open={Boolean(pendingESign)}
        title="Request e-signature?"
        description={`Send “${pendingESign?.title ?? ''}” to the transaction counterparty for electronic signature via connected e-sign partner.`}
        confirmLabel="Send e-sign request"
        tone="default"
        onCancel={() => setPendingESign(null)}
        onConfirm={() => {
          if (pendingESign) requestESignature(pendingESign.id)
          setPendingESign(null)
        }}
      />

      {/* Confirm Delete Document */}
      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={`Delete “${pendingDelete?.title ?? ''}”?`}
        description="This removes the document from your Document Centre permanently."
        confirmLabel="Delete document"
        tone="destructive"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteDocument(pendingDelete.id)
          setPendingDelete(null)
        }}
      />
    </>
  )
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DocumentsContent />
    </Suspense>
  )
}
