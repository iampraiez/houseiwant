'use client'

import Image from 'next/image'
import { Reveal } from '@/components/ui/reveal'
import { cn } from '@/lib/utils'

interface Review {
  name: string
  handle: string
  role: string
  img: string
  body: string
}

const face = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=96&h=96&q=80&crop=faces`

const REVIEWS: Review[] = [
  {
    name: 'Priya Shah',
    handle: 'First-time buyer · Austin',
    role: 'Buyer',
    img: face('1494790108377-be9c29b29330'),
    body: 'Outbid four times before. Offer tracking showed exactly where we stood — accepted three weeks later.',
  },
  {
    name: 'Marcus Bell',
    handle: 'Seller · Chicago',
    role: 'Seller',
    img: face('1500648767791-00dcc994a43e'),
    body: 'Listed Sunday night, six verified viewings booked by Wednesday. Only serious buyers.',
  },
  {
    name: 'Elena Ruiz',
    handle: 'Renter · Seattle',
    role: 'Renter',
    img: face('1438761681033-6461ffad8d80'),
    body: 'Toured eight apartments virtually and applied to my favourite from the airport.',
  },
  {
    name: 'James Okafor',
    handle: 'Landlord · Atlanta',
    role: 'Owner',
    img: face('1506794778202-cad84cf45f1d'),
    body: 'Applications, messages, and documents in one calm place. It changed how I manage units.',
  },
  {
    name: 'Hannah Lindqvist',
    handle: 'Renter · Portland',
    role: 'Renter',
    img: face('1544005313-94ddf0286df2'),
    body: 'One reusable application sent to three apartments saved me an entire weekend.',
  },
  {
    name: 'Devon Carter',
    handle: 'Seller · Denver',
    role: 'Seller',
    img: face('1507003211169-0a1dd7228f2d'),
    body: 'Every showing request came with clear times and verified profiles. Zero spam calls.',
  },
  {
    name: 'Claire Morales',
    handle: 'Buyer · Boston',
    role: 'Buyer',
    img: face('1534528741775-53994a69daeb'),
    body: 'Counter-offer versions side by side made a stressful week feel manageable.',
  },
  {
    name: 'Trevor Park',
    handle: 'Renter · San Diego',
    role: 'Renter',
    img: face('1472099645785-5658abf4ff4e'),
    body: 'A price-drop alert caught the loft we moved into, ten minutes after it updated.',
  },
]

function ReviewCard({ r }: { r: Review }) {
  return (
    <figure className="w-56 shrink-0 rounded-2xl border border-black/[0.07] bg-white p-4 shadow-[0_12px_30px_-18px_rgba(16,40,70,0.25)] transition-colors duration-300 hover:border-[#62B2FE]/60 sm:w-64">
      <div className="flex items-center gap-2.5">
        <Image
          src={r.img}
          alt=""
          width={36}
          height={36}
          className="h-9 w-9 rounded-full object-cover ring-2 ring-[#EAF4FF]"
        />
        <div className="min-w-0">
          <figcaption className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-foreground">
            {r.name}
            <span className="rounded-full bg-[#EAF4FF] px-1.5 py-px text-[9px] font-semibold uppercase tracking-wider text-[#1f74d1]">
              {r.role}
            </span>
          </figcaption>
          <p className="truncate text-[11px] text-muted-foreground">{r.handle}</p>
        </div>
      </div>
      <blockquote className="mt-3 text-[13px] leading-relaxed text-foreground/75">{r.body}</blockquote>
    </figure>
  )
}

function Column({ items, reverse, duration }: { items: Review[]; reverse?: boolean; duration: number }) {
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className={cn('flex flex-col gap-4', reverse ? 'hiw-col-down' : 'hiw-col-up')}
        style={{ animationDuration: `${duration}s` }}
      >
        {[...items, ...items].map((r, i) => (
          <ReviewCard key={`${r.name}-${i}`} r={r} />
        ))}
      </div>
    </div>
  )
}

const rotate = (arr: Review[], n: number) => [...arr.slice(n), ...arr.slice(0, n)]

export function Testimonials() {
  return (
    <section aria-label="What people say about HOUSEIWANT" className="relative overflow-hidden py-24 sm:py-32">
      <Reveal className="mx-auto max-w-2xl px-5 text-center sm:px-8">
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-brand-ink">Stories from home</p>
        <h2 className="mt-4 text-balance text-3xl font-medium leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">
          Loved by buyers, renters, and owners
        </h2>
      </Reveal>

      {/* 3D perspective marquee (full-bleed, no frame) */}
      <div
        className="hiw-3d-stage relative mx-auto mt-12 flex h-[520px] w-full max-w-6xl items-center justify-center overflow-hidden sm:h-[600px]"
        style={{ perspective: '320px' }}
      >
        <div
          className="flex h-[160%] flex-row items-center gap-4"
          style={{
            transform:
              'translateX(-40px) translateY(0px) translateZ(-90px) rotateX(20deg) rotateY(-10deg) rotateZ(20deg)',
          }}
        >
          <Column items={REVIEWS} duration={34} />
          <Column items={rotate(REVIEWS, 2)} reverse duration={40} />
          <Column items={rotate(REVIEWS, 4)} duration={36} />
          <Column items={rotate(REVIEWS, 6)} reverse duration={42} />
        </div>

        {/* Edge fades that blend into the page background */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-[#fafaf8]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-[#fafaf8]" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1/5 bg-gradient-to-r from-[#fafaf8]" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-1/5 bg-gradient-to-l from-[#fafaf8]" />
      </div>
    </section>
  )
}
