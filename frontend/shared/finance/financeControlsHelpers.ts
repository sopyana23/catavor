import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

export type FinanceSection = 'orders' | 'plans' | 'settings' | 'coupons';

function readFinanceSection(
  settings: boolean,
  coupons: boolean,
  orders: boolean,
  plans: boolean,
): FinanceSection {
  const sub = new URLSearchParams(window.location.search).get('sub');
  if (sub === 'orders' && orders) return 'orders';
  if (sub === 'plans' && plans) return 'plans';
  if (sub === 'settings' && settings) return sub;
  if (sub === 'coupons' && coupons) return sub;
  if (orders) return 'orders';
  if (plans) return 'plans';
  if (settings) return 'settings';
  if (coupons) return 'coupons';
  return 'orders';
}

export function useFinanceSection(
  active: boolean,
  settings: boolean,
  coupons: boolean,
  orders = true,
  plans = false,
) {
  const [section, setSection] = useState<FinanceSection>(() =>
    readFinanceSection(settings, coupons, orders, plans),
  );
  const [prevSyncKey, setPrevSyncKey] = useState({ active, settings, coupons, orders, plans });
  if (
    prevSyncKey.active !== active ||
    prevSyncKey.settings !== settings ||
    prevSyncKey.coupons !== coupons ||
    prevSyncKey.orders !== orders ||
    prevSyncKey.plans !== plans
  ) {
    setPrevSyncKey({ active, settings, coupons, orders, plans });
    if (active) {
      setSection(readFinanceSection(settings, coupons, orders, plans));
    }
  }

  useEffect(() => {
    if (!active) return;
    const sync = () => setSection(readFinanceSection(settings, coupons, orders, plans));
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [active, settings, coupons, orders, plans]);

  function select(next: FinanceSection) {
    if (section === next) return;
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'finance');
    url.searchParams.set('sub', next);
    for (const key of ['q', 'status', 'channel', 'type', 'page', 'limit']) {
      url.searchParams.delete(key);
    }
    window.history.pushState(window.history.state, '', url);
    window.dispatchEvent(new Event('catavor:finance-query'));
    setSection(next);
  }
  return [section, select] as const;
}

export function resolvePickerFamilyState(
  value: string,
  gatewayEnabled?: string,
  manualEnabled?: string,
) {
  const cleanMode = String(value || 'gateway_aulaa').trim().toLowerCase();
  const isMaintenance = cleanMode === 'maintenance';
  const gwOn =
    gatewayEnabled === '1' || gatewayEnabled === '0'
      ? gatewayEnabled === '1'
      : cleanMode === 'gateway_aulaa' ||
        cleanMode === 'combined' ||
        cleanMode === 'hybrid' ||
        cleanMode === 'all' ||
        cleanMode === 'maintenance';
  const manOn =
    manualEnabled === '1' || manualEnabled === '0'
      ? manualEnabled === '1'
      : cleanMode === 'combined' ||
        cleanMode === 'hybrid' ||
        cleanMode === 'all' ||
        cleanMode.startsWith('manual');
  return { isMaintenance, gwOn, manOn };
}

export function derivePaymentSystemMode(
  gwOn: boolean,
  manOn: boolean,
  isMaintenance: boolean,
  currentMode?: string,
): string {
  if (isMaintenance) return 'maintenance';
  if (gwOn && manOn) return 'combined';
  if (gwOn) return 'gateway_aulaa';
  const clean = String(currentMode || '').trim().toLowerCase();
  if (clean === 'manual_bank' || clean === 'manual_ewallet' || clean === 'manual_qris') {
    return clean;
  }
  return 'manual_qris';
}

export function financeColors(
  isDark: boolean,
  theme: {
    card: string;
    cardAlt: string;
    border: string;
    textPrimary: string;
    textSecondary: string;
  },
) {
  return {
    '--fin-surface': theme.card,
    '--fin-alt': theme.cardAlt,
    '--fin-line': theme.border,
    '--fin-ink': theme.textPrimary,
    '--fin-muted': theme.textSecondary,
    '--fin-accent': isDark ? '#6ee7b7' : '#06654e',
    '--fin-action-text': isDark ? '#0b211a' : '#ffffff',
  } as CSSProperties;
}
