import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { CHIP_ORDER_METADATA, CHIP_ORDER_VIEWPORT } from '@/lib/chipOrders/publicHead';

// /t/<code> — the SHORT tracking link of a chip order (29/11/2026). The same
// public page as /chip-order/track/<token>, so the same head: the title, the
// theme colour and — the point — `robots: noindex, nofollow`. A sibling of
// (app) like /chip-order: no staff shell, no session; the proxy matcher
// (src/proxy.ts) never covers it.

export const metadata: Metadata = CHIP_ORDER_METADATA;
export const viewport: Viewport = CHIP_ORDER_VIEWPORT;

export default function ShortTrackLayout({ children }: { children: ReactNode }) {
  return children;
}
