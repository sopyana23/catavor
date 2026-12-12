import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Crown,
  HardDrive,
  Layers,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Star,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  buildDefaultFeaturesFromQuotas,
  formatRupiahPlain,
  formatStorageQuota,
  getPlanFeaturesList,
  resolvePlanHighlight,
  resolvePlanPricing,
  validatePlanEditorDraft,
  type DynamicSubscriptionPlan,
  type PlanFeatureItem,
} from './planHelpers';

export interface AdminSubscriptionPlansConsoleProps {
  device: 'desktop' | 'tablet' | 'mobile';
  isDark: boolean;
  token: string | null;
  theme?: Partial<{
    card: string;
    cardAlt: string;
    border: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    inputBg: string;
    inputBorder: string;
    primary: string;
    primaryGlow: string;
    surface: string;
    cardShadow: string;
  }>;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info' | any) => void;
}

interface PlanDraftState {
  code: string;
  version: number;
  name: string;
  badgeLabel: string;
  description: string;
  priceMonthly: number;
  promoEnabled: boolean;
  promoPriceMonthly: number;
  promoLabel: string;
  promoStartsAt: string;
  promoEndsAt: string;
  isHighlighted: boolean;
  isUnlimitedItems: boolean;
  maxItems: number;
  storageMB: number;
  maxImagesPerItem: number;
  hasCustomDomain: boolean;
  hasVerifiedBadge: boolean;
  hasPrioritySearch: boolean;
  hasPrioritySupport: boolean;
  features: PlanFeatureItem[];
}

function isoToLocalDatetimeInput(raw?: string | null): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localDatetimeInputToIso(raw: string): string | null {
  const clean = raw.trim();
  if (!clean) return null;
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function toDraft(plan: DynamicSubscriptionPlan): PlanDraftState {
  const hasPromo = plan.promo_price_monthly != null && Number(plan.promo_price_monthly) > 0;
  return {
    code: plan.code,
    version: Math.max(1, Number(plan.version || 1)),
    name: plan.name || '',
    badgeLabel: plan.badge_label || '',
    description: plan.description || '',
    priceMonthly: Math.max(0, Math.round(Number(plan.price_monthly || 0))),
    promoEnabled: plan.code !== 'free' && hasPromo,
    promoPriceMonthly: hasPromo ? Math.max(0, Math.round(Number(plan.promo_price_monthly || 0))) : 0,
    promoLabel: plan.promo_label || '',
    promoStartsAt: isoToLocalDatetimeInput(plan.promo_starts_at),
    promoEndsAt: isoToLocalDatetimeInput(plan.promo_ends_at),
    isHighlighted: Boolean(plan.is_highlighted),
    isUnlimitedItems: Number(plan.max_items) === -1,
    maxItems: Number(plan.max_items) === -1 ? 150 : Math.max(1, Number(plan.max_items || 15)),
    storageMB: Math.max(10, Math.round(Number(plan.storage_limit_bytes || 100 * 1024 * 1024) / (1024 * 1024))),
    maxImagesPerItem: Math.max(1, Number(plan.max_images_per_item || 10)),
    hasCustomDomain: Boolean(plan.has_custom_domain),
    hasVerifiedBadge: Boolean(plan.has_verified_badge),
    hasPrioritySearch: Boolean(plan.has_priority_search),
    hasPrioritySupport: Boolean(plan.has_priority_support),
    features: getPlanFeaturesList(plan),
  };
}

function getTierIcon(code: string) {
  if (code === 'pro_business') return Crown;
  if (code === 'pro_starter') return Sparkles;
  return Package;
}

function getTierAccent(code: string, isDark = false) {
  if (code === 'pro_business') return isDark ? '#fbbf24' : '#b45309';
  if (code === 'pro_starter') return isDark ? '#38bdf8' : '#0369a1';
  return isDark ? '#34d399' : '#047857';
}

export const AdminSubscriptionPlansConsole: React.FC<AdminSubscriptionPlansConsoleProps> = ({
  device,
  isDark,
  token: _token,
  theme: rawTheme,
  onToast,
}) => {
  const theme = {
    card: rawTheme?.card || 'var(--bg-card)',
    cardAlt: rawTheme?.cardAlt || 'var(--bg-deep)',
    border: rawTheme?.border || 'var(--border-light)',
    textPrimary: rawTheme?.textPrimary || 'var(--text-primary)',
    textSecondary: rawTheme?.textSecondary || 'var(--text-secondary)',
    textMuted: rawTheme?.textMuted || 'var(--text-muted)',
    inputBg: rawTheme?.inputBg || rawTheme?.cardAlt || 'var(--bg-deep)',
    inputBorder: rawTheme?.inputBorder || rawTheme?.border || 'var(--border-light)',
    primary: rawTheme?.primary || 'var(--primary)',
    primaryGlow: rawTheme?.primaryGlow || 'var(--primary-glow)',
  };
  const [plans, setPlans] = useState<DynamicSubscriptionPlan[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>('pro_starter');
  const [draft, setDraft] = useState<PlanDraftState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [showConfirmSave, setShowConfirmSave] = useState<boolean>(false);
  const [isTabletNarrow, setIsTabletNarrow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 880 : false
  );

  useEffect(() => {
    if (device !== 'tablet' || typeof window === 'undefined') return;
    const onResize = () => setIsTabletNarrow(window.innerWidth < 880);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [device]);

  useEffect(() => {
    if (!showConfirmSave) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) setShowConfirmSave(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showConfirmSave, saving]);

  const touchBtnH = device === 'desktop' ? '40px' : '44px';

  const notify = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (onToast) onToast(msg, type);
  };

  const selectedCodeRef = useRef(selectedCode);
  useLayoutEffect(() => {
    selectedCodeRef.current = selectedCode;
  });

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      const res = await fetch('/api/admin/subscription/plans', {
        credentials: 'include',
        headers,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !Array.isArray(json.data)) {
        throw new Error(json?.message || 'Gagal memuat konfigurasi paket langganan.');
      }
      setPlans(json.data);
      const target =
        json.data.find((p: DynamicSubscriptionPlan) => p.code === selectedCodeRef.current) ||
        json.data[0];
      if (target) {
        setSelectedCode(target.code);
        setDraft(toDraft(target));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memuat paket langganan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchPlans();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchPlans]);

  const handleSelectPlan = (plan: DynamicSubscriptionPlan) => {
    setSelectedCode(plan.code);
    setDraft(toDraft(plan));
    setErrorMsg('');
  };

  const updateDraft = (patch: Partial<PlanDraftState>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setErrorMsg('');
  };

  const handleFeatureChange = (idx: number, patch: Partial<PlanFeatureItem>) => {
    if (!draft) return;
    const next = draft.features.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    updateDraft({ features: next });
  };

  const handleMoveFeature = (idx: number, dir: -1 | 1) => {
    if (!draft) return;
    const target = idx + dir;
    if (target < 0 || target >= draft.features.length) return;
    const next = [...draft.features];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateDraft({ features: next });
  };

  const handleAddFeature = () => {
    if (!draft || draft.features.length >= 12) return;
    updateDraft({
      features: [...draft.features, { label: '', highlight: false, included: true }],
    });
  };

  const handleRemoveFeature = (idx: number) => {
    if (!draft) return;
    updateDraft({ features: draft.features.filter((_, i) => i !== idx) });
  };

  const handleResetFeaturesFromQuota = () => {
    if (!draft) return;
    const generated = buildDefaultFeaturesFromQuotas({
      code: draft.code,
      max_items: draft.isUnlimitedItems ? -1 : draft.maxItems,
      storage_limit_bytes: draft.storageMB * 1024 * 1024,
      max_images_per_item: draft.maxImagesPerItem,
      has_custom_domain: draft.hasCustomDomain,
      has_verified_badge: draft.hasVerifiedBadge,
      has_priority_search: draft.hasPrioritySearch,
      has_priority_support: draft.hasPrioritySupport,
    });
    updateDraft({ features: generated });
  };

  const executeSavePlan = async () => {
    if (!draft || saving) return;

    setSaving(true);
    setErrorMsg('');
    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };
      const isFree = draft.code === 'free';
      const payload = {
        expected_version: draft.version,
        name: draft.name.trim(),
        badge_label: draft.badgeLabel.trim(),
        description: draft.description.trim(),
        price_monthly: isFree ? 0 : draft.priceMonthly,
        promo_price_monthly: !isFree && draft.promoEnabled ? draft.promoPriceMonthly : null,
        promo_label: !isFree && draft.promoEnabled ? draft.promoLabel.trim() : '',
        promo_starts_at: !isFree && draft.promoEnabled ? localDatetimeInputToIso(draft.promoStartsAt) : null,
        promo_ends_at: !isFree && draft.promoEnabled ? localDatetimeInputToIso(draft.promoEndsAt) : null,
        clear_promo: isFree || !draft.promoEnabled,
        is_highlighted: draft.isHighlighted,
        max_items: draft.isUnlimitedItems ? -1 : draft.maxItems,
        storage_limit_bytes: draft.storageMB * 1024 * 1024,
        max_images_per_item: draft.maxImagesPerItem,
        has_custom_domain: draft.hasCustomDomain,
        has_verified_badge: draft.hasVerifiedBadge,
        has_priority_search: draft.hasPrioritySearch,
        has_priority_support: draft.hasPrioritySupport,
        features: draft.features
          .map((f) => ({ ...f, label: f.label.trim() }))
          .filter((f) => f.label.length > 0),
      };

      const res = await fetch(`/api/admin/subscription/plans/${encodeURIComponent(draft.code)}`, {
        method: 'PUT',
        credentials: 'include',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        if (res.status === 409) {
          void fetchPlans();
        }
        throw new Error(json?.message || 'Gagal menyimpan perubahan paket.');
      }

      const updated: DynamicSubscriptionPlan = json.data;
      setPlans((prev) => prev.map((p) => (p.code === updated.code ? updated : p)));
      setDraft(toDraft(updated));
      setShowConfirmSave(false);
      window.dispatchEvent(new Event('catavor_plans_updated'));
      notify(json?.message || 'Konfigurasi paket berhasil disimpan.', 'success');
    } catch (err: any) {
      const msg = err?.message || 'Gagal menyimpan paket.';
      setErrorMsg(msg);
      setShowConfirmSave(false);
      notify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || saving) return;

    const validationErr = validatePlanEditorDraft(draft);
    if (validationErr) {
      setErrorMsg(validationErr);
      notify(validationErr, 'error');
      return;
    }
    setShowConfirmSave(true);
  };

  const previewPricing = draft
    ? resolvePlanPricing({
        code: draft.code,
        price_monthly: draft.priceMonthly,
        promo_price_monthly: draft.promoEnabled ? draft.promoPriceMonthly : null,
        promo_label: draft.promoEnabled ? draft.promoLabel : '',
        promo_starts_at: draft.promoEnabled ? localDatetimeInputToIso(draft.promoStartsAt) : null,
        promo_ends_at: draft.promoEnabled ? localDatetimeInputToIso(draft.promoEndsAt) : null,
      })
    : null;

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    minHeight: touchBtnH,
    padding: '0.55rem 0.75rem',
    borderRadius: '0.6rem',
    backgroundColor: theme.inputBg,
    border: `1px solid ${theme.inputBorder}`,
    color: theme.textPrimary,
    fontSize: '0.84rem',
    boxSizing: 'border-box',
  };

  if (loading && plans.length === 0) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: theme.textMuted, fontSize: '0.86rem' }}>
        Memuat konfigurasi paket langganan...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Top Bar */}
      <div
        style={{
          padding: device === 'mobile' ? '0.95rem' : '1.15rem 1.25rem',
          borderRadius: '0.9rem',
          backgroundColor: theme.card,
          border: `1px solid ${theme.border}`,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '0.65rem',
              backgroundColor: theme.primaryGlow,
              color: theme.primary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Layers size={19} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: theme.textPrimary }}>
              Manajemen Paket, Harga &amp; Promo Coret
            </h3>
            <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.76rem', color: theme.textSecondary }}>
              Perubahan berlaku serentak untuk Landing Page, Pendaftaran, Checkout, dan Modal Upgrade di seluruh perangkat.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchPlans()}
          disabled={loading}
          style={{
            minHeight: touchBtnH,
            padding: '0 0.9rem',
            borderRadius: '0.65rem',
            border: `1px solid ${theme.border}`,
            backgroundColor: theme.cardAlt,
            color: theme.textPrimary,
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Tier Selector Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: device === 'mobile' || (device === 'tablet' && isTabletNarrow) ? '1fr' : 'repeat(3, minmax(0, 1fr))',
          gap: '0.75rem',
        }}
      >
        {plans.map((p) => {
          const active = p.code === selectedCode;
          const Icon = getTierIcon(p.code);
          const accent = getTierAccent(p.code, isDark);
          const pricing = resolvePlanPricing(p);

          return (
            <button
              key={p.code}
              type="button"
              onClick={() => handleSelectPlan(p)}
              style={{
                textAlign: 'left',
                padding: '0.95rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: active ? (isDark ? 'rgba(16, 185, 129, 0.08)' : '#f0fdf4') : theme.card,
                border: active ? `2px solid ${accent}` : `1px solid ${theme.border}`,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
                minHeight: '44px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Icon size={16} style={{ color: accent }} />
                  <span style={{ fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary }}>{p.name}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  {p.is_highlighted && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      fontSize: '0.62rem',
                      fontWeight: 800,
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(245, 158, 11, 0.16)',
                      color: isDark ? '#fbbf24' : '#b45309',
                    }}>
                      <Star size={10} /> Unggulan
                    </span>
                  )}
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: theme.textMuted }}>
                    v{p.version || 1}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', flexWrap: 'wrap' }}>
                {pricing.hasActivePromo && (
                  <span style={{ fontSize: '0.74rem', color: theme.textMuted, textDecoration: 'line-through' }}>
                    {formatRupiahPlain(pricing.compareAtPrice)}
                  </span>
                )}
                <span style={{ fontSize: '1.05rem', fontWeight: 900, color: accent }}>
                  {pricing.effectivePrice === 0 ? 'Gratis' : formatRupiahPlain(pricing.effectivePrice)}
                </span>
                {pricing.hasActivePromo && (
                  <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#ef4444' }}>
                    -{pricing.discountPercent}%
                  </span>
                )}
              </div>

              <div style={{ fontSize: '0.73rem', color: theme.textSecondary }}>
                {p.max_items === -1 ? 'Unlimited Item' : `${p.max_items} Item`} | FUP {formatStorageQuota(p.storage_limit_bytes)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Editor Form */}
      {draft && (
        <form
          onSubmit={handleSave}
          style={{
            backgroundColor: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: '1rem',
            padding: device === 'mobile' ? '1rem' : '1.35rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.15rem',
          }}
        >
          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: isDark ? '#fca5a5' : '#b91c1c',
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Section 1: Identity & Copywriting */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: device === 'desktop' ? '1.3fr 1fr' : '1fr',
              gap: '1rem',
              alignItems: 'start',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: device === 'mobile' ? '1fr' : '1fr 1fr',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.35rem' }}>
                    Nama Paket ({draft.code})
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    maxLength={80}
                    onChange={(e) => updateDraft({ name: e.target.value })}
                    style={fieldStyle}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.35rem' }}>
                    Badge Kartu (opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: POPULER / BEST VALUE"
                    value={draft.badgeLabel}
                    maxLength={40}
                    onChange={(e) => updateDraft({ badgeLabel: e.target.value })}
                    style={fieldStyle}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.35rem' }}>
                  Deskripsi Singkat Paket
                </label>
                <textarea
                  rows={2}
                  value={draft.description}
                  maxLength={500}
                  onChange={(e) => updateDraft({ description: e.target.value })}
                  style={{ ...fieldStyle, minHeight: '72px', resize: 'vertical' }}
                />
              </div>
            </div>

            {/* Live Pricing Card Preview */}
            {(() => {
              const hl = resolvePlanHighlight(
                { code: draft.code, badge_label: draft.badgeLabel, is_highlighted: draft.isHighlighted },
                { isDark }
              );
              return (
            <div
              style={{
                padding: '1rem',
                borderRadius: '0.85rem',
                backgroundColor: hl.isHighlighted ? (isDark ? 'rgba(255,255,255,0.03)' : hl.surfaceBg) : theme.cardAlt,
                border: hl.isHighlighted ? hl.borderStyle : `1px solid ${theme.border}`,
                boxShadow: hl.isHighlighted ? hl.glowShadow : 'none',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                transition: 'all 0.2s ease',
              }}
            >
              {hl.isHighlighted && hl.badgeText && (
                <div style={{
                  position: 'absolute',
                  top: '-10px',
                  right: '14px',
                  background: hl.badgeBg,
                  color: hl.badgeTextColor,
                  fontSize: '0.62rem',
                  fontWeight: 900,
                  padding: '0.15rem 0.6rem',
                  borderRadius: '999px',
                  textTransform: 'uppercase',
                  boxShadow: hl.glowShadow,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                }}>
                  <Star size={10} /> {hl.badgeText}
                </div>
              )}
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: theme.textMuted, textTransform: 'uppercase' }}>
                Pratinjau Harga Publik {hl.isHighlighted ? '(Unggulan Aktif)' : ''}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.96rem', fontWeight: 800, color: theme.textPrimary }}>{draft.name || draft.code}</span>
                {!hl.isHighlighted && draft.badgeLabel && (
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 800,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(100, 116, 139, 0.14)',
                      color: theme.textSecondary,
                    }}
                  >
                    {draft.badgeLabel}
                  </span>
                )}
              </div>

              {previewPricing && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '0.15rem' }}>
                  {previewPricing.hasActivePromo && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ fontSize: '0.82rem', color: theme.textMuted, textDecoration: 'line-through' }}>
                        {formatRupiahPlain(previewPricing.compareAtPrice)}
                      </span>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          backgroundColor: 'rgba(239, 68, 68, 0.12)',
                          padding: '0.1rem 0.45rem',
                          borderRadius: '999px',
                        }}
                      >
                        {previewPricing.promoBadge}
                      </span>
                    </div>
                  )}
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: getTierAccent(draft.code, isDark) }}>
                    {previewPricing.effectivePrice === 0 ? 'Rp 0' : formatRupiahPlain(previewPricing.effectivePrice)}
                    <span style={{ fontSize: '0.76rem', color: theme.textMuted, fontWeight: 500 }}>
                      {draft.code === 'free' ? ' / selamanya' : ' / bulan'}
                    </span>
                  </div>
                </div>
              )}

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.25rem', fontSize: '0.76rem', color: theme.textSecondary, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={draft.isHighlighted}
                  onChange={(e) => updateDraft({ isHighlighted: e.target.checked })}
                />
                <span>Tandai sebagai paket unggulan (highlight card)</span>
              </label>
            </div>
              );
            })()}
          </div>

          {/* Section 2: Pricing & Promotional Strikethrough */}
          <div
            style={{
              padding: '1rem',
              borderRadius: '0.85rem',
              backgroundColor: theme.cardAlt,
              border: `1px solid ${theme.border}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', fontWeight: 800, color: theme.textPrimary }}>
                <Tag size={16} style={{ color: theme.primary }} />
                <span>Pengaturan Harga &amp; Diskon Coret (Server-Authoritative)</span>
              </div>
              {draft.code !== 'free' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={draft.promoEnabled}
                    onChange={(e) => {
                      const nextEnabled = e.target.checked;
                      const suggestedPromo =
                        nextEnabled && (!draft.promoPriceMonthly || draft.promoPriceMonthly < 10000 || draft.promoPriceMonthly >= draft.priceMonthly)
                          ? Math.max(10000, draft.priceMonthly - 10000)
                          : draft.promoPriceMonthly;
                      updateDraft({ promoEnabled: nextEnabled, promoPriceMonthly: suggestedPromo });
                    }}
                  />
                  <span>Aktifkan Harga Promo Coret</span>
                </label>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: device === 'mobile' ? '1fr' : 'repeat(3, minmax(0, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.3rem' }}>
                  Harga Normal Bulanan (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  disabled={draft.code === 'free'}
                  value={draft.code === 'free' ? '0' : draft.priceMonthly > 0 ? draft.priceMonthly.toLocaleString('id-ID') : ''}
                  placeholder="Contoh: 129.000"
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^0-9]/g, '');
                    updateDraft({ priceMonthly: digits ? Number.parseInt(digits, 10) : 0 });
                  }}
                  style={fieldStyle}
                />
                <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                  {draft.code === 'free' ? 'Paket gratis terkunci di Rp 0' : `Tampil: ${formatRupiahPlain(draft.priceMonthly)} (min Rp 10.000)`}
                </span>
              </div>

              {draft.code !== 'free' && draft.promoEnabled && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.3rem' }}>
                      Harga Promo (Yang Dibayar, Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={draft.promoPriceMonthly > 0 ? draft.promoPriceMonthly.toLocaleString('id-ID') : ''}
                      placeholder="Contoh: 99.000"
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^0-9]/g, '');
                        updateDraft({ promoPriceMonthly: digits ? Number.parseInt(digits, 10) : 0 });
                      }}
                      style={fieldStyle}
                    />
                    <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                      Wajib lebih rendah dari harga normal ({formatRupiahPlain(draft.promoPriceMonthly)})
                    </span>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.3rem' }}>
                      Label Badge Diskon (opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="Kosongkan untuk otomatis Hemat XX%"
                      value={draft.promoLabel}
                      maxLength={60}
                      onChange={(e) => updateDraft({ promoLabel: e.target.value })}
                      style={fieldStyle}
                    />
                  </div>
                </>
              )}
            </div>

            {draft.code !== 'free' && draft.promoEnabled && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: device === 'mobile' ? '1fr' : '1fr 1fr',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.3rem' }}>
                    Mulai Promo (opsional, kosong = langsung aktif)
                  </label>
                  <input
                    type="datetime-local"
                    value={draft.promoStartsAt}
                    onChange={(e) => updateDraft({ promoStartsAt: e.target.value })}
                    style={fieldStyle}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.3rem' }}>
                    Selesai Promo (opsional, kosong = tanpa batas waktu)
                  </label>
                  <input
                    type="datetime-local"
                    value={draft.promoEndsAt}
                    onChange={(e) => updateDraft({ promoEndsAt: e.target.value })}
                    style={fieldStyle}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Technical Quotas & Entitlements */}
          <div
            style={{
              padding: '1rem',
              borderRadius: '0.85rem',
              backgroundColor: theme.cardAlt,
              border: `1px solid ${theme.border}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', fontWeight: 800, color: theme.textPrimary }}>
              <HardDrive size={16} style={{ color: theme.primary }} />
              <span>Kuota Teknis &amp; Hak Akses Fitur</span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: device === 'mobile' ? '1fr' : 'repeat(3, minmax(0, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textSecondary }}>
                    Maksimal Item Katalog
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', fontWeight: 700, color: theme.primary, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={draft.isUnlimitedItems}
                      onChange={(e) => updateDraft({ isUnlimitedItems: e.target.checked })}
                    />
                    <span>Unlimited</span>
                  </label>
                </div>
                <input
                  type="number"
                  min={1}
                  disabled={draft.isUnlimitedItems}
                  value={draft.isUnlimitedItems ? '' : draft.maxItems}
                  placeholder={draft.isUnlimitedItems ? 'Tanpa batas (-1)' : '150'}
                  onChange={(e) => updateDraft({ maxItems: Math.max(1, Number(e.target.value || 1)) })}
                  style={fieldStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.3rem' }}>
                  Batas Wajar Media FUP (MB) — internal {formatStorageQuota(draft.storageMB * 1024 * 1024)}
                </label>
                <input
                  type="number"
                  min={10}
                  max={1048576}
                  value={draft.storageMB}
                  onChange={(e) => updateDraft({ storageMB: Math.max(10, Number(e.target.value || 10)) })}
                  style={fieldStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.3rem' }}>
                  Maksimal Foto per Item
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={draft.maxImagesPerItem}
                  onChange={(e) => updateDraft({ maxImagesPerItem: Math.max(1, Math.min(30, Number(e.target.value || 1))) })}
                  style={fieldStyle}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', paddingTop: '0.25rem' }}>
              {[
                ['hasVerifiedBadge', 'Lencana Toko Terverifikasi'],
                ['hasCustomDomain', 'Custom Domain'],
                ['hasPrioritySearch', 'Prioritas Pencarian'],
                ['hasPrioritySupport', 'Prioritas VIP Support'],
              ].map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: theme.textPrimary,
                    cursor: 'pointer',
                    minHeight: touchBtnH,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean((draft as any)[key])}
                    onChange={(e) => updateDraft({ [key]: e.target.checked } as Partial<PlanDraftState>)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Section 4: Dynamic Features / Benefits List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: theme.textPrimary }}>
                  Daftar Poin Keuntungan / Benefit di Kartu ({draft.features.length}/12)
                </div>
                <div style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                  Ditampilkan di Landing Page, halaman Daftar, dan Modal Langganan across Mobile, Tablet, dan Desktop.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleResetFeaturesFromQuota}
                  style={{
                    minHeight: touchBtnH,
                    padding: '0 0.75rem',
                    borderRadius: '0.6rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.cardAlt,
                    color: theme.textSecondary,
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <RotateCcw size={13} />
                  <span>Sinkronkan dari Kuota</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddFeature}
                  disabled={draft.features.length >= 12}
                  style={{
                    minHeight: touchBtnH,
                    padding: '0 0.85rem',
                    borderRadius: '0.6rem',
                    border: 'none',
                    backgroundColor: theme.primary,
                    color: '#ffffff',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: draft.features.length >= 12 ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <Plus size={14} />
                  <span>Tambah Poin</span>
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {draft.features.map((feat, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    flexWrap: device === 'mobile' ? 'wrap' : 'nowrap',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.55rem 0.65rem',
                    borderRadius: '0.65rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <input
                    type="text"
                    placeholder="Contoh: 150 item produk aktif"
                    value={feat.label}
                    maxLength={120}
                    onChange={(e) => handleFeatureChange(idx, { label: e.target.value })}
                    style={{ ...fieldStyle, flex: 1, minWidth: '180px' }}
                  />
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: theme.textSecondary, whiteSpace: 'nowrap', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={feat.included}
                      onChange={(e) => handleFeatureChange(idx, { included: e.target.checked })}
                    />
                    <span>Termasuk</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: theme.textSecondary, whiteSpace: 'nowrap', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={feat.highlight}
                      onChange={(e) => handleFeatureChange(idx, { highlight: e.target.checked })}
                    />
                    <span>Tebal</span>
                  </label>
                  <div style={{ display: 'inline-flex', gap: '0.3rem' }}>
                    <button
                      type="button"
                      aria-label="Naikkan"
                      onClick={() => handleMoveFeature(idx, -1)}
                      disabled={idx === 0}
                      style={{
                        minWidth: touchBtnH,
                        minHeight: touchBtnH,
                        borderRadius: '0.5rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.card,
                        color: theme.textSecondary,
                        cursor: idx === 0 ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Turunkan"
                      onClick={() => handleMoveFeature(idx, 1)}
                      disabled={idx === draft.features.length - 1}
                      style={{
                        minWidth: touchBtnH,
                        minHeight: touchBtnH,
                        borderRadius: '0.5rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.card,
                        color: theme.textSecondary,
                        cursor: idx === draft.features.length - 1 ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Hapus"
                      onClick={() => handleRemoveFeature(idx)}
                      disabled={draft.features.length <= 1}
                      style={{
                        minWidth: touchBtnH,
                        minHeight: touchBtnH,
                        borderRadius: '0.5rem',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        color: isDark ? '#fca5a5' : '#b91c1c',
                        cursor: draft.features.length <= 1 ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Save Footer */}
          <div style={{ display: 'flex', justifyContent: device === 'desktop' ? 'flex-end' : 'stretch', borderTop: `1px solid ${theme.border}`, paddingTop: '0.9rem' }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                width: device === 'desktop' ? 'auto' : '100%',
                minHeight: '44px',
                padding: '0 1.4rem',
                borderRadius: '0.7rem',
                border: 'none',
                backgroundColor: theme.primary,
                color: '#ffffff',
                fontSize: '0.84rem',
                fontWeight: 800,
                cursor: saving ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
              }}
            >
              {saving ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
              <span>{saving ? 'Menyimpan...' : `Simpan Perubahan ${draft.name || draft.code}`}</span>
            </button>
          </div>
        </form>
      )}

      {/* Impactful Confirmation Dialog before publishing live pricing/quota changes */}
      {showConfirmSave && draft && (() => {
        const currentSaved = plans.find((p) => p.code === draft.code);
        const oldPrice = currentSaved?.price_monthly ?? 0;
        const newPrice = draft.code === 'free' ? 0 : draft.priceMonthly;
        const oldQuota = currentSaved?.max_items === -1 ? 'Tanpa Batas' : `${currentSaved?.max_items ?? 0} item`;
        const newQuota = draft.isUnlimitedItems ? 'Tanpa Batas' : `${draft.maxItems} item`;
        const isMobileSheet = device === 'mobile';
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Perubahan Paket"
            onClick={() => !saving && setShowConfirmSave(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              backgroundColor: 'rgba(2, 6, 23, 0.72)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: isMobileSheet ? 'flex-end' : 'center',
              justifyContent: 'center',
              padding: isMobileSheet ? 0 : '1rem',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: isMobileSheet ? '100%' : '460px',
                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                border: `1px solid ${theme.border}`,
                borderRadius: isMobileSheet ? '1.5rem 1.5rem 0 0' : '1rem',
                padding: isMobileSheet ? '0.85rem 1.15rem calc(20px + env(safe-area-inset-bottom, 0px))' : '1.35rem',
                boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem',
              }}
            >
              {isMobileSheet && (
                <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: '0.25rem', touchAction: 'none' }}>
                  <div style={{ width: '44px', height: '5px', borderRadius: '999px', backgroundColor: isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.28)' }} />
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '0.7rem', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Tag size={18} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                    Terapkan Perubahan Paket &amp; Harga?
                  </h4>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.75rem', color: theme.textSecondary }}>
                    Perubahan langsung berlaku di Landing Page, Pendaftaran, Checkout, dan Upgrade Merchant.
                  </p>
                </div>
              </div>
              <div style={{ padding: '0.8rem 0.9rem', borderRadius: '0.75rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.79rem', color: theme.textPrimary }}>
                <div><strong>Paket:</strong> {draft.name} ({draft.code})</div>
                <div><strong>Harga Bulanan:</strong> {formatRupiahPlain(oldPrice)} {'->'} <strong>{formatRupiahPlain(newPrice)}</strong></div>
                {draft.code !== 'free' && (
                  <div><strong>Promo Coret:</strong> {draft.promoEnabled ? formatRupiahPlain(draft.promoPriceMonthly) : 'Nonaktif'}</div>
                )}
                <div><strong>Kuota Item:</strong> {oldQuota} {'->'} <strong>{newQuota}</strong></div>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', justifyContent: isMobileSheet ? 'stretch' : 'flex-end' }}>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowConfirmSave(false)}
                  style={{
                    flex: isMobileSheet ? 1 : undefined,
                    minHeight: '44px',
                    padding: '0 1rem',
                    borderRadius: '0.65rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textSecondary,
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void executeSavePlan()}
                  style={{
                    flex: isMobileSheet ? 1.3 : undefined,
                    minHeight: '44px',
                    padding: '0 1.15rem',
                    borderRadius: '0.65rem',
                    border: 'none',
                    backgroundColor: theme.primary,
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: saving ? 'wait' : 'pointer',
                  }}
                >
                  {saving ? 'Menyimpan...' : 'Ya, Terapkan Sekarang'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export { Check };
