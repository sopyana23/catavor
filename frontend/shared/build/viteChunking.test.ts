import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCatavorManualChunk } from './viteChunking.mts';

describe('resolveCatavorManualChunk', () => {
  it('groups react & lucide-react into dedicated vendor chunks while leaving pdfjs lazy', () => {
    assert.equal(resolveCatavorManualChunk('/repo/node_modules/react/index.js'), 'vendor-react');
    assert.equal(resolveCatavorManualChunk('C:\\repo\\node_modules\\react-dom\\client.js'), 'vendor-react');
    assert.equal(resolveCatavorManualChunk('/repo/node_modules/lucide-react/dist/esm/icons/star.js'), 'vendor-icons');
    assert.equal(resolveCatavorManualChunk('/repo/node_modules/pdfjs-dist/build/pdf.mjs'), undefined);
  });

  it('consolidates lightweight shared helpers into shared-core without absorbing CSS or heavy modules', () => {
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/catalog/productFocusAndPromo.ts'), 'shared-core');
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/theme/StorefrontSkeletonGate.tsx'), 'shared-core');
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/auth/publicLoginHelpers.ts'), 'shared-core');
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/platform/usePublicLandingData.ts'), 'shared-core');

    // CSS & heavy feature modules remain isolated
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/catalog/publicProductCard.css'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/share/UnifiedShareModal.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/finance/GatewayCheckoutExperience.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/monetization/CookieConsentBanner.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/catalog/ImageFocalPointEditor.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/telegram/AdminTelegramConsole.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/theme/SharedThemeStudioPanel.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/theme/storefrontThemeStudio.ts'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/theme/SharedAboutPagePreview.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/branding/PlatformBrandingConsole.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/subscription/AdminSubscriptionPlansConsole.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/faq/AdminFaqMasterConsole.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/shared/custom-domain/qrPosterTemplate.ts'), undefined);
  });

  it('consolidates app-local lightweight utils/gates while keeping FullWorkspace, Admin & heavy constants lazy', () => {
    assert.equal(resolveCatavorManualChunk('C:\\repo\\frontend\\mobile\\src\\utils\\apiClient.ts'), 'shared-core');
    assert.equal(resolveCatavorManualChunk('/repo/frontend/desktop/src/components/DesktopLoadingGate.tsx'), 'shared-core');
    assert.equal(resolveCatavorManualChunk('/repo/frontend/mobile/src/utils/mobileAppConstants.ts'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/desktop/src/utils/policyShared.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/desktop/src/constants/catalogDomainConstants.ts'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/desktop/src/shells/DesktopFullWorkspaceApp.tsx'), undefined);
    assert.equal(resolveCatavorManualChunk('/repo/frontend/mobile/src/components/mobile/MobileMerchantAdminShell.tsx'), undefined);
  });
});
