'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { ListingDetailClient } from '@/components/app/listing-detail-client'
import { PageSkeleton } from '@/components/ui/page-skeleton'

function PreviewContent() {
  const params = useSearchParams()
  const id = params.get('id') ?? ''
  return <ListingDetailClient id={id} />
}

export default function MyListingPreviewPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageSkeleton variant="detail" />
        </>
      }
    >
      <PreviewContent />
    </Suspense>
  )
}
