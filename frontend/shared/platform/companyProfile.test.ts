import assert from 'node:assert/strict';
import test from 'node:test';
import { interpolatePlatformText, resolvePlatformIdentity } from './companyProfile.ts';

test('resolvePlatformIdentity resolves custom brand, PT, address, contacts, and copyright cleanly', () => {
  const identity = resolvePlatformIdentity({
    store_title: 'NusaMarket',
    company_name: 'PT Nusantara Niaga Digital',
    company_address: 'Jl. Sudirman No. 10, Jakarta',
    company_phone: '(021) 500-1234',
    company_operational_hours: 'Senin - Sabtu 08:00 - 17:00 WIB',
    platform_official_whatsapp: '081234567890',
    platform_official_email: 'Support@NusaMarket.id',
    rekber_partner_name: 'Escrow Amanah',
  });

  assert.equal(identity.brandName, 'NusaMarket');
  assert.equal(identity.companyName, 'PT Nusantara Niaga Digital');
  assert.equal(identity.companyAddress, 'Jl. Sudirman No. 10, Jakarta');
  assert.equal(identity.companyPhone, '(021) 500-1234');
  assert.equal(identity.officialWhatsappDigits, '6281234567890');
  assert.equal(identity.officialWhatsappFormatted, '+62 812-3456-7890');
  assert.equal(identity.officialEmail, 'support@nusamarket.id');
  assert.ok(identity.copyrightText.includes('NusaMarket'));
  assert.ok(identity.copyrightText.includes('PT Nusantara Niaga Digital'));
});

test('interpolatePlatformText replaces company and brand placeholders dynamically', () => {
  const rendered = interpolatePlatformText(
    'Selamat datang di {{brand_name}} dikelola oleh {{legal_entity_name}} ({{official_email}}, {{company_address}}).',
    {
      store_title: 'TokoKu',
      legal_entity_name: 'PT TokoKu Jaya',
      platform_official_email: 'halo@tokoku.id',
      company_address: 'Bandung, Jawa Barat',
    }
  );
  assert.equal(
    rendered,
    'Selamat datang di TokoKu dikelola oleh PT TokoKu Jaya (halo@tokoku.id, Bandung, Jawa Barat).'
  );
});
