import type React from 'react';

export function catalogInvalidInputStyle(hasError?: string | null): React.CSSProperties | undefined {
  if (!hasError) return undefined;
  return {
    borderColor: '#ef4444',
    boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.12)',
  };
}
