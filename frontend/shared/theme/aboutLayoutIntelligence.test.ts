import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeAboutContent,
  parseAboutCards,
  parseSocialLinks,
  stripAboutProseForMeasure,
} from './aboutLayoutIntelligence.ts';

test('parseAboutCards accepts both JSON arrays and serialized JSON strings cleanly', () => {
  assert.deepEqual(parseAboutCards(null), []);
  assert.deepEqual(parseAboutCards(''), []);
  assert.deepEqual(parseAboutCards('{malformed'), []);

  const arrInput = [
    { icon: 'shield', title: 'Kurasi Asli', content: 'Dokumentasi terukur' },
    { icon: 'lock', title: 'Rekber Aman', description: 'Proteksi transaksi' },
    { title: '   ', content: '' },
  ];
  const fromArray = parseAboutCards(arrInput);
  assert.equal(fromArray.length, 2);
  assert.equal(fromArray[0].title, 'Kurasi Asli');
  assert.equal(fromArray[1].content, 'Proteksi transaksi');

  const fromString = parseAboutCards(JSON.stringify(arrInput));
  assert.deepEqual(fromString, fromArray);
});

test('parseSocialLinks handles string and array payloads and drops incomplete entries', () => {
  const links = [
    { platform: 'Instagram', url: 'https://instagram.com/catavor' },
    { platform: 'TikTok', url: '' },
    { platform: 'YouTube', url: 'https://youtube.com/@catavor', label: '@catavor' },
  ];
  assert.equal(parseSocialLinks(links).length, 2);
  assert.equal(parseSocialLinks(JSON.stringify(links)).length, 2);
  assert.deepEqual(parseSocialLinks('not-json'), []);
});

test('analyzeAboutContent activates anti-P-flag reflow for short bio + rich channels even with legacy aboutDisclaimer', () => {
  const analysis = analyzeAboutContent({
    aboutDescription: 'Toko pilihan berkualitas dengan layanan cepat dan transparan.',
    aboutCards: [],
    aboutDisclaimer: 'Informasi harga, ketersediaan stok, dan spesifikasi produk dapat berubah sewaktu-waktu.',
    hasLocation: true,
    hasHours: true,
    hasWhatsapp: true,
    hasWebsite: true,
    socialLinks: [
      { platform: 'Instagram', url: 'https://instagram.com/a' },
      { platform: 'TikTok', url: 'https://tiktok.com/@a' },
      { platform: 'YouTube', url: 'https://youtube.com/@a' },
      { platform: 'Shopee', url: 'https://shopee.co.id/a' },
    ],
  });

  assert.equal(analysis.hasDisclaimer, false);
  assert.equal(analysis.isShortNarrative, true);
  assert.equal(analysis.shouldReflowShortNarrative, true);
  assert.equal(analysis.useCompactSocialGrid, true);
  assert.equal(analysis.shouldCollapseOnNarrow, false);
  assert.equal(analysis.isLongEditorialProse, false);
});

test('analyzeAboutContent activates progressive disclosure and left editorial prose for long stories', () => {
  const longStory = [
    'Paragraf pertama menceritakan sejarah berdirinya studio kurasi kami sejak 2019 dengan fokus penuh pada transparansi informasi produk lintas kategori.',
    'Paragraf kedua menjelaskan standar inspeksi kualitas, pengujian material, sertifikasi kelayakan, dan dokumentasi foto multi-sudut tanpa manipulasi.',
    'Paragraf ketiga membahas dukungan transaksi aman melalui Rekening Bersama Syariah serta layanan konsultasi pra dan pasca pembelian.',
  ].join('\n\n');

  const analysis = analyzeAboutContent({
    aboutDescription: longStory,
    aboutCards: [
      { title: 'K1', content: 'C1' },
      { title: 'K2', content: 'C2' },
      { title: 'K3', content: 'C3' },
      { title: 'K4', content: 'C4' },
    ],
    aboutDisclaimer: 'Ketentuan resmi toko.',
    hasLocation: true,
    hasHours: true,
    hasWhatsapp: true,
    hasWebsite: true,
    socialLinks: [
      { platform: 'Instagram', url: 'https://instagram.com/a' },
      { platform: 'TikTok', url: 'https://tiktok.com/@a' },
    ],
  });

  assert.equal(analysis.isShortNarrative, false);
  assert.equal(analysis.shouldReflowShortNarrative, false);
  assert.equal(analysis.shouldCollapseOnNarrow, true);
  assert.equal(analysis.isLongEditorialProse, true);
  assert.equal(analysis.useCompactSocialGrid, false);
  assert.equal(analysis.symmetricValueCols, 2);
});

test('stripAboutProseForMeasure strips markup while preserving paragraph spacing', () => {
  const cleaned = stripAboutProseForMeasure('<p><strong>Halo</strong> dunia</p>\n\n<p>Paragraf kedua</p>');
  assert.ok(cleaned.includes('Halo dunia'));
  assert.ok(cleaned.includes('Paragraf kedua'));
});
