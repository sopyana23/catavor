/**
 * Safe single-pass HTML entity decoder for display contexts where backend
 * sanitizers (e.g. bluemonday) HTML-escape reserved characters such as `&`, `<`,
 * `>`, `"`, and `'`.
 *
 * SECURITY:
 * - Only intended for React text nodes / plain-text builders / URLs passed to
 *   `checkUrlSecurity()`. NEVER pass decoded output into `dangerouslySetInnerHTML`.
 * - Decodes in a single regex pass so doubly-encoded strings (e.g. `&amp;lt;`)
 *   decode once (`&lt;`) without re-triggering a second decode pass.
 */

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

const ENTITY_PATTERN = /&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos|nbsp);/gi;

function decodeNumericEntity(token: string): string | null {
  const isHex = token.startsWith('#x') || token.startsWith('#X');
  const rawDigits = isHex ? token.slice(2) : token.slice(1);
  const codePoint = parseInt(rawDigits, isHex ? 16 : 10);
  // Reject invalid Unicode scalar values and surrogate range to prevent RangeError or malformed output.
  if (
    !Number.isFinite(codePoint) ||
    codePoint <= 0 ||
    codePoint > 0x10ffff ||
    (codePoint >= 0xd800 && codePoint <= 0xdfff)
  ) {
    return null;
  }
  try {
    return String.fromCodePoint(codePoint);
  } catch {
    return null;
  }
}

export function decodeHtmlEntities(input: string | null | undefined): string {
  if (!input || typeof input !== 'string') return '';
  if (!input.includes('&')) return input;

  return input.replace(ENTITY_PATTERN, (fullMatch, token: string) => {
    if (token.startsWith('#')) {
      return decodeNumericEntity(token) ?? fullMatch;
    }
    const decoded = NAMED_HTML_ENTITIES[token.toLowerCase()];
    return decoded !== undefined ? decoded : fullMatch;
  });
}
