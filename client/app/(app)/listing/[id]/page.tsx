import { SEED_LISTINGS } from '@/lib/data/seed'
import { ListingDetailClient } from '@/components/app/listing-detail-client'

export function generateStaticParams() {
  return SEED_LISTINGS.map((l) => ({ id: l.id }))
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ListingDetailClient id={id} />
}
