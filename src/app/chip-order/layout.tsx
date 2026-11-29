import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { CHIP_ORDER_METADATA, CHIP_ORDER_VIEWPORT } from '@/lib/chipOrders/publicHead';

// /chip-order — the PUBLIC chip-order page and its tracking page. Its own route
// tree, a sibling of (app) like /portal and /quote: no staff shell, no
// assistant, and no session — the proxy matcher (src/proxy.ts) never covers it.
// RTL, fonts and the Toaster come from the root layout.

// The head is shared with /t — the short tracking link (src/app/t/layout.tsx).
export const metadata: Metadata = CHIP_ORDER_METADATA;
export const viewport: Viewport = CHIP_ORDER_VIEWPORT;

export default function ChipOrderLayout({ children }: { children: ReactNode }) {
  return children;
}
