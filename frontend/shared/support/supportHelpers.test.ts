import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSupportMessage, normalizeSupportTicket } from './supportHelpers.ts';
import { getCatalogReportReasons } from '../reporting/reportReasons.ts';

test('normalizeSupportMessage attributes system auto-reply to Sistem Otomatis Catavor, never merchant', () => {
  const sysMsg = normalizeSupportMessage(
    {
      id: 101,
      sender_type: 'system',
      message: 'Halo Merchant, tiket Anda telah masuk antrean.',
      created_at: '2026-12-12T11:49:51Z',
    },
    'QA Merchant Tes',
  );

  assert.equal(sysMsg.sender, 'system');
  assert.equal(sysMsg.sender_name, 'Sistem Otomatis Catavor');
});

test('normalizeSupportMessage attributes agent and merchant messages accurately', () => {
  const agentMsg = normalizeSupportMessage(
    { id: 102, sender_type: 'agent', message: 'Sedang kami cek' },
    'QA Merchant Tes',
  );
  const userMsg = normalizeSupportMessage(
    { id: 103, sender_type: 'user', message: 'Baik min', created_at: '2026-12-12T11:50:00Z' },
    'QA Merchant Tes',
  );

  assert.equal(agentMsg.sender, 'agent');
  assert.equal(agentMsg.sender_name, 'Catavor Official Support');
  assert.equal(userMsg.sender, 'user');
  assert.equal(userMsg.sender_name, 'QA');
});

test('normalizeSupportTicket maps raw CreateTicket payload messages without Catavor Official Support header bug', () => {
  const rawCreatePayload = {
    id: 55,
    ticket_number: 'TCK-20261212-09A283',
    store_id: 21,
    subject: 'Kendala pembayaran manual',
    category: 'billing',
    priority: 'medium',
    status: 'open',
    created_at: '2026-12-12T11:49:51Z',
    updated_at: '2026-12-12T11:49:51Z',
    messages: [
      { id: 1, sender_type: 'user', message: 'Pesan awal merchant', created_at: '2026-12-12T11:49:51Z' },
      { id: 2, sender_type: 'system', message: 'Auto-reply SLA', created_at: '2026-12-12T11:49:52Z' },
    ],
  };

  const normalized = normalizeSupportTicket(rawCreatePayload, 'QA Merchant Tes', { isViewed: true });
  assert.equal(normalized.messages.length, 2);
  assert.equal(normalized.messages[0].sender, 'user');
  assert.equal(normalized.messages[0].sender_name, 'QA');
  assert.equal(normalized.messages[1].sender, 'system');
  assert.equal(normalized.messages[1].sender_name, 'Sistem Otomatis Catavor');
});

test('getCatalogReportReasons includes explicit spam_abuse option for store and all 7 item types', () => {
  const storeReasons = getCatalogReportReasons('store');
  assert.ok(storeReasons.some((r) => r.id === 'spam_abuse'), 'store must expose explicit spam_abuse reason');

  const types = ['physical', 'food', 'digital', 'service', 'plant', 'fauna', 'property'];
  for (const productType of types) {
    const reasons = getCatalogReportReasons('item', { product_type: productType });
    assert.ok(
      reasons.some((r) => r.id === 'spam_abuse'),
      `${productType} must expose explicit spam_abuse reason`,
    );
  }
});
