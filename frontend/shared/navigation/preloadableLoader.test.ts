import test from 'node:test';
import assert from 'node:assert/strict';
import { createCachedModuleLoader } from './preloadableLoader.ts';

test('createCachedModuleLoader caches single-flight promise and exposes resolved module synchronously', async () => {
  let loadCalls = 0;
  const stub = { displayName: 'StubView' };

  const handle = createCachedModuleLoader(async () => {
    loadCalls += 1;
    return { default: stub };
  });

  assert.equal(handle.getResolved(), null);
  const p1 = handle.load();
  const p2 = handle.load();
  assert.strictEqual(p1, p2);

  await p1;
  assert.equal(loadCalls, 1);
  assert.strictEqual(handle.getResolved(), stub);
});
