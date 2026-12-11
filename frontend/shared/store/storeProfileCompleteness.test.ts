import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStoreProfileCompleteness } from './storeProfileCompleteness.ts';

test('completeness evaluates strictly from savedSettings and ignores unsaved draft typing', () => {
  const res = computeStoreProfileCompleteness({
    savedSettings: {
      store_title: 'Senja Supply',
      store_slogan: 'Daily wear',
      whatsapp_number: '62812345',
      about_description: '',
      about_location: '',
      store_theme: 'navy',
    },
    draftSettings: {
      store_title: 'Senja Supply',
      store_slogan: 'Daily wear',
      whatsapp_number: '62812345',
      about_description: 'Sedang mengetik deskripsi...',
      about_location: 'Bandung',
      store_theme: 'navy',
    },
    themeLabel: 'Atelier',
  });

  assert.equal(res.completedCount, 3);
  assert.equal(res.progressPct, 75);
  assert.equal(res.items.find((i) => i.id === 'about')?.done, false);
  assert.equal(res.hasUnsavedDraftChanges, true);
});

test('about completeness requires BOTH saved about_description and about_location', () => {
  const onlyDesc = computeStoreProfileCompleteness({
    savedSettings: {
      store_title: 'Senja Supply',
      store_slogan: 'Daily wear',
      whatsapp_number: '62812345',
      about_description: 'Deskripsi lengkap sudah disimpan',
      about_location: '',
      store_theme: 'navy',
    },
    themeLabel: 'Atelier',
  });
  assert.equal(onlyDesc.items.find((i) => i.id === 'about')?.done, false);
  assert.equal(onlyDesc.completedCount, 3);

  const bothFilled = computeStoreProfileCompleteness({
    savedSettings: {
      store_title: 'Senja Supply',
      store_slogan: 'Daily wear',
      whatsapp_number: '62812345',
      about_description: 'Deskripsi lengkap sudah disimpan',
      about_location: 'Bandung, Indonesia',
      store_theme: 'navy',
    },
    themeLabel: 'Atelier',
  });
  assert.equal(bothFilled.items.find((i) => i.id === 'about')?.done, true);
  assert.equal(bothFilled.completedCount, 4);
  assert.equal(bothFilled.progressPct, 100);
});
