import { useState, useSyncExternalStore } from 'react';
import { getStoredConsent, setStoredConsent, type CookieConsentChoice } from './adsenseRuntime';

function subscribe(onChange: () => void) {
  window.addEventListener('catavor:consent-updated', onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener('catavor:consent-updated', onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function CookiePreferences() {
  const choice = useSyncExternalStore(subscribe, getStoredConsent, () => null);
  const [saveFailed, setSaveFailed] = useState(false);
  if (!choice) return null;

  const choose = (next: CookieConsentChoice) => setSaveFailed(!setStoredConsent(next));
  return (
    <details style={{ maxWidth: '100%', fontSize: '0.8rem', lineHeight: 1.5 }}>
      <summary style={{ cursor: 'pointer', minHeight: 44, lineHeight: '44px', fontWeight: 600 }}>
        Preferensi cookie
      </summary>
      <div style={{ maxWidth: '22rem', paddingBottom: '0.5rem' }}>
        <p role="status" style={{ margin: '0 0 0.5rem' }}>
          {saveFailed
            ? 'Pilihan tidak dapat disimpan. Analitik dinonaktifkan di halaman ini. Periksa pengaturan penyimpanan browser sebelum berkunjung lagi.'
            : choice === 'accepted'
              ? 'Anda mengizinkan cookie untuk analitik dan personalisasi iklan.'
              : 'Hanya cookie penting yang diizinkan. Terima semua untuk mengizinkan analitik dan personalisasi iklan.'}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {(['essential_only', 'accepted'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={choice === value} onClick={() => choose(value)}
              style={{ minHeight: 44, font: 'inherit', fontWeight: choice === value ? 700 : 500,
                cursor: 'pointer', color: 'inherit', background: 'transparent', padding: '0.4rem 0.65rem',
                border: '1px solid currentColor', borderRadius: '0.5rem' }}>
              {value === 'accepted' ? 'Terima semua' : 'Hanya yang penting'}
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
