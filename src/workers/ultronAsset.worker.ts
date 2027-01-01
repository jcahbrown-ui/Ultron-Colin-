/**
 * Background Web Worker for ULTRON-OS heavy compute offload.
 * Keeps mobile/Android WebView UI threads responsive during:
 *  - library duplicate/integrity scanning
 *  - command corpus vector scoring
 *  - lightweight stress/throughput benchmarking
 */

export type WorkerRequest =
  | { id: number; type: 'duplicate_scan'; items: { id: string; kind: string; title: string }[] }
  | { id: number; type: 'neural_batch_hash'; phrases: string[] }
  | { id: number; type: 'benchmark'; iterations: number };

export type WorkerResponse =
  | { id: number; type: 'duplicate_scan'; duplicateIds: string[]; durationMs: number }
  | { id: number; type: 'neural_batch_hash'; hashes: string[]; durationMs: number }
  | { id: number; type: 'benchmark'; opsPerSec: number; durationMs: number };

function fnv1a(str: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  const start = performance.now();

  if (req.type === 'duplicate_scan') {
    const seen = new Set<string>();
    const duplicateIds: string[] = [];
    for (const item of req.items) {
      const key = `${item.kind}:${item.title.trim().toLowerCase()}`;
      if (seen.has(key) || /unnecessary|temp|unused/i.test(item.title)) {
        duplicateIds.push(item.id);
      } else {
        seen.add(key);
      }
    }
    const resp: WorkerResponse = {
      id: req.id,
      type: 'duplicate_scan',
      duplicateIds,
      durationMs: Number((performance.now() - start).toFixed(2)),
    };
    self.postMessage(resp);
    return;
  }

  if (req.type === 'neural_batch_hash') {
    const hashes = req.phrases.map((p) => fnv1a(p.trim().toLowerCase()));
    const resp: WorkerResponse = {
      id: req.id,
      type: 'neural_batch_hash',
      hashes,
      durationMs: Number((performance.now() - start).toFixed(2)),
    };
    self.postMessage(resp);
    return;
  }

  if (req.type === 'benchmark') {
    let acc = 0;
    const iters = Math.max(1000, Math.min(250000, req.iterations));
    for (let i = 0; i < iters; i++) {
      acc += Math.sin(i * 0.01) * Math.cos(i * 0.02);
    }
    const durationMs = Math.max(0.1, performance.now() - start);
    // Use acc so loop isn't optimized out
    if (acc === 99999999) console.log(acc);
    const resp: WorkerResponse = {
      id: req.id,
      type: 'benchmark',
      opsPerSec: Math.round((iters / durationMs) * 1000),
      durationMs: Number(durationMs.toFixed(2)),
    };
    self.postMessage(resp);
  }
};
