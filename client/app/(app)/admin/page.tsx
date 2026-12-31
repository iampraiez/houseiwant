'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import { ConfirmModal } from '@/components/ui/confirm-modal'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { apiFetch } from '@/lib/api/client'
import { useApiQuery } from '@/lib/api/use-query'
import { useHouseIWant } from '@/lib/store/houseiwant-store'
import { formatListingPrice } from '@/lib/format'
import { haptic } from '@/lib/haptics'
import { sanitizeCsvCell } from '@/lib/security'
import type {
  AdminAuditLogEntry,
  AdminFeatureFlag,
  AdminManagedUser,
  ModerationItem,
} from '@/lib/data/types'
import { cn } from '@/lib/utils'

type AdminTab = 'overview' | 'moderation' | 'users' | 'config'

const TABS: { id: AdminTab; label: string }[] = [
  { id: 'overview', label: 'Overview & traffic' },
  { id: 'moderation', label: 'Moderation queue' },
  { id: 'users', label: 'Users' },
  { id: 'config', label: 'Config & audit' },
]

interface AdminOverviewResponse {
  users: AdminManagedUser[]
  flags: AdminFeatureFlag[]
  auditLog: AdminAuditLogEntry[]
}

const TRAFFIC_SERIES = {
  '7d': [
    { label: 'Mon', visits: 1840, inquiries: 64 },
    { label: 'Tue', visits: 2120, inquiries: 78 },
    { label: 'Wed', visits: 2490, inquiries: 92 },
    { label: 'Thu', visits: 2280, inquiries: 85 },
    { label: 'Fri', visits: 2740, inquiries: 108 },
    { label: 'Sat', visits: 3410, inquiries: 136 },
    { label: 'Sun', visits: 3180, inquiries: 124 },
  ],
  '30d': [
    { label: 'Wk 1', visits: 11200, inquiries: 410 },
    { label: 'Wk 2', visits: 13450, inquiries: 502 },
    { label: 'Wk 3', visits: 15820, inquiries: 618 },
    { label: 'Wk 4', visits: 18060, inquiries: 687 },
  ],
}

const TOP_MARKETS = [
  { area: 'Lekki Phase 1, Lagos', views: 4820, conversion: '4.6%' },
  { area: 'Laurelhurst, Portland', views: 3410, conversion: '3.9%' },
  { area: 'Pearl District, Portland', views: 2980, conversion: '4.2%' },
  { area: 'Wuse II, Abuja', views: 2640, conversion: '5.1%' },
]

const ZERO_RESULT_QUERIES = [
  { query: '3 bed serviced flat Lekki Phase 1 under ₦4M/yr', count: 148 },
  { query: 'Detached duplex Maitama with BQ', count: 94 },
  { query: '2 bed townhome Laurelhurst pet friendly', count: 67 },
  { query: 'Studio mini-flat Yaba near rail', count: 52 },
]

interface IntegrationService {
  id: string
  name: string
  purpose: string
  status: 'operational' | 'degraded'
  latencyMs: number
  checkedAt: string
}

const INITIAL_INTEGRATIONS: IntegrationService[] = [
  {
    id: 'listing-feeds',
    name: 'Listing feeds & MLS sync',
    purpose: 'Pulls verified partner inventory into Explore',
    status: 'operational',
    latencyMs: 118,
    checkedAt: '4m ago',
  },
  {
    id: 'public-records',
    name: 'Public-record cross-check',
    purpose: 'Flags address/parcel mismatches during moderation',
    status: 'operational',
    latencyMs: 164,
    checkedAt: '12m ago',
  },
  {
    id: 'identity-kyc',
    name: 'Identity partner (NIN / Passport)',
    purpose: 'Verifies hosts & locks verified legal names',
    status: 'operational',
    latencyMs: 92,
    checkedAt: '6m ago',
  },
  {
    id: 'esign-relay',
    name: 'E-signature webhook relay',
    purpose: 'Tracks Document Centre signing status updates',
    status: 'operational',
    latencyMs: 105,
    checkedAt: '9m ago',
  },
  {
    id: 'billing-gateway',
    name: 'Payments (Paystack / Stripe)',
    purpose: 'Processes Plus checkout & renewal webhooks',
    status: 'operational',
    latencyMs: 84,
    checkedAt: '2m ago',
  },
]

const SPRING = { type: 'spring' as const, stiffness: 460, damping: 28 }

function AdminContent() {
  const searchParams = useSearchParams()
  const { user, listings, moderationQueue, transactions, moderateItem } = useHouseIWant()
  const currency = user.currency ?? 'USD'

  const initialTab = searchParams.get('tab') as AdminTab | null
  const [tab, setTab] = useState<AdminTab>(
    initialTab && TABS.some((t) => t.id === initialTab) ? initialTab : 'overview',
  )

  useEffect(() => {
    const paramTab = searchParams.get('tab') as AdminTab | null
    if (paramTab && TABS.some((t) => t.id === paramTab)) {
      setTab(paramTab)
    }
  }, [searchParams])
  const [range, setRange] = useState<'7d' | '30d'>('7d')
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [modFilter, setModFilter] = useState<'pending' | 'all'>('pending')
  const [selectedModId, setSelectedModId] = useState<string>(moderationQueue[0]?.id ?? '')
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({})

  // Live pingable integrations
  const [integrations, setIntegrations] = useState<IntegrationService[]>(INITIAL_INTEGRATIONS)
  const [pingingId, setPingingId] = useState<string | null>(null)

  // Persisted Admin users, feature flags & audit log via GET/PATCH /api/admin/*
  const { data: overviewData, refetch: refetchOverview } = useApiQuery<AdminOverviewResponse>(
    '/api/admin/overview',
    {
      enabled: Boolean(user.isAdmin),
      staleTimeMs: 15_000,
      invalidationPrefix: '/api/admin',
    },
  )

  const [users, setUsers] = useState<AdminManagedUser[]>([])
  const [flags, setFlags] = useState<AdminFeatureFlag[]>([])
  const [adminLog, setAdminLog] = useState<AdminAuditLogEntry[]>([])
  const [userQuery, setUserQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'All' | AdminManagedUser['role']>('All')

  useEffect(() => {
    if (!overviewData) return
    setUsers(overviewData.users)
    setFlags(overviewData.flags)
    setAdminLog(overviewData.auditLog)
  }, [overviewData])

  const [pendingConfirm, setPendingConfirm] = useState<null | {
    title: string
    description: string
    confirmLabel: string
    tone: 'default' | 'destructive'
    action: () => void
  }>(null)

  const pendingModCount = moderationQueue.filter((m) => m.status === 'pending').length
  const liveListingsCount = listings.filter((l) => l.status === 'live').length

  const visibleModeration = useMemo(() => {
    if (modFilter === 'pending') return moderationQueue.filter((m) => m.status === 'pending')
    return moderationQueue
  }, [moderationQueue, modFilter])

  const activeModItem = useMemo(
    () =>
      visibleModeration.find((m) => m.id === selectedModId) ??
      visibleModeration[0] ??
      null,
    [visibleModeration, selectedModId],
  )

  const activeModListing = useMemo(
    () =>
      activeModItem?.targetType === 'listing'
        ? listings.find((l) => l.id === activeModItem.targetId) ?? null
        : null,
    [activeModItem, listings],
  )

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter !== 'All' && u.role !== roleFilter) return false
      if (!q) return true
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      )
    })
  }, [users, userQuery, roleFilter])

  const series = TRAFFIC_SERIES[range]
  const maxVisits = Math.max(...series.map((s) => s.visits))
  const totalVisits = series.reduce((sum, s) => sum + s.visits, 0)
  const totalInquiries = series.reduce((sum, s) => sum + s.inquiries, 0)
  const conversionRate = ((totalInquiries / totalVisits) * 100).toFixed(1)

  const logAction = (action: string, target = 'System') => {
    setAdminLog((prev) => [
      { id: `log-${Date.now()}`, timestamp: 'Just now', actor: 'Admin Operator', action, target },
      ...prev,
    ])
  }

  const handlePingIntegration = async (svc: IntegrationService) => {
    haptic.tap()
    setPingingId(svc.id)
    try {
      const res = await apiFetch<{ latencyMs: number; checkedAt: string }>(
        `/api/admin/integrations/${svc.id}/ping`,
        { method: 'POST' },
      )
      setIntegrations((prev) =>
        prev.map((s) =>
          s.id === svc.id
            ? { ...s, status: 'operational', latencyMs: res.latencyMs, checkedAt: res.checkedAt }
            : s,
        ),
      )
      logAction(`Health check passed (${res.latencyMs}ms)`, svc.name)
      haptic.success()
    } catch {
      setIntegrations((prev) =>
        prev.map((s) =>
          s.id === svc.id ? { ...s, status: 'degraded', latencyMs: 0, checkedAt: 'Failed just now' } : s,
        ),
      )
      logAction('Health check unreachable / degraded', svc.name)
      haptic.error()
    } finally {
      setPingingId(null)
    }
  }

  const handleModerate = (
    item: ModerationItem,
    decision: ModerationItem['status'],
    feedback?: string,
  ) => {
    moderateItem(item.id, decision, feedback)
    window.setTimeout(() => refetchOverview(), 200)
  }

  const handleExportAuditCsv = () => {
    haptic.success()
    const rows = [
      'id,timestamp,actor,action,target',
      ...adminLog.map(
        (e) =>
          `${sanitizeCsvCell(e.id)},${sanitizeCsvCell(e.timestamp)},${sanitizeCsvCell(e.actor)},${sanitizeCsvCell(e.action)},${sanitizeCsvCell(e.target)}`,
      ),
    ].join('\n')
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `houseiwant-admin-audit-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // Strict Admin RBAC guard — relies strictly on server-issued `user.isAdmin` claim, never consumer persona
  if (!user.isAdmin) {
    return (
      <>
        <section className="py-24 text-center">
          <p className="font-serif text-4xl italic text-foreground/85">Restricted area.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            The Admin Console is restricted to authorized platform administrators with a verified server-issued admin role.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href="/dashboard"
              className="rounded-full bg-[#EAF4FF] px-5 py-2.5 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
            >
              Return to Dashboard
            </Link>
          </div>
        </section>
      </>
    )
  }

  return (
    <>
      {/* Header */}
      <div className="pb-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#1f74d1]">
          Operations console
        </p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
          Admin Console
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Monitor live traffic, moderate submissions, manage user trust, and test external integrations.
        </p>
      </div>

      {/* Horizontal tab bar */}
      <nav
        data-tour="admin-tabs"
        aria-label="Admin sections"
        className="flex items-center gap-6 overflow-x-auto border-b border-black/[0.07]"
      >
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                haptic.tap()
                setTab(t.id)
              }}
              className={cn(
                'relative inline-flex shrink-0 items-center gap-2 pb-3 text-xs font-medium transition-colors sm:text-sm',
                active ? 'text-[#1f74d1]' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
              {t.id === 'moderation' && pendingModCount > 0 && (
                <span className="rounded-full bg-[#EAF4FF] px-2 py-0.5 text-[10px] font-semibold text-[#1f74d1] tabular-nums">
                  {pendingModCount}
                </span>
              )}
              {active && (
                <motion.span
                  layoutId="admin-tab-indicator"
                  transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#62B2FE]"
                />
              )}
            </button>
          )
        })}
      </nav>

      {/* Tab 1: Overview, Traffic & Live Layer 2 Health */}
      {tab === 'overview' && (
        <section className="mt-8 space-y-10">
          {/* Top KPI strip */}
          <dl className="grid grid-cols-2 gap-6 border-b border-black/[0.06] pb-8 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: `Visits (${range})`, value: totalVisits.toLocaleString() },
              { label: `Inquiries (${range})`, value: totalInquiries.toLocaleString() },
              { label: 'Visit → inquiry', value: `${conversionRate}%` },
              { label: 'Live listings', value: String(liveListingsCount) },
              { label: 'Active deals', value: String(transactions.length) },
              { label: 'Moderation queue', value: String(pendingModCount) },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                <dd className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Traffic Chart + Top Markets */}
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Site traffic & demand</h2>
                  <p className="text-xs text-muted-foreground">
                    Aggregated page visits and listing inquiries (privacy-compliant).
                  </p>
                </div>
                <div className="inline-flex rounded-full bg-white p-0.5 ring-1 ring-black/[0.08]">
                  {(['7d', '30d'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setRange(r)
                      }}
                      className={cn(
                        'rounded-full px-3 py-1 text-[11px] font-medium transition-colors',
                        range === r
                          ? 'bg-[#EAF4FF] text-[#1f74d1]'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean interactive SVG Line & Soft Area Graph */}
              <div className="mt-5">
                {(() => {
                  const W = 560
                  const H = 168
                  const padX = 20
                  const padY = 18
                  const usableW = W - padX * 2
                  const usableH = H - padY * 2
                  const minV = Math.min(...series.map((s) => s.visits)) * 0.85
                  const span = Math.max(1, maxVisits - minV)
                  const pts = series.map((pt, idx) => {
                    const x =
                      series.length === 1
                        ? W / 2
                        : padX + (idx / (series.length - 1)) * usableW
                    const y = padY + usableH - ((pt.visits - minV) / span) * usableH
                    return { ...pt, x, y }
                  })
                  const linePath = pts
                    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                    .join(' ')
                  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padY} L ${pts[0].x.toFixed(1)} ${H - padY} Z`
                  const activePt = hoveredIdx !== null ? pts[hoveredIdx] : pts[pts.length - 1]

                  return (
                    <div>
                      <div className="mb-2 flex items-baseline justify-between text-xs">
                        <span className="font-medium text-foreground tabular-nums">
                          {activePt.label}: {activePt.visits.toLocaleString()} visits
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {activePt.inquiries.toLocaleString()} inquiries
                        </span>
                      </div>

                      <svg
                        viewBox={`0 0 ${W} ${H}`}
                        className="h-44 w-full overflow-visible"
                        role="img"
                        aria-label="Site traffic line graph"
                        onMouseLeave={() => setHoveredIdx(null)}
                      >
                        <defs>
                          <linearGradient id="admin-traffic-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#62B2FE" stopOpacity="0.24" />
                            <stop offset="100%" stopColor="#62B2FE" stopOpacity="0" />
                          </linearGradient>
                        </defs>

                        {/* Hairline horizontal guides */}
                        {[0.25, 0.5, 0.75, 1].map((t) => {
                          const y = padY + usableH * t
                          return (
                            <line
                              key={t}
                              x1={padX}
                              x2={W - padX}
                              y1={y}
                              y2={y}
                              stroke="rgba(12,13,15,0.06)"
                              strokeWidth={1}
                            />
                          )
                        })}

                        {/* Soft area fill */}
                        <path d={areaPath} fill="url(#admin-traffic-fill)" />

                        {/* Animated primary line */}
                        <motion.path
                          key={range}
                          d={linePath}
                          fill="none"
                          stroke="#1f74d1"
                          strokeWidth={2.2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0, opacity: 0.4 }}
                          animate={{ pathLength: 1, opacity: 1 }}
                          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                        />

                        {/* Interactive points */}
                        {pts.map((p, idx) => {
                          const isHovered = hoveredIdx === idx
                          return (
                            <g
                              key={p.label}
                              onMouseEnter={() => setHoveredIdx(idx)}
                              className="cursor-pointer"
                            >
                              {isHovered && (
                                <line
                                  x1={p.x}
                                  x2={p.x}
                                  y1={padY}
                                  y2={H - padY}
                                  stroke="rgba(98,178,254,0.45)"
                                  strokeDasharray="3 3"
                                  strokeWidth={1}
                                />
                              )}
                              <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r={isHovered ? 5 : 3.5}
                                fill="#ffffff"
                                stroke="#1f74d1"
                                strokeWidth={isHovered ? 2.5 : 2}
                              />
                            </g>
                          )
                        })}
                      </svg>

                      <div className="mt-1 flex justify-between px-3 text-[11px] text-muted-foreground">
                        {pts.map((p, idx) => (
                          <span
                            key={p.label}
                            className={cn(
                              'transition-colors',
                              hoveredIdx === idx && 'font-medium text-[#1f74d1]',
                            )}
                          >
                            {p.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </div>
            </div>

            <div className="lg:col-span-5">
              <h2 className="text-sm font-semibold text-foreground">Top neighbourhoods</h2>
              <p className="text-xs text-muted-foreground">
                Highest listing views and inquiry conversion this month.
              </p>
              <ul className="mt-4 divide-y divide-black/[0.05] border-t border-black/[0.06] text-xs">
                {TOP_MARKETS.map((m) => (
                  <li key={m.area} className="flex items-center justify-between gap-3 py-3">
                    <span className="font-medium text-foreground">{m.area}</span>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-muted-foreground">{m.views.toLocaleString()} views</span>
                      <span className="rounded-full bg-[#EAF4FF] px-2 py-0.5 font-medium text-[#1f74d1]">
                        {m.conversion}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Real Interactive Layer 2 Integrations Health */}
          <div className="border-t border-black/[0.07] pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Connected Layer 2 integrations
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  External providers powering listing feeds, identity verification, e-signatures, and checkout — run a live health ping anytime.
                </p>
              </div>
            </div>

            <div className="mt-4 divide-y divide-black/[0.05] border-t border-black/[0.06]">
              {integrations.map((svc) => (
                <div
                  key={svc.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      <p className="font-medium text-foreground">{svc.name}</p>
                    </div>
                    <p className="mt-0.5 text-muted-foreground">{svc.purpose}</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-muted-foreground tabular-nums">
                      {svc.latencyMs}ms · {svc.checkedAt}
                    </span>
                    <motion.button
                      type="button"
                      disabled={pingingId === svc.id}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handlePingIntegration(svc)}
                      title={`Run health check on ${svc.name}`}
                      className="inline-flex min-w-[74px] items-center justify-center rounded-full bg-white px-3 py-1 text-[11px] font-medium text-foreground/80 ring-1 ring-black/[0.09] hover:border-[#62B2FE]/50 hover:text-[#1f74d1] disabled:opacity-50"
                    >
                      {pingingId === svc.id ? <Spinner className="h-3 w-3" /> : 'Ping'}
                    </motion.button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Tab 2: Master-Detail Moderation Queue (clean, uncramped Linear-style workspace) */}
      {tab === 'moderation' && (
        <section className="mt-7 space-y-6">
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'pending', label: `Pending (${pendingModCount})` },
                { id: 'all', label: `All (${moderationQueue.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  haptic.tap()
                  setModFilter(f.id)
                }}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                  modFilter === f.id
                    ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/45'
                    : 'bg-white text-foreground/70 ring-1 ring-black/[0.08] hover:text-foreground',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visibleModeration.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-serif text-3xl text-foreground/85">Moderation queue is clear</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                New listings and user-flagged items appear here for review.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left 4 cols: Scannable queue list */}
              <div className="divide-y divide-black/[0.05] border-t border-black/[0.07] lg:col-span-4">
                {visibleModeration.map((item) => {
                  const selected = activeModItem?.id === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        haptic.tap()
                        setSelectedModId(item.id)
                      }}
                      className={cn(
                        'flex w-full flex-col gap-1 px-3 py-3.5 text-left transition-colors',
                        selected ? 'bg-[#EAF4FF]/70' : 'hover:bg-black/[0.02]',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="uppercase tracking-wider text-muted-foreground">
                          {item.targetType}
                        </span>
                        <span className="text-muted-foreground">{item.submittedAt}</span>
                      </div>
                      <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        By {item.submittedBy} ·{' '}
                        <span className="capitalize">{item.status.replace('_', ' ')}</span>
                      </p>
                    </button>
                  )
                })}
              </div>

              {/* Right 8 cols: Focused single-item review workspace */}
              {activeModItem && (
                <div className="border-t border-black/[0.07] pt-6 lg:col-span-8 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/[0.06] pb-5">
                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#1f74d1]">
                        {activeModItem.targetType} review
                      </span>
                      <h2 className="mt-1 text-xl font-medium text-foreground">
                        {activeModItem.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Submitted by {activeModItem.submittedBy} · {activeModItem.submittedAt}
                      </p>
                    </div>

                    {activeModItem.targetType === 'listing' && (
                      <Link
                        href={`/my-listings/preview?id=${encodeURIComponent(activeModItem.targetId)}`}
                        onClick={() => haptic.tap()}
                        title="Open full listing preview"
                        aria-label="Open full listing preview"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-foreground/75 ring-1 ring-black/[0.09] hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M7 17 17 7" />
                          <path d="M7 7h10v10" />
                        </svg>
                      </Link>
                    )}
                  </div>

                  {/* Optional listing preview strip */}
                  {activeModListing && (
                    <div className="mt-5 flex items-center gap-4 border-b border-black/[0.06] pb-5">
                      <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                        <Image
                          src={activeModListing.images[0].url}
                          alt={activeModListing.images[0].alt}
                          fill
                          loading="eager"
                          sizes="96px"
                          className="object-cover"
                        />
                      </div>
                      <div className="text-xs">
                        <p className="text-sm font-semibold text-foreground tabular-nums">
                          {formatListingPrice(
                            activeModListing.price,
                            activeModListing.mode,
                            currency,
                          )}
                        </p>
                        <p className="text-muted-foreground">
                          {activeModListing.neighborhood}, {activeModListing.city} ·{' '}
                          {activeModListing.beds} bd · {activeModListing.baths} ba ·{' '}
                          {activeModListing.sqft.toLocaleString()} sqft
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Review context */}
                  <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                        Submission / Flag reason
                      </dt>
                      <dd className="mt-1.5 text-sm leading-relaxed text-foreground/90">
                        {activeModItem.reason}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                        Public-record cross-check
                      </dt>
                      <dd className="mt-1.5 text-sm leading-relaxed text-foreground/90">
                        {activeModItem.publicRecordSummary ??
                          'No external parcel record attached for this item.'}
                      </dd>
                    </div>
                  </dl>

                  {activeModItem.status === 'pending' ? (
                    <div className="mt-6 space-y-4 border-t border-black/[0.06] pt-5">
                      <textarea
                        rows={2}
                        value={feedbackDrafts[activeModItem.id] ?? ''}
                        onChange={(e) =>
                          setFeedbackDrafts((prev) => ({
                            ...prev,
                            [activeModItem.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional decision note or requested changes for the submitter..."
                        className="w-full resize-none rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-xs"
                      />

                      <div className="flex flex-wrap items-center gap-2.5">
                        <motion.button
                          type="button"
                          whileHover={{ y: -1, scale: 1.01 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => {
                            haptic.tap()
                            setPendingConfirm({
                              title: `Approve & publish “${activeModItem.title}”?`,
                              description:
                                'This marks the submission approved and makes the listing immediately visible in public search.',
                              confirmLabel: 'Approve & publish',
                              tone: 'default',
                              action: () => handleModerate(activeModItem, 'approved'),
                            })
                          }}
                          className="rounded-full bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/70 hover:bg-emerald-100/80"
                        >
                          Approve & publish
                        </motion.button>

                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => {
                            haptic.tap()
                            setPendingConfirm({
                              title: `Request changes on “${activeModItem.title}”?`,
                              description:
                                'The owner will be notified with your feedback and the listing will return to Draft until updated.',
                              confirmLabel: 'Send request',
                              tone: 'default',
                              action: () =>
                                handleModerate(
                                  activeModItem,
                                  'changes_requested',
                                  (feedbackDrafts[activeModItem.id] ?? '').trim() ||
                                    'Please clarify listing details or media.',
                                ),
                            })
                          }}
                          className="rounded-full bg-[#EAF4FF] px-4 py-2 text-xs font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                        >
                          Request changes
                        </motion.button>

                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING}
                          onClick={() => {
                            haptic.tap()
                            setPendingConfirm({
                              title: `Reject “${activeModItem.title}”?`,
                              description:
                                'This rejects the submission and records the decision in the audit trail.',
                              confirmLabel: 'Reject item',
                              tone: 'destructive',
                              action: () =>
                                handleModerate(
                                  activeModItem,
                                  'rejected',
                                  (feedbackDrafts[activeModItem.id] ?? '').trim() ||
                                    'Did not meet listing quality standards.',
                                ),
                            })
                          }}
                          className="rounded-full bg-red-50/85 px-4 py-2 text-xs font-medium text-[#d9435f] ring-1 ring-red-200/70 hover:bg-red-100/80"
                        >
                          Reject
                        </motion.button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-6 border-t border-black/[0.06] pt-4 text-xs text-muted-foreground">
                      Decision recorded:{' '}
                      <span className="font-medium capitalize text-foreground">
                        {activeModItem.status.replace('_', ' ')}
                      </span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: User Management */}
      {tab === 'users' && (
        <section className="mt-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full max-w-xs rounded-full border border-black/[0.09] bg-white px-4 py-2 text-base text-foreground outline-none placeholder:text-xs placeholder:text-muted-foreground focus:border-[#62B2FE] sm:text-xs"
            />

            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Buyer', 'Renter', 'Seller'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    setRoleFilter(r)
                  }}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    roleFilter === r
                      ? 'bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40'
                      : 'bg-white text-muted-foreground ring-1 ring-black/[0.08] hover:text-foreground',
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[660px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-black/[0.07] text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  <th className="py-3 pr-4 font-medium">User</th>
                  <th className="px-3 py-3 font-medium">Role</th>
                  <th className="px-3 py-3 font-medium">Listings</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Joined</th>
                  <th className="py-3 pl-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-foreground">{u.name}</span>
                        {u.verified && (
                          <span title="Identity verified" className="text-[#1f74d1]">
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
                              <path d="M12 2.25c-1.08 0-2.06.59-2.58 1.5a2.98 2.98 0 0 0-3.36.74 2.98 2.98 0 0 0-.74 3.36 2.98 2.98 0 0 0 0 5.16 2.98 2.98 0 0 0 .74 3.36 2.98 2.98 0 0 0 3.36.74 2.98 2.98 0 0 0 5.16 0 2.98 2.98 0 0 0 3.36-.74 2.98 2.98 0 0 0 .74-3.36 2.98 2.98 0 0 0 0-5.16 2.98 2.98 0 0 0-.74-3.36 2.98 2.98 0 0 0-3.36-.74A2.98 2.98 0 0 0 12 2.25Zm3.78 7.53-4.5 4.5a.75.75 0 0 1-1.06 0l-2-2a.75.75 0 1 1 1.06-1.06l1.47 1.47 3.97-3.97a.75.75 0 1 1 1.06 1.06Z" />
                            </svg>
                          </span>
                        )}
                      </div>
                      <p className="text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="px-3 py-3.5 text-foreground/85">{u.role}</td>
                    <td className="px-3 py-3.5 tabular-nums text-muted-foreground">{u.listings}</td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize',
                          u.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-[#d9435f]',
                        )}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-muted-foreground">{u.joined}</td>
                    <td className="py-3.5 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!u.verified && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              haptic.tap()
                              setPendingConfirm({
                                title: `Mark ${u.name} as identity verified?`,
                                description:
                                  'This grants the verified badge and permanently locks their legal full name. This action is logged.',
                                confirmLabel: 'Confirm verification',
                                tone: 'default',
                                action: () => {
                                  setUsers((prev) =>
                                    prev.map((x) =>
                                      x.id === u.id ? { ...x, verified: true } : x,
                                    ),
                                  )
                                  void apiFetch<{ users: AdminManagedUser[]; auditLog: AdminAuditLogEntry[] }>(
                                    `/api/admin/users/${u.id}`,
                                    {
                                      method: 'PATCH',
                                      body: JSON.stringify({
                                        verified: true,
                                        auditAction: 'Verified user identity via Layer 2 KYC',
                                      }),
                                    },
                                  )
                                    .then((res) => {
                                      if (res?.auditLog) setAdminLog(res.auditLog)
                                    })
                                    .catch(() => {})
                                },
                              })
                            }}
                            className="rounded-full bg-[#EAF4FF] px-3 py-1 text-[11px] font-medium text-[#1f74d1] hover:bg-[#dceeff]"
                          >
                            Verify ID
                          </motion.button>
                        )}
                        {u.status === 'active' ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              haptic.tap()
                              setPendingConfirm({
                                title: `Suspend ${u.name}?`,
                                description:
                                  'Suspended accounts cannot post listings or send messages until restored. This action is logged.',
                                confirmLabel: 'Suspend user',
                                tone: 'destructive',
                                action: () => {
                                  setUsers((prev) =>
                                    prev.map((x) =>
                                      x.id === u.id ? { ...x, status: 'suspended' } : x,
                                    ),
                                  )
                                  void apiFetch<{ users: AdminManagedUser[]; auditLog: AdminAuditLogEntry[] }>(
                                    `/api/admin/users/${u.id}`,
                                    {
                                      method: 'PATCH',
                                      body: JSON.stringify({
                                        status: 'suspended',
                                        auditAction: 'Suspended user account',
                                      }),
                                    },
                                  )
                                    .then((res) => {
                                      if (res?.auditLog) setAdminLog(res.auditLog)
                                    })
                                    .catch(() => {})
                                },
                              })
                            }}
                            className="rounded-full bg-red-50/80 px-3 py-1 text-[11px] font-medium text-[#d9435f] ring-1 ring-red-200/70 hover:bg-red-100/80"
                          >
                            Suspend
                          </motion.button>
                        ) : (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              haptic.tap()
                              setPendingConfirm({
                                title: `Restore ${u.name}?`,
                                description:
                                  'Restores active platform access for this account and records the action in the audit log.',
                                confirmLabel: 'Restore account',
                                tone: 'default',
                                action: () => {
                                  setUsers((prev) =>
                                    prev.map((x) => (x.id === u.id ? { ...x, status: 'active' } : x)),
                                  )
                                  void apiFetch<{ users: AdminManagedUser[]; auditLog: AdminAuditLogEntry[] }>(
                                    `/api/admin/users/${u.id}`,
                                    {
                                      method: 'PATCH',
                                      body: JSON.stringify({
                                        status: 'active',
                                        auditAction: 'Restored user account',
                                      }),
                                    },
                                  )
                                    .then((res) => {
                                      if (res?.auditLog) setAdminLog(res.auditLog)
                                    })
                                    .catch(() => {})
                                },
                              })
                            }}
                            className="rounded-full bg-[#EAF4FF] px-3 py-1 text-[11px] font-medium text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
                          >
                            Restore
                          </motion.button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 4: Feature Flags, Zero-Result Search Demand & Exportable Audit Log */}
      {tab === 'config' && (
        <section className="mt-8 space-y-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="text-sm font-semibold text-foreground">Platform feature flags</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Live toggles for market defaults, verification gates, and listing features.
              </p>

              <div className="mt-4 divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {flags.map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-4 py-3.5">
                    <div>
                      <p className="text-sm font-medium text-foreground">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <ToggleSwitch
                      checked={item.enabled}
                      label={item.label}
                      onChange={(val) => {
                        setFlags((prev) =>
                          prev.map((f) => (f.key === item.key ? { ...f, enabled: val } : f)),
                        )
                        void apiFetch<{ flags: AdminFeatureFlag[]; auditLog: AdminAuditLogEntry[] }>(
                          `/api/admin/flags/${item.key}`,
                          {
                            method: 'PATCH',
                            body: JSON.stringify({ enabled: val }),
                          },
                        )
                          .then((res) => {
                            if (res?.auditLog) setAdminLog(res.auditLog)
                          })
                          .catch(() => {})
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <h2 className="text-sm font-semibold text-foreground">
                Zero-result search demand (aggregated)
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Privacy-compliant queries with no live matches — guides supply outreach.
              </p>

              <ul className="mt-4 divide-y divide-black/[0.05] border-t border-black/[0.06] text-xs">
                {ZERO_RESULT_QUERIES.map((row) => (
                  <li key={row.query} className="flex items-center justify-between gap-4 py-3.5">
                    <span className="text-foreground/90">{row.query}</span>
                    <span className="shrink-0 rounded-full bg-[#EAF4FF] px-2.5 py-0.5 font-medium text-[#1f74d1] tabular-nums">
                      {row.count} searches
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Exportable Admin Audit Trail */}
          <div className="border-t border-black/[0.07] pt-8">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Admin audit log</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Every moderation decision, user action, health ping, and flag change is recorded.
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.9 }}
                onClick={handleExportAuditCsv}
                title="Export audit log (.csv)"
                aria-label="Export audit log as CSV"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF4FF] text-[#1f74d1] ring-1 ring-[#62B2FE]/40 hover:bg-[#dceeff]"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </motion.button>
            </div>

            <ul className="mt-4 divide-y divide-black/[0.05] border-t border-black/[0.06] text-xs">
              {adminLog.map((entry) => (
                <li key={entry.id} className="flex items-baseline justify-between gap-4 py-3">
                  <span className="text-foreground/90">
                    {entry.action}
                    {entry.target ? (
                      <span className="text-muted-foreground"> · {entry.target}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                    {entry.timestamp}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <ConfirmModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        tone={pendingConfirm?.tone ?? 'default'}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          pendingConfirm?.action()
          setPendingConfirm(null)
        }}
      />
    </>
  )
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminContent />
    </Suspense>
  )
}
