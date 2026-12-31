import { SEED_TRANSACTIONS } from '@/lib/data/seed'
import { OfferDetailClient } from '@/components/app/offer-detail-client'

export function generateStaticParams() {
  return SEED_TRANSACTIONS.map((tx) => ({ id: tx.id }))
}

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <OfferDetailClient id={id} />
}
