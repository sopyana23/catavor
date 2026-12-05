/**
 * Pure statistics & invariant helpers for Catavor mixed-workload endurance/soak testing.
 */

export function parsePrometheusText(text) {
  const out = {};
  if (!text) return out;
  for (const rawLine of String(text).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const spaceIdx = line.lastIndexOf(' ');
    if (spaceIdx <= 0) continue;
    const metricKey = line.slice(0, spaceIdx).trim();
    const rawVal = line.slice(spaceIdx + 1).trim();
    const num = Number(rawVal);
    if (!Number.isFinite(num)) continue;
    if (!metricKey.includes('{')) {
      out[metricKey] = num;
    }
  }
  return out;
}

export function computeLatencyStats(samplesMs) {
  if (!Array.isArray(samplesMs) || samplesMs.length === 0) {
    return { count: 0, min: 0, mean: 0, p50: 0, p95: 0, p99: 0, max: 0 };
  }
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const n = sorted.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += sorted[i];
  const pct = (p) => {
    const idx = Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1));
    return Number(sorted[idx].toFixed(2));
  };
  return {
    count: n,
    min: Number(sorted[0].toFixed(2)),
    mean: Number((sum / n).toFixed(2)),
    p50: pct(50),
    p95: pct(95),
    p99: pct(99),
    max: Number(sorted[n - 1].toFixed(2)),
  };
}

export function evaluateSoakInvariants(report, limits = {}) {
  const maxGoroutineDelta = limits.maxGoroutineDelta ?? 8;
  const maxHeapGrowthBytes = limits.maxHeapGrowthBytes ?? 40 * 1024 * 1024;
  const failures = [];

  if ((report.http5xx ?? 0) > 0) {
    failures.push(`HTTP 5xx detected: ${report.http5xx}`);
  }
  if ((report.networkErrors ?? 0) > 0) {
    failures.push(`Network/transport errors detected: ${report.networkErrors}`);
  }
  if (report.postDrainReadyz !== 200) {
    failures.push(`Post-drain /readyz returned ${report.postDrainReadyz} (expected 200)`);
  }
  if ((report.postDrainInFlight ?? 0) > 1) {
    failures.push(`Post-drain in-flight HTTP requests leaked: ${report.postDrainInFlight} (expected <= 1 for metrics scrape itself)`);
  }
  if ((report.postDrainDbInUse ?? 0) !== 0) {
    failures.push(`Post-drain DB pool in-use connections leaked: ${report.postDrainDbInUse}`);
  }
  if ((report.postDrainAuditFailures ?? 0) > 0) {
    failures.push(`Audit write failures detected: ${report.postDrainAuditFailures}`);
  }
  const goroutineDelta = (report.postDrainGoroutines ?? 0) - (report.baselineGoroutines ?? 0);
  if (goroutineDelta > maxGoroutineDelta) {
    failures.push(
      `Goroutine count grew beyond threshold: baseline=${report.baselineGoroutines} postDrain=${report.postDrainGoroutines} (delta=+${goroutineDelta} > +${maxGoroutineDelta})`,
    );
  }
  const warmupAlloc = report.warmupAllocBytes ?? report.baselineAllocBytes ?? 0;
  const heapGrowth = (report.postDrainAllocBytes ?? 0) - warmupAlloc;
  if (heapGrowth > maxHeapGrowthBytes) {
    failures.push(
      `Go heap alloc grew beyond plateau limit: warmup=${warmupAlloc} postDrain=${report.postDrainAllocBytes} (delta=+${(heapGrowth / (1024 * 1024)).toFixed(2)} MB)`,
    );
  }

  return {
    passed: failures.length === 0,
    goroutineDelta,
    heapGrowthBytes: heapGrowth,
    failures,
  };
}
