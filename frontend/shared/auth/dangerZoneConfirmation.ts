export type DangerZoneConfirmationMode = 'phrase' | 'slug';

export interface DangerZoneConfirmationEvaluation {
  matched: boolean;
  showMismatch: boolean;
  borderColor: string;
  hintText: string | null;
  hintTone: 'neutral' | 'success' | 'error';
}

export function evaluateDangerZoneConfirmation(
  typedValue: string,
  expectedValue: string,
  mode: DangerZoneConfirmationMode = 'phrase',
): DangerZoneConfirmationEvaluation {
  const trimmed = String(typedValue || '').trim();
  const expected = String(expectedValue || '').trim();

  if (!trimmed) {
    return {
      matched: false,
      showMismatch: false,
      borderColor: 'var(--border-light, rgba(255,255,255,0.12))',
      hintText: null,
      hintTone: 'neutral',
    };
  }

  if (mode === 'slug' ? trimmed.toLowerCase() === expected.toLowerCase() : trimmed === expected) {
    return {
      matched: true,
      showMismatch: false,
      borderColor: '#10b981',
      hintText: 'Konfirmasi sesuai.',
      hintTone: 'success',
    };
  }

  if (mode === 'phrase') {
    const sameLettersWrongCase = trimmed.toUpperCase() === expected.toUpperCase();
    return {
      matched: false,
      showMismatch: true,
      borderColor: '#ef4444',
      hintText: sameLettersWrongCase
        ? `Gunakan huruf kapital semua: ketik persis ${expected}.`
        : `Belum sesuai — ketik persis ${expected} (huruf kapital semua).`,
      hintTone: 'error',
    };
  }

  return {
    matched: false,
    showMismatch: true,
    borderColor: '#ef4444',
    hintText: `Belum sesuai — ketik persis ${expected}.`,
    hintTone: 'error',
  };
}
