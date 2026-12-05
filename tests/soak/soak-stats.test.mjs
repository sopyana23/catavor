import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLatencyStats,
  evaluateSoakInvariants,
  parsePrometheusText,
} from './soak-stats.mjs';

test('parsePrometheusText extracts unlabelled gauges and ignores comments/histograms', () => {
  const sample = [
    '# HELP catavor_go_goroutines Number of active goroutines.',
    '# TYPE catavor_go_goroutines gauge',
    'catavor_go_goroutines 29',
    'catavor_go_memstats_alloc_bytes 14250120',
    'catavor_db_pool_in_use_connections 0',
    'catavor_http_requests_total{method="GET",route="/healthz",status_class="2xx",status="200"} 100',
  ].join('\n');

  const parsed = parsePrometheusText(sample);
  assert.equal(parsed.catavor_go_goroutines, 29);
  assert.equal(parsed.catavor_go_memstats_alloc_bytes, 14250120);
  assert.equal(parsed.catavor_db_pool_in_use_connections, 0);
  assert.equal(Object.prototype.hasOwnProperty.call(parsed, 'catavor_http_requests_total'), false);
});

test('computeLatencyStats returns accurate percentiles and bounds', () => {
  const vals = Array.from({ length: 100 }, (_, i) => i + 1);
  const stats = computeLatencyStats(vals);
  assert.equal(stats.count, 100);
  assert.equal(stats.min, 1);
  assert.equal(stats.p50, 50);
  assert.equal(stats.p95, 95);
  assert.equal(stats.p99, 99);
  assert.equal(stats.max, 100);
  assert.equal(stats.mean, 50.5);
});

test('evaluateSoakInvariants passes clean plateau and flags leaks/5xx accurately', () => {
  const clean = evaluateSoakInvariants({
    http5xx: 0,
    networkErrors: 0,
    postDrainReadyz: 200,
    postDrainInFlight: 1,
    postDrainDbInUse: 0,
    postDrainAuditFailures: 0,
    baselineGoroutines: 22,
    postDrainGoroutines: 25,
    warmupAllocBytes: 18 * 1024 * 1024,
    postDrainAllocBytes: 24 * 1024 * 1024,
  });
  assert.equal(clean.passed, true);
  assert.equal(clean.failures.length, 0);

  const leaky = evaluateSoakInvariants({
    http5xx: 2,
    networkErrors: 0,
    postDrainReadyz: 200,
    postDrainInFlight: 3,
    postDrainDbInUse: 3,
    postDrainAuditFailures: 0,
    baselineGoroutines: 20,
    postDrainGoroutines: 85,
    warmupAllocBytes: 15 * 1024 * 1024,
    postDrainAllocBytes: 95 * 1024 * 1024,
  });
  assert.equal(leaky.passed, false);
  assert.equal(leaky.failures.length, 5);
});
