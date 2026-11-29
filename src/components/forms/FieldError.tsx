import { cn } from '@/lib/utils';

// A field's own error message (28/11/2026, Ronen: "every field says what is
// wrong with it"). One sentence directly under the field; the field itself
// turns pink-red (FIELD_INVALID_CLASS — DESIGN.md's error state) and is tied to
// the message for a screen reader (fieldErrorAria: aria-invalid +
// aria-describedby). The text is always there: colour is never the only signal.
// Generic on purpose — the public order page (/chip-order) and the reception
// issue window both use it; a screen with its own skin passes its own class.

/** The id of a field's message element. */
export const fieldErrorId = (fieldId: string) => `${fieldId}-err`;

/** DESIGN.md's error state of a field (border + fill). */
export const FIELD_INVALID_CLASS = 'border-red-400 bg-red-50';

/** aria-invalid + aria-describedby of a field that may have an error. Keeps a
 *  description the field already has (`describedBy`, e.g. a hint line). For
 *  a control whose role takes no aria-invalid (a button), pass invalid: false
 *  through `withInvalid`. */
export function fieldErrorAria(
  fieldId: string,
  error: string | null | undefined,
  opts: { describedBy?: string | null; withInvalid?: boolean } = {},
): { 'aria-invalid'?: true; 'aria-describedby'?: string } {
  const ids = [opts.describedBy, error ? fieldErrorId(fieldId) : null].filter(Boolean).join(' ');
  return {
    ...(error && opts.withInvalid !== false ? { 'aria-invalid': true as const } : {}),
    ...(ids ? { 'aria-describedby': ids } : {}),
  };
}

export function FieldError({
  fieldId, message, className, testId,
}: {
  /** The id of the field the message belongs to (the message's id is fieldErrorId of it). */
  fieldId: string;
  message: string | null | undefined;
  /** A skin of its own (the public page's `cr-err`); default: small red text. */
  className?: string;
  testId?: string;
}) {
  if (!message) return null;
  return (
    <span
      id={fieldErrorId(fieldId)}
      className={className ?? cn('block text-[12.5px] font-semibold leading-snug text-red-600')}
      data-testid={testId}
    >
      {message}
    </span>
  );
}
