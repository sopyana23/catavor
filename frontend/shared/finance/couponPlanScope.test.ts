import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPaidPlanOptions,
  formatCouponPlanMismatchNotice,
  formatCouponPlanNames,
  isCouponCompatibleWithPlan,
  normalizeCouponPlanCodes,
  type CouponPlanOption,
} from './couponPlanScope.ts';

const samplePlans: CouponPlanOption[] = [
  { code: 'pro_starter', name: 'Pro Starter', price_monthly: 30000, sort_order: 2 },
  { code: 'pro_business', name: 'Pro Bisnis', price_monthly: 129000, sort_order: 3 },
  { code: 'pro_enterprise', name: 'Enterprise', price_monthly: 299000, sort_order: 4 },
];

describe('couponPlanScope', () => {
  it('excludes free plan and normalizes/deduplicates codes', () => {
    const codes = normalizeCouponPlanCodes(['PRO_STARTER', 'free', 'pro', 'pro_business', '  ']);
    assert.deepEqual(codes, ['pro_starter', 'pro_business']);
  });

  it('extracts paid plans sorted dynamically', () => {
    const paid = extractPaidPlanOptions([
      { code: 'pro_business', name: 'Pro Bisnis', price_monthly: 129000, sort_order: 3 },
      { code: 'free', name: 'Gratis', price_monthly: 0, sort_order: 1 },
      { code: 'pro_starter', name: 'Pro Starter', price_monthly: 30000, sort_order: 2 },
    ]);
    assert.deepEqual(
      paid.map((p) => p.code),
      ['pro_starter', 'pro_business']
    );
  });

  it('treats empty applicable_plans as compatible with all paid plans and enforces restricted plans', () => {
    assert.equal(isCouponCompatibleWithPlan({ applicable_plans: [] }, 'pro_business'), true);
    assert.equal(isCouponCompatibleWithPlan({ applicable_plans: [] }, 'free'), false);
    assert.equal(isCouponCompatibleWithPlan({ applicable_plans: ['pro_starter'] }, 'pro_starter'), true);
    assert.equal(isCouponCompatibleWithPlan({ applicable_plans: ['pro_starter'] }, 'pro_business'), false);
    assert.equal(isCouponCompatibleWithPlan({ applicable_plans: ['pro_enterprise'] }, 'pro_enterprise'), true);
  });

  it('formats mismatch notice using dynamic plan display names', () => {
    const names = formatCouponPlanNames(['pro_starter', 'pro_enterprise'], samplePlans);
    assert.deepEqual(names, ['Pro Starter', 'Enterprise']);
    const msg = formatCouponPlanMismatchNotice({ code: 'FREEPRO', applicable_plans: ['pro_starter'] }, samplePlans);
    assert.equal(msg, 'Kupon "FREEPRO" hanya berlaku untuk paket Pro Starter.');
  });
});
