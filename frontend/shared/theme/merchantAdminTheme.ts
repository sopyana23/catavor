import { useCallback, useEffect, useState } from 'react';
import {
  MERCHANT_ADMIN_THEME_EVENT,
  MERCHANT_ADMIN_THEME_STORAGE_KEY,
  applyMerchantAdminTheme,
  normalizeMerchantAdminThemeMode,
  readMerchantAdminTheme,
  resolveMerchantAdminDataTheme,
  writeMerchantAdminTheme,
  type MerchantAdminDataTheme,
  type MerchantAdminThemeMode,
} from './merchantAdminThemeCore';

export * from './merchantAdminThemeCore';

export interface UseMerchantAdminThemeResult {
  themeMode: MerchantAdminThemeMode;
  isDarkAdmin: boolean;
  adminDataTheme: MerchantAdminDataTheme;
  setThemeMode: (mode: MerchantAdminThemeMode) => void;
  toggleThemeMode: () => void;
}

/**
 * React hook managing Merchant Admin Light/Dark preference with:
 * - Default `'light'` (Platform Blue-White matching Landing Page)
 * - Persistence in `localStorage` (`catavor_merchant_admin_theme`)
 * - Intra-tab sync via custom event & cross-tab sync via `storage` event
 * - Automatic document `data-theme` synchronization while `isActive` is true
 */
export function useMerchantAdminTheme(isActive = true): UseMerchantAdminThemeResult {
  const [themeMode, setThemeModeState] = useState<MerchantAdminThemeMode>(() =>
    readMerchantAdminTheme(),
  );

  const setThemeMode = useCallback(
    (next: MerchantAdminThemeMode) => {
      const normalized = writeMerchantAdminTheme(next);
      setThemeModeState(normalized);
      if (isActive) {
        applyMerchantAdminTheme(normalized);
      }
    },
    [isActive],
  );

  const toggleThemeMode = useCallback(() => {
    setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  }, [setThemeMode, themeMode]);

  useEffect(() => {
    if (isActive) {
      applyMerchantAdminTheme(themeMode);
    }
  }, [isActive, themeMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleCustom = (ev: Event) => {
      const detailMode = (ev as CustomEvent<{ mode?: string }>).detail?.mode;
      const next = normalizeMerchantAdminThemeMode(detailMode ?? readMerchantAdminTheme());
      setThemeModeState(next);
    };
    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === MERCHANT_ADMIN_THEME_STORAGE_KEY) {
        setThemeModeState(normalizeMerchantAdminThemeMode(ev.newValue));
      }
    };
    window.addEventListener(MERCHANT_ADMIN_THEME_EVENT, handleCustom as EventListener);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(MERCHANT_ADMIN_THEME_EVENT, handleCustom as EventListener);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return {
    themeMode,
    isDarkAdmin: themeMode === 'dark',
    adminDataTheme: resolveMerchantAdminDataTheme(themeMode),
    setThemeMode,
    toggleThemeMode,
  };
}
