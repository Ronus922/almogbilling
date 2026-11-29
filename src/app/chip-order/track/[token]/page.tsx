import { notFound } from 'next/navigation';
import { getChipOrderTrackView } from '@/lib/db/chipOrders';
import { ChipOrderTrack } from '@/components/chip-order/ChipOrderTrack';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// /chip-order/track/<token> — PUBLIC. The LONG tracking link: the one in the
// messages sent until 29/11/2026, and where a payment page returns the
// customer (?paid=1 / ?cancelled=1). The token is 32 random bytes. Since
// 29/11/2026 the messages carry the short link (/t/<code>, src/app/t/[code]);
// both open the same page — src/components/chip-order/ChipOrderTrack.tsx.

export default async function ChipOrderTrackPage({
  params, searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ paid?: string; cancelled?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const view = await getChipOrderTrackView(token);
  if (!view) notFound();
  return (
    <ChipOrderTrack
      view={view}
      reload={() => getChipOrderTrackView(token)}
      paid={sp.paid === '1'}
      cancelled={sp.cancelled === '1'}
    />
  );
}
