/**
 * Per-Device RAM Profiler, Adaptive Memory Ceiling & Sharded Allocation Helper.
 * Adapted for ULTRON-OS from the Colin-Brain-Trader-Sync memory guard.
 *
 * Caps Android / mobile WebView allocations at 25–30% of detected device RAM
 * to prevent UI stalls, GC thrashing, and Low Memory Killer terminations.
 */

export type WatermarkState = 'nominal' | 'throttle' | 'critical';

export interface MemoryBudget {
  deviceClass: 'workstation' | 'desktop' | 'tablet' | 'mobile';
  isAndroidWebView: boolean;
  totalRamGb: number;
  cpuCores: number;
  ramFraction: number;
  ramCeilingMb: number;
  activeHeapMb: number;
  heapSource: 'performance.memory' | 'tracked_buffers';
  heapUtilizationPct: number;
  watermarkState: WatermarkState;
  maxPopulationShardSize: number;
  workerThreadCount: number;
  gcFlushInterval: number;
}

export interface ShardedAllocation {
  localRamMb: number;
  peerRamMb: number;
  localPct: number;
  peerPct: number;
  localTaskShare: number;
  peerTaskShare: number;
}

interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number;
    totalJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
}

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

let trackedBytes = 0;

export function registerTrackedBuffer(bytes: number): void {
  if (!Number.isFinite(bytes)) return;
  trackedBytes = Math.max(0, trackedBytes + bytes);
}

export function releaseTrackedBuffer(bytes: number): void {
  if (!Number.isFinite(bytes)) return;
  trackedBytes = Math.max(0, trackedBytes - bytes);
}

export function flushTrackedBuffers(): void {
  trackedBytes = 0;
}

export function detectMemoryBudget(estimatedAssetMb = 0): MemoryBudget {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as NavigatorWithMemory;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroidWebView = /Android/i.test(ua) && (/wv\b/i.test(ua) || /Version\/[\d.]+/i.test(ua));
  const isMobile = /Android|iPhone|iPod/i.test(ua) || (nav.deviceMemory !== undefined && nav.deviceMemory <= 4);
  const isTablet = /iPad|Tablet/i.test(ua);

  const rawMem = typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0 ? nav.deviceMemory : isMobile ? 4 : 8;
  const cpuCores = Math.max(1, typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : isMobile ? 4 : 6);

  const deviceClass: MemoryBudget['deviceClass'] =
    isMobile
      ? 'mobile'
      : isTablet
        ? 'tablet'
        : rawMem >= 16 && cpuCores >= 8
          ? 'workstation'
          : 'desktop';

  // Keep mobile / Android WebView strictly <= 25-30% of detected RAM
  const ramFraction = isAndroidWebView ? 0.25 : deviceClass === 'mobile' ? 0.28 : deviceClass === 'tablet' ? 0.35 : 0.45;
  const ramCeilingMb = Math.max(256, Math.min(isMobile ? 1536 : 4096, Math.round(rawMem * 1024 * ramFraction)));

  const perf = (typeof performance !== 'undefined' ? performance : {}) as PerformanceWithMemory;
  let activeHeapMb = 0;
  let heapSource: MemoryBudget['heapSource'] = 'tracked_buffers';

  if (perf.memory && perf.memory.usedJSHeapSize > 0) {
    activeHeapMb = Number((perf.memory.usedJSHeapSize / (1024 * 1024) + estimatedAssetMb).toFixed(1));
    heapSource = 'performance.memory';
  } else {
    activeHeapMb = Number((trackedBytes / (1024 * 1024) + estimatedAssetMb + 24).toFixed(1));
  }

  const heapUtilizationPct = Math.min(100, Math.round((activeHeapMb / ramCeilingMb) * 100));
  const watermarkState: WatermarkState =
    heapUtilizationPct >= 85 ? 'critical' : heapUtilizationPct >= 65 ? 'throttle' : 'nominal';

  const workerThreadCount =
    watermarkState === 'critical'
      ? 1
      : deviceClass === 'mobile'
        ? Math.min(2, Math.max(1, Math.floor(cpuCores / 2)))
        : Math.min(4, Math.max(1, cpuCores - 1));

  const maxPopulationShardSize =
    deviceClass === 'mobile' ? 32 : deviceClass === 'tablet' ? 64 : 128;

  const gcFlushInterval =
    watermarkState === 'critical' ? 5 : watermarkState === 'throttle' ? 12 : 25;

  return {
    deviceClass,
    isAndroidWebView,
    totalRamGb: rawMem,
    cpuCores,
    ramFraction,
    ramCeilingMb,
    activeHeapMb,
    heapSource,
    heapUtilizationPct,
    watermarkState,
    maxPopulationShardSize,
    workerThreadCount,
    gcFlushInterval,
  };
}

export function computeShardedAllocation(
  localCeilingMb: number,
  peerCeilingMb: number | null,
  totalTasks = 100
): ShardedAllocation {
  const safeLocal = Math.max(128, localCeilingMb);
  const safePeer = peerCeilingMb && peerCeilingMb > 0 ? peerCeilingMb : 0;
  const total = safeLocal + safePeer;
  const localPct = Math.round((safeLocal / total) * 100);
  const peerPct = 100 - localPct;
  const localTaskShare = Math.round((totalTasks * localPct) / 100);
  const peerTaskShare = totalTasks - localTaskShare;

  return {
    localRamMb: safeLocal,
    peerRamMb: safePeer,
    localPct,
    peerPct,
    localTaskShare,
    peerTaskShare,
  };
}
