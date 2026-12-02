import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendQrisVersionParam,
  buildManualQrisPosterSpec,
  computeContainDrawRect,
  normalizeQrisPosterFilename,
  resolveManualQrisDisplayData,
} from './qrisPosterTemplate.ts';

test('appendQrisVersionParam adds deterministic ?v= on internal assets and skips external hosts', () => {
  assert.equal(
    appendQrisVersionParam('/storage/platform/payments/qris/2026/12/qris.jpg', '1796240000123'),
    '/storage/platform/payments/qris/2026/12/qris.jpg?v=1796240000123'
  );
  assert.equal(
    appendQrisVersionParam('https://catavor.com/storage/platform/payments/qris/2026/12/qris.jpg?v=1', '222'),
    'https://catavor.com/storage/platform/payments/qris/2026/12/qris.jpg?v=222'
  );
  assert.equal(
    appendQrisVersionParam('https://cdn.example.com/signed/qris.png?sig=abc', '222'),
    'https://cdn.example.com/signed/qris.png?sig=abc'
  );
});

test('resolveManualQrisDisplayData applies merchant fallback and appends version param cleanly', () => {
  const data = resolveManualQrisDisplayData({
    payment_qris_manual_merchant: 'PT Catavor Nusantara',
    payment_qris_manual_image: '/storage/platform/payments/qris/test.png',
    payment_qris_manual_version: '123456',
  });
  assert.equal(data.merchantName, 'PT Catavor Nusantara');
  assert.equal(data.imageUrl, '/storage/platform/payments/qris/test.png?v=123456');
  assert.equal(normalizeQrisPosterFilename(data.merchantName), 'QRIS-PT-Catavor-Nusantara.png');
});

test('computeContainDrawRect preserves aspect ratio without cropping non-square QRIS uploads', () => {
  const rect = computeContainDrawRect(600, 900, 296, 540, 608);
  assert.equal(rect.height, 608);
  assert.equal(rect.width, 405);
  assert.equal(rect.x, 398);
  assert.equal(rect.y, 540);
});

test('buildManualQrisPosterSpec preserves >=56px quiet zone around QRIS frame', () => {
  const spec = buildManualQrisPosterSpec({
    merchantName: 'Catavor Official Store',
    paymentPurpose: 'Upgrade Pro Starter',
    amountText: 'Rp 99.000',
  });
  assert.equal(spec.width, 1200);
  assert.equal(spec.height, 1680);
  assert.equal(spec.qrQuietPadding, 56);
  assert.equal(spec.qrBoxSize, spec.qrFrameSize - 112);
  assert.equal(spec.contextPillText, 'Upgrade Pro Starter  |  Rp 99.000');
});
