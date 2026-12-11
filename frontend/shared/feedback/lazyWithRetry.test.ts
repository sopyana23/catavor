import assert from 'node:assert/strict';
import test from 'node:test';
import { readSafeLocalJson, retryDynamicImport, safeParseJson } from './resilientHelpers.ts';

test('retryDynamicImport recovers transient chunk load failures within retry budget', async () => {
  let attempts = 0;
  const mod = await retryDynamicImport(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError('Failed to fetch dynamically imported module: https://catavor.com/desktop/assets/chunk.js');
      }
      return { default: 'ok' };
    },
    2,
    10,
  );
  assert.equal(attempts, 3);
  assert.deepEqual(mod, { default: 'ok' });
});

test('retryDynamicImport does not mask non-chunk synchronous module evaluation errors', async () => {
  let attempts = 0;
  await assert.rejects(
    retryDynamicImport(
      async () => {
        attempts += 1;
        throw new SyntaxError('Unexpected token');
      },
      2,
      10,
    ),
    /Unexpected token/,
  );
  assert.equal(attempts, 1);
});

test('safeParseJson and readSafeLocalJson never throw on corrupt JSON or unavailable storage', () => {
  assert.deepEqual(safeParseJson('{CORRUPT', { ok: false }), { ok: false });
  assert.deepEqual(safeParseJson('', []), []);
  assert.deepEqual(safeParseJson('null', null), null);
  assert.deepEqual(safeParseJson('{"slug":"dfunny"}', null), { slug: 'dfunny' });
  assert.deepEqual(readSafeLocalJson('catavor_user', null), null);
});
