export interface PaymentUiPalette {
  label: string;
  surface: string;
  boxSurface: string;
  cardBg: string;
  border: string;
  innerBorder: string;
  textPrimary: string;
  textSecondary: string;
  activeCardBg: (accentHex: string) => string;
  actionBtnBg: (accentHex: string) => string;
  actionBtnBorder: (accentHex: string) => string;
  actionBtnText: (lightAccentText: string, darkAccentText: string) => string;
}

/**
 * Resolves high-contrast colors for shared payment selectors and destination cards.
 * When `isDark` is omitted (`undefined`), colors bind dynamically to Catavor's
 * active theme CSS custom properties (`--bg-card`, `--text-primary`, `--border-light`, etc.).
 */
export function resolvePaymentUiPalette(isDark?: boolean): PaymentUiPalette {
  if (isDark === true) {
    return {
      label: '#cbd5e1',
      surface: '#111c33',
      boxSurface: '#0f172a',
      cardBg: '#16223a',
      border: '#334155',
      innerBorder: '#475569',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1',
      activeCardBg: (accentHex) => `color-mix(in srgb, ${accentHex} 22%, #0f172a)`,
      actionBtnBg: (accentHex) => `color-mix(in srgb, ${accentHex} 20%, #0f172a)`,
      actionBtnBorder: (accentHex) => `color-mix(in srgb, ${accentHex} 45%, #334155)`,
      actionBtnText: (_light, dark) => dark,
    };
  }

  if (isDark === false) {
    return {
      label: '#334155',
      surface: '#ffffff',
      boxSurface: '#f8fafc',
      cardBg: '#ffffff',
      border: '#cbd5e1',
      innerBorder: '#cbd5e1',
      textPrimary: '#0f172a',
      textSecondary: '#475569',
      activeCardBg: (accentHex) => `color-mix(in srgb, ${accentHex} 10%, #ffffff)`,
      actionBtnBg: (accentHex) => `color-mix(in srgb, ${accentHex} 10%, #ffffff)`,
      actionBtnBorder: (accentHex) => `color-mix(in srgb, ${accentHex} 35%, #cbd5e1)`,
      actionBtnText: (light) => light,
    };
  }

  // Auto mode: dynamically follows the host container's CSS theme tokens (Light, Cream, Rose, Dark, Slate, Purple).
  return {
    label: 'var(--text-secondary, #334155)',
    surface: 'var(--bg-card, #ffffff)',
    boxSurface: 'var(--bg-inset, var(--bg-deep, #f8fafc))',
    cardBg: 'var(--bg-card, #ffffff)',
    border: 'var(--border-light, #cbd5e1)',
    innerBorder: 'var(--border-light, #cbd5e1)',
    textPrimary: 'var(--text-primary, #0f172a)',
    textSecondary: 'var(--text-secondary, #475569)',
    activeCardBg: (accentHex) => `color-mix(in srgb, ${accentHex} 12%, var(--bg-card, #ffffff))`,
    actionBtnBg: (accentHex) => `color-mix(in srgb, ${accentHex} 12%, var(--bg-card, #ffffff))`,
    actionBtnBorder: (accentHex) => `color-mix(in srgb, ${accentHex} 42%, var(--border-light, #cbd5e1))`,
    actionBtnText: (lightAccentText) => `color-mix(in srgb, ${lightAccentText} 55%, var(--text-primary, #0f172a))`,
  };
}
