import React from 'react';
import { Check, Layers } from 'lucide-react';
import {
  formatCouponPlanNames,
  normalizeCouponPlanCodes,
  resolvePlanDisplayLabel,
  type CouponPlanOption,
} from './couponPlanScope';

export interface CouponPlanScopePickerProps {
  value: string[];
  onChange: (nextPlans: string[]) => void;
  plans: CouponPlanOption[];
  loadingPlans?: boolean;
  isDark?: boolean;
  minTouchHeight?: number;
  surfaceColor?: string;
  cardAltColor?: string;
  borderColor?: string;
  textPrimaryColor?: string;
  textSecondaryColor?: string;
}

export const CouponPlanScopePicker: React.FC<CouponPlanScopePickerProps> = ({
  value,
  onChange,
  plans,
  loadingPlans = false,
  isDark = false,
  minTouchHeight = 44,
  surfaceColor,
  cardAltColor,
  borderColor,
  textPrimaryColor,
  textSecondaryColor,
}) => {
  const selectedCodes = normalizeCouponPlanCodes(value);
  const allPlansSelected = selectedCodes.length === 0;

  const surface = surfaceColor ?? 'var(--bg-card, #ffffff)';
  const cardAlt = cardAltColor ?? (isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc');
  const border = borderColor ?? 'var(--border-light, #cbd5e1)';
  const textPrimary = textPrimaryColor ?? 'var(--text-primary, #0f172a)';
  const textSecondary = textSecondaryColor ?? 'var(--text-muted, #64748b)';

  const activeAccent = isDark ? '#38bdf8' : '#0369a1';
  const activeBg = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(3, 105, 161, 0.1)';
  const allAccent = isDark ? '#34d399' : '#047857';
  const allBg = isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.1)';

  const handleTogglePlan = (code: string) => {
    const clean = code.toLowerCase();
    if (selectedCodes.includes(clean)) {
      onChange(selectedCodes.filter((c) => c !== clean));
      return;
    }
    onChange([...selectedCodes, clean]);
  };

  return (
    <div
      style={{
        padding: '0.75rem 0.85rem',
        borderRadius: '0.6rem',
        backgroundColor: cardAlt,
        border: `1px solid ${border}`,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.55rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <Layers size={14} color={activeAccent} />
          <span>Berlaku untuk Paket Langganan</span>
          <span style={{ fontSize: '0.68rem', fontWeight: 600, color: textSecondary }}>(Opsional)</span>
        </span>
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 800,
            padding: '0.15rem 0.55rem',
            borderRadius: '999px',
            backgroundColor: allPlansSelected ? allBg : activeBg,
            color: allPlansSelected ? allAccent : activeAccent,
            border: `1px solid ${allPlansSelected ? 'rgba(16, 185, 129, 0.3)' : 'rgba(2, 132, 199, 0.3)'}`,
          }}
        >
          {allPlansSelected ? 'Semua Paket' : `${selectedCodes.length} Paket Dipilih`}
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
        <button
          type="button"
          onClick={() => onChange([])}
          style={{
            minHeight: `${minTouchHeight}px`,
            padding: '0.45rem 0.8rem',
            borderRadius: '0.5rem',
            border: `1.5px solid ${allPlansSelected ? allAccent : border}`,
            backgroundColor: allPlansSelected ? allBg : surface,
            color: allPlansSelected ? allAccent : textSecondary,
            fontSize: '0.76rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
          }}
        >
          {allPlansSelected && <Check size={14} />}
          <span>Semua Paket Berbayar</span>
        </button>

        {plans.map((plan) => {
          const isSelected = selectedCodes.includes(plan.code.toLowerCase());
          const unitPrice = Number(plan.effective_price_monthly ?? plan.price_monthly ?? 0);
          return (
            <button
              key={plan.code}
              type="button"
              onClick={() => handleTogglePlan(plan.code)}
              style={{
                minHeight: `${minTouchHeight}px`,
                padding: '0.45rem 0.8rem',
                borderRadius: '0.5rem',
                border: `1.5px solid ${isSelected ? activeAccent : border}`,
                backgroundColor: isSelected ? activeBg : surface,
                color: isSelected ? activeAccent : textPrimary,
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              {isSelected && <Check size={14} />}
              <span>{plan.name || resolvePlanDisplayLabel(plan.code, plans)}</span>
              {unitPrice > 0 && (
                <span style={{ fontSize: '0.68rem', fontWeight: 600, color: isSelected ? activeAccent : textSecondary, opacity: 0.9 }}>
                  (Rp {unitPrice.toLocaleString('id-ID')})
                </span>
              )}
              {plan.is_active === false && (
                <span style={{ fontSize: '0.65rem', color: '#ef4444' }}>(Nonaktif)</span>
              )}
            </button>
          );
        })}

        {loadingPlans && plans.length === 0 && (
          <span style={{ fontSize: '0.72rem', color: textSecondary, alignSelf: 'center' }}>
            Memuat daftar paket...
          </span>
        )}
      </div>

      <span style={{ fontSize: '0.69rem', color: textSecondary, lineHeight: 1.4 }}>
        {allPlansSelected
          ? 'Default aktif: kupon dapat dipakai untuk semua paket berbayar yang tersedia.'
          : `Kupon dibatasi khusus untuk: ${formatCouponPlanNames(selectedCodes, plans).join(', ')}.`}
      </span>
    </div>
  );
};

export const CouponPlanBadges: React.FC<{
  applicablePlans?: string[] | null;
  plans: CouponPlanOption[];
  isDark?: boolean;
}> = ({ applicablePlans, plans, isDark = false }) => {
  const codes = normalizeCouponPlanCodes(applicablePlans);
  if (codes.length === 0) {
    return (
      <span
        style={{
          fontSize: '0.66rem',
          fontWeight: 700,
          padding: '0.14rem 0.5rem',
          borderRadius: '999px',
          backgroundColor: isDark ? 'rgba(148, 163, 184, 0.14)' : '#f1f5f9',
          color: isDark ? '#cbd5e1' : '#475569',
          border: `1px solid ${isDark ? 'rgba(148, 163, 184, 0.28)' : '#cbd5e1'}`,
          display: 'inline-flex',
          alignItems: 'center',
        }}
      >
        Semua Paket
      </span>
    );
  }

  return (
    <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.28rem', alignItems: 'center' }}>
      {codes.map((code) => (
        <span
          key={code}
          style={{
            fontSize: '0.66rem',
            fontWeight: 800,
            padding: '0.14rem 0.5rem',
            borderRadius: '999px',
            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(3, 105, 161, 0.1)',
            color: isDark ? '#38bdf8' : '#0369a1',
            border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.32)' : 'rgba(3, 105, 161, 0.28)'}`,
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          {resolvePlanDisplayLabel(code, plans)}
        </span>
      ))}
    </div>
  );
};
