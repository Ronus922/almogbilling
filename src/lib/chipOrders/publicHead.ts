import type { Metadata, Viewport } from 'next';

// The <head> of the PUBLIC chip-order pages — one definition for both route
// trees that serve them: /chip-order (the order page and the long tracking
// link) and /t (the short tracking link, 29/11/2026). The point of sharing it:
// `robots: noindex, nofollow` can never be on one tree and not on the other.

export const CHIP_ORDER_METADATA: Metadata = {
  title: 'הזמנת כרטיסי בקרת כניסה — בניין אלמוג',
  description: 'הזמנה ותשלום של צ׳יפים למעלית',
  robots: { index: false, follow: false },
};

export const CHIP_ORDER_VIEWPORT: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#3D5AFE',
};
