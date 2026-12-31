'use client'

import Image from 'next/image'
import { LiquidMetalButton } from '@/components/ui/liquid-metal-button'
import { formatListingPrice } from '@/lib/format'
import { getListingHref, resolveMapBbox } from '@/lib/routes'
import { haptic } from '@/lib/haptics'
import type { Listing } from '@/lib/data/types'
import { cn } from '@/lib/utils'

/** Full-width real OpenStreetMap interactive panel with persisted filtered listings bar. */
export function FullWidthMapView({
  listings,
  selectedId,
  onSelect,
  currency,
}: {
  listings: Listing[]
  selectedId: string | null
  onSelect: (id: string) => void
  currency: 'USD' | 'NGN'
}) {
  const selected = listings.find((l) => l.id === selectedId) ?? listings[0] ?? null
  const bbox = resolveMapBbox({
    city: selected?.city,
    neighborhood: selected?.neighborhood,
    state: selected?.state,
    lat: selected?.lat,
    lng: selected?.lng,
    span: 0.055,
  })
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik`
  const googleMapsUrl = selected
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selected.address}, ${selected.city}, ${selected.state} ${selected.zip}`.trim())}`
    : 'https://www.google.com/maps'

  return (
    <div className="relative flex h-[62dvh] min-h-[460px] w-full flex-col overflow-hidden rounded-3xl border border-black/[0.08] bg-[#eaf1f8] shadow-[0_20px_50px_-34px_rgba(16,40,70,0.22)]">
      <iframe
        title="Interactive neighborhood map"
        src={mapSrc}
        loading="lazy"
        className="h-full w-full flex-1 border-0"
      />

      <a
        href={googleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => haptic.tap()}
        className="absolute right-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-md ring-1 ring-black/[0.07] backdrop-blur-md transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#1f74d1]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 21s6-5.6 6-10.5a6 6 0 1 0-12 0C6 15.4 12 21 12 21Z" />
          <circle cx="12" cy="10.5" r="2" />
        </svg>
        Open in Google Maps ↗
      </a>

      {selected && (
        <div className="border-t border-black/[0.07] bg-white/95 p-3.5 backdrop-blur-xl">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {listings.map((l) => {
              const active = l.id === selected.id
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    onSelect(l.id)
                  }}
                  className={cn(
                    'rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums transition-colors',
                    active
                      ? 'bg-[#62B2FE] text-[#04121f]'
                      : 'bg-foreground/[0.05] text-foreground/75 hover:bg-[#EAF4FF] hover:text-[#1f74d1]',
                  )}
                >
                  {formatListingPrice(l.price, l.mode, currency, l.currency)} · {l.neighborhood}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl">
              <Image
                src={selected.images[0].url}
                alt={selected.images[0].alt}
                fill
                loading="eager"
                sizes="80px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground tabular-nums">
                {formatListingPrice(selected.price, selected.mode, currency, selected.currency)}
              </p>
              <p className="truncate text-xs font-medium text-foreground">{selected.title}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {selected.address} · {selected.beds} bd · {selected.baths} ba
              </p>
            </div>
            <LiquidMetalButton href={getListingHref(selected.id, { status: selected.status })} variant="accent" size="sm">
              View
            </LiquidMetalButton>
          </div>
        </div>
      )}
    </div>
  )
}
