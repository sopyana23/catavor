import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildNotificationDeleteCopy } from './notificationDeleteConfirm.ts';

describe('notificationDeleteConfirm', () => {
  it('builds single notification confirmation copy with truncated title preview', () => {
    const longTitle = 'A'.repeat(110);
    const copy = buildNotificationDeleteCopy({ kind: 'single', id: 42, title: longTitle });
    assert.equal(copy.title, 'Hapus Notifikasi Ini?');
    assert.equal(copy.confirmLabel, 'Ya, Hapus');
    assert.equal(copy.cancelLabel, 'Batal');
    assert.ok(copy.previewTitle && copy.previewTitle.length === 90 && copy.previewTitle.endsWith('...'));
  });

  it('handles missing title cleanly on single notification delete', () => {
    const copy = buildNotificationDeleteCopy({ kind: 'single', id: 'n-9' });
    assert.equal(copy.previewTitle, undefined);
    assert.match(copy.description, /tidak dapat dipulihkan/);
  });

  it('builds bulk clear-read confirmation copy with exact read count', () => {
    const copy = buildNotificationDeleteCopy({ kind: 'clear_read', readCount: 7 });
    assert.equal(copy.title, 'Bersihkan Notifikasi Terbaca?');
    assert.match(copy.description, /7 notifikasi yang sudah dibaca/);
    assert.equal(copy.confirmLabel, 'Ya, Bersihkan');
  });
});
