/**
 * Adaptive Background Web Worker Pool for ULTRON-OS.
 * Adapted from Colin-Brain-Trader-Sync `workerPool.ts`.
 *
 * Uses `memoryBudget.workerThreadCount` to keep thread allocations safe
 * on mobile/Android WebView devices, with automatic main-thread fallback.
 */

import { detectMemoryBudget, MemoryBudget, WatermarkState } from './memoryBudget';
import type { WorkerRequest, WorkerResponse } from '../workers/ultronAsset.worker';

export interface WorkerPoolTelemetry {
  activeWorkers: number;
  jobsCompleted: number;
  lastJobMs: number;
  opsPerSec: number;
  watermarkState: WatermarkState;
  throttled: boolean;
  usingWorkers: boolean;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

type PendingEntry = {
  resolve: (resp: WorkerResponse) => void;
  reject: (err: Error) => void;
};

export class UltronWorkerPool {
  private workers: Worker[] = [];
  private rrIndex = 0;
  private nextRequestId = 1;
  private pending = new Map<number, PendingEntry>();
  private telemetry: WorkerPoolTelemetry = {
    activeWorkers: 0,
    jobsCompleted: 0,
    lastJobMs: 0,
    opsPerSec: 0,
    watermarkState: 'nominal',
    throttled: false,
    usingWorkers: false,
  };

  constructor(budget?: MemoryBudget) {
    this.init(budget ?? detectMemoryBudget());
  }

  private init(budget: MemoryBudget): void {
    this.telemetry.watermarkState = budget.watermarkState;
    this.telemetry.throttled = budget.watermarkState !== 'nominal';
    if (typeof Worker === 'undefined') return;
    const count = Math.max(1, Math.min(4, budget.workerThreadCount));
    try {
      for (let i = 0; i < count; i++) {
        const w = new Worker(new URL('../workers/ultronAsset.worker.ts', import.meta.url), {
          type: 'module',
        });
        w.onmessage = (e: MessageEvent<WorkerResponse>) => {
          const entry = this.pending.get(e.data.id);
          if (!entry) return;
          this.pending.delete(e.data.id);
          this.telemetry.jobsCompleted += 1;
          this.telemetry.lastJobMs = e.data.durationMs;
          if (e.data.type === 'benchmark') {
            this.telemetry.opsPerSec = e.data.opsPerSec;
          }
          entry.resolve(e.data);
        };
        w.onerror = (err) => {
          console.warn('ULTRON worker error:', err.message);
        };
        this.workers.push(w);
      }
      this.telemetry.activeWorkers = this.workers.length;
      this.telemetry.usingWorkers = this.workers.length > 0;
    } catch {
      this.workers = [];
      this.telemetry.usingWorkers = false;
    }
  }

  public getTelemetry(): WorkerPoolTelemetry {
    const budget = detectMemoryBudget();
    return {
      ...this.telemetry,
      watermarkState: budget.watermarkState,
      throttled: budget.watermarkState !== 'nominal',
    };
  }

  private dispatch(req: DistributiveOmit<WorkerRequest, 'id'>): Promise<WorkerResponse> {
    if (this.workers.length === 0) {
      return Promise.reject(new Error('Workers unavailable'));
    }
    const id = this.nextRequestId++;
    const payload = { ...req, id } as WorkerRequest;
    const worker = this.workers[this.rrIndex % this.workers.length];
    this.rrIndex += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage(payload);
    });
  }

  public async scanDuplicates(
    items: { id: string; kind: string; title: string }[]
  ): Promise<{ duplicateIds: string[]; durationMs: number; viaWorker: boolean }> {
    try {
      const resp = await this.dispatch({ type: 'duplicate_scan', items });
      if (resp.type === 'duplicate_scan') {
        return { duplicateIds: resp.duplicateIds, durationMs: resp.durationMs, viaWorker: true };
      }
    } catch {
      // Main-thread fallback
    }
    const start = performance.now();
    const seen = new Set<string>();
    const duplicateIds: string[] = [];
    for (const item of items) {
      const key = `${item.kind}:${item.title.trim().toLowerCase()}`;
      if (seen.has(key) || /unnecessary|temp|unused/i.test(item.title)) {
        duplicateIds.push(item.id);
      } else {
        seen.add(key);
      }
    }
    const durationMs = Number((performance.now() - start).toFixed(2));
    this.telemetry.jobsCompleted += 1;
    this.telemetry.lastJobMs = durationMs;
    return { duplicateIds, durationMs, viaWorker: false };
  }

  public async runBenchmark(iterations = 60000): Promise<{ opsPerSec: number; durationMs: number; viaWorker: boolean }> {
    try {
      const resp = await this.dispatch({ type: 'benchmark', iterations });
      if (resp.type === 'benchmark') {
        return { opsPerSec: resp.opsPerSec, durationMs: resp.durationMs, viaWorker: true };
      }
    } catch {
      // Fallback
    }
    const start = performance.now();
    let acc = 0;
    for (let i = 0; i < iterations; i++) acc += Math.sin(i * 0.01) * Math.cos(i * 0.02);
    if (acc === 99999999) console.log(acc);
    const durationMs = Math.max(0.1, Number((performance.now() - start).toFixed(2)));
    const opsPerSec = Math.round((iterations / durationMs) * 1000);
    this.telemetry.jobsCompleted += 1;
    this.telemetry.lastJobMs = durationMs;
    this.telemetry.opsPerSec = opsPerSec;
    return { opsPerSec, durationMs, viaWorker: false };
  }

  public dispose(): void {
    for (const w of this.workers) w.terminate();
    this.workers = [];
    this.pending.clear();
    this.telemetry.activeWorkers = 0;
    this.telemetry.usingWorkers = false;
  }
}
