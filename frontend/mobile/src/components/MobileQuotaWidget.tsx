import React from 'react';
import { ArrowUpRight, Crown, Images } from 'lucide-react';
import type { DynamicSubscriptionPlan } from '../../../shared/subscription/planHelpers';

export interface SubscriptionPlanData extends DynamicSubscriptionPlan {
  id: number;
  badge_label: string;
  description: string;
  price_annual: number;
  sort_order?: number;
}

export interface StoreQuotaData {
  store_id: number;
  store_slug: string;
  store_title: string;
  plan: SubscriptionPlanData;
  next_plan?: SubscriptionPlanData | null;
  plan_status: string;
  plan_expires_at?: string | null;
  grace_period_until?: string | null;
  days_remaining: number;
  is_in_grace_period: boolean;
  remaining_credit_amount?: number;
  pending_order?: any;
  active_items_count: number;
  archived_items_count: number;
  max_items: number;
  storage_used_bytes: number;
  storage_limit_bytes: number;
  storage_usage_percent: number;
  items_usage_percent: number;
  is_storage_over_limit: boolean;
  is_items_over_limit: boolean;
  custom_domain?: string | null;
  custom_domain_status: string;
  // Compatibility aliases
  plan_name?: string;
  max_active_products?: number;
  active_products_count?: number;
  archived_products_count?: number;
  max_images_per_product?: number;
}

export interface SubscriptionPageProps {
  quota?: StoreQuotaData | null;
  currentQuota?: StoreQuotaData | null;
  plans: SubscriptionPlanData[];
  settings?: any;
  onUpgradeOrRenew?: (planCode: string, durationMonths: number) => Promise<void>;
  onScheduleDowngrade?: (planCode: string) => Promise<void>;
  onUpdateDomain?: (domain: string) => Promise<void>;
  onSuccessUpgrade?: () => void;
  onBack?: () => void;
  onOpenHelp?: () => void;
  activeView?: 'plans' | 'checkout' | 'downgrade_confirm' | 'orders';
  onViewChange?: (view: 'plans' | 'checkout' | 'downgrade_confirm' | 'orders') => void;
  apiBase?: string;
  token?: string | null;
  isLoading?: boolean;
  initialOrders?: any[];
  initialSelectedOrder?: any;
  initialProofUrl?: string | null;
}

export interface SubscriptionModalProps extends SubscriptionPageProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const MobileQuotaWidget: React.FC<{
  quota: StoreQuotaData | null;
  onOpenUpgrade: () => void;
}> = ({ quota, onOpenUpgrade }) => {
  if (!quota) return null;

  const planName = quota.plan?.name || 'Gratis Terbatas';
  const isFree = quota.plan?.code === 'free';
  const isUnlimited = quota.max_items === -1;
  const maxImagesPerItem = Math.max(1, Number(quota.plan?.max_images_per_item || 10));
  const showFupWarning = Boolean(quota.is_storage_over_limit || (quota.storage_usage_percent ?? 0) >= 90);

  return (
    <section className="inventory-quota" aria-label="Kuota paket">
      <div className="inventory-plan">
        <Crown size={18} aria-hidden />
        <strong>{planName}</strong>
        {quota.plan?.has_verified_badge && <small>PRO</small>}
        <button type="button" onClick={onOpenUpgrade} aria-label={isFree ? 'Upgrade ke Pro' : 'Kelola paket'}>
          {isFree ? 'Upgrade' : 'Kelola'} <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="inventory-usage">
        <span>Item aktif</span>
        <span><strong>{quota.active_items_count.toLocaleString('id-ID')}</strong>
          {isUnlimited ? ' · Tanpa batas' : ' dari ' + quota.max_items.toLocaleString('id-ID')}
        </span>
      </div>
      {!isUnlimited && (
        <div className="inventory-meter" aria-hidden>
          <div style={{
            width: `${Math.min(quota.items_usage_percent, 100)}%`,
            background: quota.is_items_over_limit ? '#ef4444' : quota.items_usage_percent > 85 ? '#f59e0b' : 'var(--primary)',
          }} />
        </div>
      )}
      <div className="inventory-media">
        <Images size={14} aria-hidden />
        <span>Maks. {maxImagesPerItem} foto HD/item · WebP otomatis</span>
        {quota.archived_items_count > 0 && <span>{quota.archived_items_count} diarsipkan</span>}
      </div>
        {showFupWarning && (
          <div style={{
            padding: '0.4rem 0.6rem',
            borderRadius: '0.5rem',
            background: quota.is_storage_over_limit ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)',
            border: `1px solid ${quota.is_storage_over_limit ? 'rgba(239, 68, 68, 0.32)' : 'rgba(245, 158, 11, 0.32)'}`,
            color: quota.is_storage_over_limit ? 'var(--status-danger-text, #b91c1c)' : 'var(--status-warning-text, #92400e)',
            fontSize: '0.68rem',
            fontWeight: 700,
          }}>
            {quota.is_storage_over_limit
              ? 'Batas wajar media tercapai. Hapus foto lama tidak terpakai atau upgrade paket.'
              : 'Penggunaan media mendekati batas wajar. Hapus foto lama atau upgrade paket.'}
          </div>
        )}
    </section>
  );
};

