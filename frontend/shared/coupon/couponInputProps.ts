import type React from 'react';

/**
 * Normalizes a coupon / voucher code safely for display or submission.
 * When `stripInvalidChars` is true, restricts characters to `[A-Z0-9_-]`.
 */
export function normalizeCouponCode(raw: string, stripInvalidChars = false): string {
  const upper = raw.trim().toUpperCase();
  return stripInvalidChars ? upper.replace(/[^A-Z0-9_-]/g, '') : upper;
}

/**
 * Shared IME-safe & mobile-keyboard-safe props for voucher/coupon `<input>` fields
 * across Desktop, Tablet, and Mobile.
 *
 * Root cause prevented:
 * Mutating `e.target.value` via `.toUpperCase()` / `.replace(...)` inside `onChange`
 * corrupts Android/iOS soft-keyboard IME composition spans (e.g. Gboard composing
 * "gratispro"), causing the composing prefix ("GRATIS") to be discarded and leaving
 * only the trailing syllable ("PRO"). Visual uppercase is handled via CSS
 * `textTransform: 'uppercase'`, while canonical uppercase normalization runs safely
 * on `onBlur` and form submit.
 */
export function buildCouponInputProps(
  onValueChange: (val: string) => void,
  options?: {
    stripInvalidChars?: boolean;
    onAfterChange?: () => void;
  },
) {
  const stripInvalid = Boolean(options?.stripInvalidChars);
  return {
    type: 'text' as const,
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'characters',
    spellCheck: false,
    enterKeyHint: 'done' as const,
    inputMode: 'text' as const,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      onValueChange(e.target.value);
      options?.onAfterChange?.();
    },
    onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement>) => {
      onValueChange(normalizeCouponCode(e.currentTarget.value, stripInvalid));
    },
    onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
      const normalized = normalizeCouponCode(e.currentTarget.value, stripInvalid);
      if (normalized !== e.currentTarget.value) {
        onValueChange(normalized);
      }
    },
  };
}
