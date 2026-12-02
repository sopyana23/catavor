import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDetailItemIdFromSearch,
  buildItemDetailUrl,
  resolveItemDetailHistoryAction,
  shouldDeferCatalogPopstateToModal,
} from './itemDetailHistory.ts';

describe('itemDetailHistory', () => {
  it('parses valid positive integer item query params and rejects invalid values', () => {
    assert.equal(parseDetailItemIdFromSearch('?item=42'), 42);
    assert.equal(parseDetailItemIdFromSearch('?tab=catalog&item=108&view=tablet'), 108);
    assert.equal(parseDetailItemIdFromSearch('?tab=catalog'), null);
    assert.equal(parseDetailItemIdFromSearch('?item=0'), null);
    assert.equal(parseDetailItemIdFromSearch('?item=-5'), null);
    assert.equal(parseDetailItemIdFromSearch('?item=abc'), null);
    assert.equal(parseDetailItemIdFromSearch(''), null);
  });

  it('builds item detail URLs while preserving path, hash, and unrelated params', () => {
    assert.equal(
      buildItemDetailUrl('https://catavor.com/dfauna?view=tablet', 15),
      '/dfauna?view=tablet&item=15'
    );
    assert.equal(
      buildItemDetailUrl('https://catavor.com/dfauna?view=tablet&item=15', 29),
      '/dfauna?view=tablet&item=29'
    );
    assert.equal(
      buildItemDetailUrl('https://catavor.com/dfauna?view=tablet&item=29', null),
      '/dfauna?view=tablet'
    );
  });

  it('resolves push on Catalog -> Item A -> Recommendation Item B without duplicate pushes', () => {
    // Catalog -> Item A
    assert.equal(resolveItemDetailHistoryAction('', 10, 'push'), 'push');
    // Item A -> Recommendation Item B
    assert.equal(resolveItemDetailHistoryAction('?item=10', 25, 'push'), 'push');
    // Clicking already-open Item B does not push duplicate history entry
    assert.equal(resolveItemDetailHistoryAction('?item=25', 25, 'push'), 'none');
    // Cold-start hydration uses replace and skips if already matching
    assert.equal(resolveItemDetailHistoryAction('?item=25', 25, 'replace'), 'none');
    // Popstate traversal never mutates history stack
    assert.equal(resolveItemDetailHistoryAction('?item=10', 25, 'none'), 'none');
    // Closing detail when already absent is a no-op
    assert.equal(resolveItemDetailHistoryAction('', null, 'replace'), 'none');
    // Closing detail when ?item=10 exists replaces URL
    assert.equal(resolveItemDetailHistoryAction('?item=10', null, 'replace'), 'replace');
  });

  it('defers catalog popstate when modal stack is active or dummy modal state is targeted', () => {
    assert.equal(shouldDeferCatalogPopstateToModal(null, true), true);
    assert.equal(
      shouldDeferCatalogPopstateToModal({ __catavor_modal: true, modalKey: 'lightbox' }, false),
      true
    );
    assert.equal(shouldDeferCatalogPopstateToModal({ tabletItemId: 10 }, false), false);
    assert.equal(shouldDeferCatalogPopstateToModal(null, false), false);
  });
});
