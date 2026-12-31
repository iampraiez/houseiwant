'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { OfferDetailClient } from '@/components/app/offer-detail-client'
import { PageSkeleton } from '@/components/ui/page-skeleton'

function DynamicOfferViewContent() {
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''
  return <OfferDetailClient id={id} />
}

export default function DynamicOfferViewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DynamicOfferViewContent />
    </Suspense>
  )
}
