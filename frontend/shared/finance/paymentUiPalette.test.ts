import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePaymentUiPalette } from './paymentUiPalette.ts';

test('auto palette binds to host CSS theme variables so modals adapt cleanly across light and dark themes', () => {
  const auto = resolvePaymentUiPalette(undefined);
  assert.ok(auto.surface.includes('--bg-card'));
  assert.ok(auto.textPrimary.includes('--text-primary'));
  assert.ok(auto.activeCardBg('#0284c7').includes('var(--bg-card'));
});

test('explicit dark and light palettes preserve high-contrast opaque card backgrounds and crisp text colors', () => {
  const dark = resolvePaymentUiPalette(true);
  assert.equal(dark.textPrimary, '#f8fafc');
  assert.equal(dark.surface, '#111c33');
  assert.ok(dark.activeCardBg('#0284c7').includes('#0f172a'));

  const light = resolvePaymentUiPalette(false);
  assert.equal(light.textPrimary, '#0f172a');
  assert.equal(light.surface, '#ffffff');
  assert.ok(light.activeCardBg('#0284c7').includes('#ffffff'));
});
