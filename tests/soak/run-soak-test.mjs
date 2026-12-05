#!/usr/bin/env node
/**
 * Catavor Mixed-Workload Endurance / Soak Test Harness.
 *
 * Drives continuous concurrent HTTP keep-alive traffic across 6 realistic endpoint
 * profiles while scraping /internal/metrics on a fixed interval to detect memory,
 * goroutine, or PostgreSQL connection-pool leaks.
 *
 * Usage:
 *   node soak/run-soak-test.mjs --base-url=http://127.0.0.1:18095 --duration-sec=300 --concurrency=24
 */

import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import {
  computeLatencyStats,
  evaluateSoakInvariants,
  parsePrometheusText,
} from './soak-stats.mjs';

function parseArgs(argv) {
  const cfg = {
    baseUrl: process.env.SOAK_BASE_URL || 'http://127.0.0.1:8000',
    durationSec: Number(process.env.SOAK_DURATION_SEC || 300),
    concurrency: Number(process.env.SOAK_CONCURRENCY || 24),
    sampleIntervalSec: Number(process.env.SOAK_SAMPLE_INTERVAL_SEC || 15),
    drainSec: Number(process.env.SOAK_DRAIN_SEC || 12),
    storeSlug: process.env.SOAK_STORE_SLUG || 'adidas',
    jsonOut: process.env.SOAK_JSON_OUT || '',
  };
  for (const arg of argv.slice(2)) {
    const [k, v] = arg.split('=');
    if (k === '--base-url' && v) cfg.baseUrl = v;
    else if (k === '--duration-sec' && v) cfg.durationSec = Number(v);
    else if (k === '--concurrency' && v) cfg.concurrency = Number(v);
    else if (k === '--sample-interval-sec' && v) cfg.sampleIntervalSec = Number(v);
    else if (k === '--drain-sec' && v) cfg.drainSec = Number(v);
    else if (k === '--store-slug' && v) cfg.storeSlug = v;
    else if (k === '--json-out' && v) cfg.jsonOut = v;
  }
  return cfg;
}

const cfg = parseArgs(process.argv);
const parsedBase = new URL(cfg.baseUrl);
const isHttps = parsedBase.protocol === 'https:';
const transport = isHttps ? https : http;
const agent = new transport.Agent({
  keepAlive: true,
  maxSockets: Math.max(cfg.concurrency + 4, 32),
  keepAliveMsecs: 15_000,
});

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  'Mozilla/5.0 (Android 14; Tablet; rv:133.0) Gecko/133.0 Firefox/133.0',
  'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
];

function buildScenario(seq) {
  const r = seq % 100;
  const slug = encodeURIComponent(cfg.storeSlug);
  if (r < 30) {
    const page = (seq % 3) + 1;
    return {
      name: 'catalog_products_page',
      method: 'GET',
      path: `/api/u/${slug}/products?page=${page}&limit=20`,
      headers: { Accept: 'application/json' },
    };
  }
  if (r < 50) {
    return {
      name: 'storefront_meta',
      method: 'GET',
      path: `/api/u/${slug}`,
      headers: { Accept: 'application/json' },
    };
  }
  if (r < 65) {
    const terms = ['sepatu', 'kaos', 'jaket', 'tas', 'running'];
    const q = terms[seq % terms.length];
    return {
      name: 'catalog_search_like',
      method: 'GET',
      path: `/api/u/${slug}/products?page=1&limit=12&search=${q}`,
      headers: { Accept: 'application/json' },
    };
  }
  if (r < 80) {
    const ua = USER_AGENTS[seq % USER_AGENTS.length];
    return {
      name: 'spa_html_entry',
      method: 'GET',
      path: seq % 2 === 0 ? '/' : `/u/${slug}`,
      headers: { 'User-Agent': ua, Accept: 'text/html' },
    };
  }
  if (r < 90) {
    const payload = JSON.stringify({
      store_slug: cfg.storeSlug,
      event_type: 'store_view',
      session_id: `soak_sess_${seq % 200}`,
      source: 'direct',
      campaign: `camp_${seq % 12}`,
    });
    return {
      name: 'public_telemetry_track',
      method: 'POST',
      path: '/api/analytics/track',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
      body: payload,
    };
  }
  return {
    name: seq % 2 === 0 ? 'healthz' : 'readyz',
    method: 'GET',
    path: seq % 2 === 0 ? '/healthz' : '/readyz',
    headers: { Accept: 'application/json' },
  };
}

function sendRequest(spec) {
  return new Promise((resolve) => {
    const started = performance.now();
    const req = transport.request(
      {
        hostname: parsedBase.hostname,
        port: parsedBase.port || (isHttps ? 443 : 80),
        path: spec.path,
        method: spec.method,
        headers: spec.headers || {},
        agent,
        timeout: 15_000,
      },
      (res) => {
        res.on('data', () => {});
        res.on('end', () => {
          resolve({
            ok: true,
            status: res.statusCode || 0,
            latencyMs: performance.now() - started,
          });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('ETIMEDOUT'));
    });
    req.on('error', (err) => {
      resolve({
        ok: false,
        status: 0,
        error: err.code || err.message,
        latencyMs: performance.now() - started,
      });
    });
    if (spec.body) req.write(spec.body);
    req.end();
  });
}

function fetchText(path) {
  return new Promise((resolve, reject) => {
    const req = transport.request(
      {
        hostname: parsedBase.hostname,
        port: parsedBase.port || (isHttps ? 443 : 80),
        path,
        method: 'GET',
        timeout: 10_000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () =>
          resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString('utf8') }),
        );
      },
    );
    req.on('error', reject);
    req.end();
  });
}

async function sampleServerMetrics(elapsedSec) {
  const m = await fetchText('/internal/metrics');
  if (m.status !== 200) {
    throw new Error(`/internal/metrics returned HTTP ${m.status}`);
  }
  const parsed = parsePrometheusText(m.body);
  return {
    elapsedSec: Number(elapsedSec.toFixed(1)),
    goroutines: parsed.catavor_go_goroutines ?? 0,
    allocBytes: parsed.catavor_go_memstats_alloc_bytes ?? 0,
    dbOpen: parsed.catavor_db_pool_open_connections ?? 0,
    dbInUse: parsed.catavor_db_pool_in_use_connections ?? 0,
    dbIdle: parsed.catavor_db_pool_idle_connections ?? 0,
    dbWaitTotal: parsed.catavor_db_pool_wait_count_total ?? 0,
    inFlight: parsed.catavor_http_in_flight_requests ?? 0,
    auditFailures: parsed.catavor_audit_write_failures_total ?? 0,
  };
}

async function main() {
  const ready = await fetchText('/readyz');
  if (ready.status !== 200) {
    throw new Error(`Target ${cfg.baseUrl}/readyz returned ${ready.status} before soak start`);
  }

  const baseline = await sampleServerMetrics(0);
  const timeline = [baseline];

  const MAX_RESERVOIR = 60_000;
  const reservoir = [];
  let totalRequests = 0;
  let http2xx = 0;
  let http3xx = 0;
  let http4xx = 0;
  let http5xx = 0;
  let networkErrors = 0;
  let maxLatencyMs = 0;
  let seqCounter = 0;
  const perRoute = {};

  console.log(
    `SOAK_START url=${cfg.baseUrl} duration_sec=${cfg.durationSec} concurrency=${cfg.concurrency} baseline_goroutines=${baseline.goroutines} baseline_alloc_mb=${(baseline.allocBytes / (1024 * 1024)).toFixed(2)}`,
  );

  const startedAt = performance.now();
  const stopAt = startedAt + cfg.durationSec * 1000;
  let running = true;

  const samplerTimer = setInterval(async () => {
    if (!running) return;
    try {
      const elapsedSec = (performance.now() - startedAt) / 1000;
      const snap = await sampleServerMetrics(elapsedSec);
      timeline.push(snap);
      console.log(
        `SOAK_SAMPLE t=${snap.elapsedSec}s reqs=${totalRequests} rps=${(totalRequests / Math.max(elapsedSec, 0.1)).toFixed(1)} 5xx=${http5xx} netErr=${networkErrors} goroutines=${snap.goroutines} alloc_mb=${(snap.allocBytes / (1024 * 1024)).toFixed(2)} db_open=${snap.dbOpen} db_in_use=${snap.dbInUse} db_wait=${snap.dbWaitTotal}`,
      );
    } catch (err) {
      console.error(`SOAK_SAMPLE_WARN: ${err.message}`);
    }
  }, Math.max(1, cfg.sampleIntervalSec) * 1000);

  async function workerLoop() {
    while (performance.now() < stopAt) {
      const seq = seqCounter++;
      const spec = buildScenario(seq);
      const res = await sendRequest(spec);
      totalRequests++;
      if (!perRoute[spec.name]) {
        perRoute[spec.name] = { count: 0, http5xx: 0, http4xx: 0, netErr: 0 };
      }
      perRoute[spec.name].count++;

      if (!res.ok) {
        networkErrors++;
        perRoute[spec.name].netErr++;
      } else if (res.status >= 500) {
        http5xx++;
        perRoute[spec.name].http5xx++;
      } else if (res.status >= 400) {
        http4xx++;
        perRoute[spec.name].http4xx++;
      } else if (res.status >= 300) {
        http3xx++;
      } else if (res.status >= 200) {
        http2xx++;
      }

      if (res.latencyMs > maxLatencyMs) maxLatencyMs = res.latencyMs;
      if (reservoir.length < MAX_RESERVOIR) {
        reservoir.push(res.latencyMs);
      } else {
        const j = Math.floor(Math.random() * totalRequests);
        if (j < MAX_RESERVOIR) reservoir[j] = res.latencyMs;
      }
    }
  }

  await Promise.all(Array.from({ length: cfg.concurrency }, () => workerLoop()));
  running = false;
  clearInterval(samplerTimer);

  const actualDurationSec = (performance.now() - startedAt) / 1000;
  agent.destroy();
  // Wait post-load drain (> fasthttp's 10s MaxIdleWorkerDuration) so idle workers and DB pool settle cleanly
  const drainSec = Math.max(3, cfg.drainSec);
  await new Promise((r) => setTimeout(r, drainSec * 1000));

  const postReadyz = await fetchText('/readyz');
  const postDrain = await sampleServerMetrics(actualDurationSec + drainSec);
  timeline.push(postDrain);

  const latency = computeLatencyStats(reservoir);
  latency.max = Number(maxLatencyMs.toFixed(2));
  const peakGoroutines = Math.max(...timeline.map((s) => s.goroutines));
  const peakAllocBytes = Math.max(...timeline.map((s) => s.allocBytes));
  const warmupSnap =
    timeline.find((s) => s.elapsedSec >= Math.min(45, cfg.durationSec * 0.25)) || baseline;

  const summary = {
    baseUrl: cfg.baseUrl,
    durationSec: Number(actualDurationSec.toFixed(2)),
    concurrency: cfg.concurrency,
    totalRequests,
    throughputRps: Number((totalRequests / Math.max(actualDurationSec, 0.1)).toFixed(1)),
    http2xx,
    http3xx,
    http4xx,
    http5xx,
    networkErrors,
    latencyMs: latency,
    baselineGoroutines: baseline.goroutines,
    peakGoroutines,
    postDrainGoroutines: postDrain.goroutines,
    baselineAllocBytes: baseline.allocBytes,
    warmupAllocBytes: warmupSnap.allocBytes,
    peakAllocBytes,
    postDrainAllocBytes: postDrain.allocBytes,
    postDrainDbOpen: postDrain.dbOpen,
    postDrainDbInUse: postDrain.dbInUse,
    postDrainDbIdle: postDrain.dbIdle,
    dbPoolWaitTotal: postDrain.dbWaitTotal,
    postDrainInFlight: postDrain.inFlight,
    postDrainAuditFailures: postDrain.auditFailures,
    postDrainReadyz: postReadyz.status,
    perRoute,
    samplesCount: timeline.length,
  };

  const verdict = evaluateSoakInvariants(summary);
  summary.verdict = verdict;

  if (cfg.jsonOut) {
    fs.writeFileSync(cfg.jsonOut, JSON.stringify({ summary, timeline }, null, 2), 'utf8');
  }

  console.log('=== SOAK TEST SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
  console.log(`SOAK_VERDICT=${verdict.passed ? 'PASSED' : 'FAILED'}`);
  if (!verdict.passed) {
    for (const f of verdict.failures) console.error(`SOAK_FAIL: ${f}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`SOAK_FATAL: ${err.stack || err.message}`);
  process.exit(1);
});
