import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { checkRateLimit, isRateLimited } from '@/lib/auth/rateLimit';
import { getClientIp } from '@/lib/http/clientIp';
import { normalizeShortCode } from '@/lib/chipOrders/shortCode';
import { getChipOrderTrackViewByCode } from '@/lib/db/chipOrders';
import { ChipOrderTrack } from '@/components/chip-order/ChipOrderTrack';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// /t/<code> — PUBLIC. The SHORT tracking link of a chip order (29/11/2026,
// Ronen: the long link filled the screen in WhatsApp). <code> is the order's
// short_code — 10 characters with no look-alikes, made by the database. It
// opens the SAME read-only tracking page as /chip-order/track/<token>
// (ChipOrderTrack) and nothing else: no payment route takes a short code.
//
// A code is shorter than the token (31^10 ≈ 8 × 10^14 against 2^256), so
// guessing is counted, per visitor address (getClientIp — nginx's X-Real-IP):
//   · a request whose code is malformed, or names no order, is a FAILED
//     attempt and is recorded;
//   · once an address has FAILED_MAX failed attempts inside the window, every
//     /t/* request from it — one with a real code too — gets the neutral
//     answer, until the window slides;
//   · a request that finds its order records nothing: a resident who opens
//     their own link again and again (the page refreshes itself after a
//     payment) is never locked out by it.
// A wrong code, a malformed code and a limited address all get the SAME
// answer an unknown long token gets — notFound() — so the page tells a
// guesser nothing, not even that it stopped listening.

/** Failed attempts one address may make … */
const FAILED_MAX = 10;
/** … inside this many seconds. */
const FAILED_WINDOW_SEC = 10 * 60;

export default async function ShortTrackPage({
  params, searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ paid?: string; cancelled?: string }>;
}) {
  const { code: raw } = await params;
  const sp = await searchParams;
  const limit = { max: FAILED_MAX, windowSec: FAILED_WINDOW_SEC };
  const bucket = `chip-order:short-link:failed:ip:${getClientIp(await headers())}`;

  // An address at its limit learns nothing — the order is not even looked up.
  if (await isRateLimited(bucket, limit)) notFound();

  const code = normalizeShortCode(raw);
  const view = code ? await getChipOrderTrackViewByCode(code) : null;
  if (!view || !code) {
    await checkRateLimit(bucket, limit); // records the failed attempt
    notFound();
  }
  return (
    <ChipOrderTrack
      view={view}
      reload={() => getChipOrderTrackViewByCode(code)}
      paid={sp.paid === '1'}
      cancelled={sp.cancelled === '1'}
    />
  );
}
