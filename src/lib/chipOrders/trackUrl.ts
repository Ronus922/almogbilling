import 'server-only';
import { appUrl } from '@/lib/config';
import { chipOrderShortPath } from './shortCode';

/**
 * The tracking link of a chip order, as every message and the confirmation
 * screen show it: the SHORT form since 29/11/2026 —
 * https://<site>/t/<the order's short code>. (The long
 * /chip-order/track/<token> links that were sent before still open the same
 * page; nothing builds them any more.)
 *
 * A module of its own, apart from notify.ts: the public order route answers
 * with this link too, and must not load the mail / WhatsApp senders for it.
 */
export function chipOrderTrackUrl(shortCode: string): string {
  return `${appUrl()}${chipOrderShortPath(shortCode)}`;
}
