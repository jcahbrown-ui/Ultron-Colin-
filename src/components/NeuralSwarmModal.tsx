import React, { useState } from 'react';
import {
  Activity,
  Brain,
  Cpu,
  Download,
  Gauge,
  Network,
  RefreshCw,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { MemoryBudget } from '../utils/memoryBudget';
import {
  INTENT_LABELS,
  IntentPrediction,
  NeuralTelemetrySnapshot,
  ULTRON_INTENTS,
  UltronIntentId,
} from '../utils/intentNeuralEngine';
import { SwarmMode, SwarmSnapshot } from '../utils/swarmCoordinator';
import { WorkerPoolTelemetry } from '../utils/ultronWorkerPool';

interface NeuralSwarmModalProps {
  neural: NeuralTelemetrySnapshot;
  memory: MemoryBudget;
  workerPool: WorkerPoolTelemetry;
  swarm: SwarmSnapshot;
  onClose: () => void;
  onTestPhrase: (text: string) => IntentPrediction;
  onTrainCorrection: (text: string, intent: UltronIntentId) => void;
  onReEducate: () => void;
  onResetNeural: () => void;
  onExportBundle: (format: 'i8' | 'f16') => void;
  onImportBundle: (jsonText: string) => { ok: boolean; message: string };
  onRunBenchmark: () => Promise<{ opsPerSec: number; durationMs: number; viaWorker: boolean }>;
  onScanDuplicates: () => Promise<{ duplicateIds: string[]; durationMs: number; viaWorker: boolean }>;
  onPurgeDuplicates: () => number;
  onFlushMemory: () => void;
  onSetSwarmMode: (mode: SwarmMode, roomId: string, wsUrl: string) => void;
  onSyncNeuralDelta: () => void;
  onCreateRtcOffer: () => Promise<string>;
  onAcceptRtcOffer: (offerToken: string) => Promise<string>;
  onAcceptRtcAnswer: (answerToken: string) => Promise<void>;
}

export const NeuralSwarmModal: React.FC<NeuralSwarmModalProps> = ({
  neural,
  memory,
  workerPool,
  swarm,
  onClose,
  onTestPhrase,
  onTrainCorrection,
  onReEducate,
  onResetNeural,
  onExportBundle,
  onImportBundle,
  onRunBenchmark,
  onScanDuplicates,
  onPurgeDuplicates,
  onFlushMemory,
  onSetSwarmMode,
  onSyncNeuralDelta,
  onCreateRtcOffer,
  onAcceptRtcOffer,
  onAcceptRtcAnswer,
}) => {
  const [tab, setTab] = useState<'neural' | 'workers' | 'swarm'>('neural');
  const [probeText, setProbeText] = useState('altron clear done tasks');
  const [probeResult, setProbeResult] = useState<IntentPrediction | null>(null);
  const [correctIntent, setCorrectIntent] = useState<UltronIntentId>('clear_completed_tasks');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [roomDraft, setRoomDraft] = useState(swarm.roomId);
  const [wsDraft, setWsDraft] = useState(swarm.wsUrl);
  const [foundDupes, setFoundDupes] = useState<number>(0);
  const [localRtcToken, setLocalRtcToken] = useState('');
  const [remoteRtcToken, setRemoteRtcToken] = useState('');
  const [busy, setBusy] = useState(false);

  const handleProbe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!probeText.trim()) return;
    const res = onTestPhrase(probeText);
    setProbeResult(res);
    setCorrectIntent(res.intent);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    const res = onImportBundle(txt);
    setStatusMsg(res.message);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col border border-[#22FF7A] bg-[#06120A] shadow-[0_0_48px_rgba(34,255,122,0.2)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#164429] px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 border border-[#38BDF8] bg-[#38BDF8]/10 flex items-center justify-center text-[#38BDF8]">
              <Brain className="w-4 h-4" />
            </span>
            <div>
              <div className="text-[10px] font-mono-tabular tracking-[0.14em] text-[#6FA883]">
                ULTRON-OS · NEURAL INTENT, RAM GUARD &amp; SWARM BUS
              </div>
              <h2 className="font-display text-lg font-bold text-[#D8FBE4]">
                NEURAL ENGINE &amp; WORKER INFRASTRUCTURE
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 border border-[#164429] text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#164429] bg-[#040B06] shrink-0 font-mono-tabular text-xs">
          {(
            [
              { id: 'neural', label: 'NEURAL SPEECH & INTENT', icon: Brain },
              { id: 'workers', label: 'RAM GUARD & WORKERS', icon: Cpu },
              { id: 'swarm', label: 'STANDALONE SWARM SYNC', icon: Network },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 border-b-2 transition-colors cursor-pointer ${
                tab === id
                  ? 'border-[#22FF7A] text-[#22FF7A] bg-[#092013]'
                  : 'border-transparent text-[#6FA883] hover:text-[#D8FBE4]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 font-mono-tabular text-xs">
          {statusMsg && (
            <div className="border border-[#38BDF8]/70 bg-[#051824] px-3 py-2 text-[#7DD3FC]">
              {statusMsg}
            </div>
          )}

          {tab === 'neural' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">LINEAGE HASH</div>
                  <div className="text-sm font-bold text-[#38BDF8] mt-0.5">{neural.lineageHash}</div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">ONLINE ACCURACY</div>
                  <div className="text-sm font-bold text-[#22FF7A] mt-0.5">{neural.accuracyPct}%</div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">SAMPLES LEARNED</div>
                  <div className="text-sm font-bold text-[#D8FBE4] mt-0.5">{neural.samplesSeen}</div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">DRIFT DETECTOR</div>
                  <div
                    className={`text-sm font-bold mt-0.5 ${
                      neural.drift.status === 'DRIFT_DETECTED' ? 'text-[#F43F5E]' : 'text-[#22FF7A]'
                    }`}
                  >
                    {neural.drift.status === 'DRIFT_DETECTED' ? 'DRIFT ALERT' : 'NOMINAL'}
                  </div>
                </div>
              </div>

              {/* Architecture & Drift Detail */}
              <div className="border border-[#123721] bg-[#040B06] p-3.5 space-y-1.5 text-[11px] text-[#87BA98]">
                <div className="flex flex-wrap justify-between gap-2">
                  <span>
                    Architecture: MLP <strong className="text-[#D8FBE4]">{neural.featureDim} → {neural.hiddenDim} (LayerNorm + GELU) → {ULTRON_INTENTS.length} Softmax</strong>
                  </span>
                  <span>
                    Page-Hinkley stat: <strong className="text-[#D8FBE4]">{neural.drift.phStat}</strong> / {neural.drift.threshold} (avg residual {neural.drift.meanResidual})
                  </span>
                </div>
                <p className="font-sans text-[#A3D9B5]">
                  Normalizes noisy voice transcripts (&ldquo;altron&rdquo; → &ldquo;ultron&rdquo;, &ldquo;clear done&rdquo; → &ldquo;clear completed tasks&rdquo;), predicts your intent locally in &lt;1ms, and continuously adapts to your phrasing via online gradient updates.
                </p>
              </div>

              {/* Live Speech / Intent Probe & Teach Form */}
              <form onSubmit={handleProbe} className="border border-[#164429] bg-[#040B06] p-3.5 space-y-2.5">
                <div className="text-[11px] font-semibold text-[#22FF7A]">
                  TEST &amp; TRAIN PHRASE (SPEECH / TEXT)
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={probeText}
                    onChange={(e) => setProbeText(e.target.value)}
                    placeholder="Type a voice transcript or command phrase..."
                    className="flex-1 bg-[#06120A] border border-[#164429] px-3 py-2 text-xs text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 font-semibold cursor-pointer"
                  >
                    PREDICT INTENT
                  </button>
                </div>

                {probeResult && (
                  <div className="border border-[#123721] bg-[#06120A] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[#6FA883]">Normalized: </span>
                        <span className="text-[#D8FBE4]">&ldquo;{probeResult.normalizedText}&rdquo;</span>
                      </div>
                      <span className="text-[#22FF7A] font-bold">
                        {probeResult.label} ({probeResult.confidence}%)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#10301D]">
                      <span className="text-[10px] text-[#6FA883]">TEACH CORRECT INTENT:</span>
                      <select
                        value={correctIntent}
                        onChange={(e) => setCorrectIntent(e.target.value as UltronIntentId)}
                        className="bg-[#040B06] border border-[#164429] px-2 py-1 text-[11px] text-[#D8FBE4] focus:outline-none"
                      >
                        {ULTRON_INTENTS.map((id) => (
                          <option key={id} value={id}>
                            {INTENT_LABELS[id]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          onTrainCorrection(probeText, correctIntent);
                          const updated = onTestPhrase(probeText);
                          setProbeResult(updated);
                          setStatusMsg(`Trained MLP on "${probeText}" → ${INTENT_LABELS[correctIntent]}.`);
                        }}
                        className="px-3 py-1 border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 text-[11px] font-semibold cursor-pointer"
                      >
                        LEARN NOW
                      </button>
                    </div>
                  </div>
                )}
              </form>

              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onReEducate();
                    setStatusMsg('Re-educated neural weights on recent command corpus and reset DriftDetector.');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A] hover:bg-[#22FF7A]/22 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>RE-EDUCATE &amp; CLEAR DRIFT</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportBundle('i8');
                    setStatusMsg('Exported quantized Int8 neural bundle JSON.');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#38BDF8] bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/22 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>EXPORT INT8</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportBundle('f16');
                    setStatusMsg('Exported quantized Float16 neural bundle JSON.');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#E879F9] bg-[#E879F9]/12 text-[#E879F9] hover:bg-[#E879F9]/22 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>EXPORT F16</span>
                </button>
                <label className="flex items-center gap-1.5 px-3 py-2 border border-[#F59E0B] bg-[#F59E0B]/12 text-[#F59E0B] hover:bg-[#F59E0B]/22 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>IMPORT BUNDLE</span>
                  <input type="file" accept="application/json" onChange={handleFileImport} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    onResetNeural();
                    setStatusMsg('Neural engine reset and freshly bootstrapped.');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#F43F5E]/70 bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E]/20 cursor-pointer ml-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>RESET</span>
                </button>
              </div>
            </>
          )}

          {tab === 'workers' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">DEVICE CLASS</div>
                  <div className="text-sm font-bold text-[#D8FBE4] mt-0.5 uppercase">
                    {memory.deviceClass} {memory.isAndroidWebView ? '(WV)' : ''}
                  </div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">RAM CEILING</div>
                  <div className="text-sm font-bold text-[#22FF7A] mt-0.5">
                    {memory.ramCeilingMb} MB ({Math.round(memory.ramFraction * 100)}%)
                  </div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">WORKER THREADS</div>
                  <div className="text-sm font-bold text-[#38BDF8] mt-0.5">
                    {workerPool.activeWorkers} {workerPool.usingWorkers ? 'LIVE' : 'FALLBACK'}
                  </div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">WATERMARK</div>
                  <div
                    className={`text-sm font-bold mt-0.5 uppercase ${
                      memory.watermarkState === 'critical'
                        ? 'text-[#F43F5E]'
                        : memory.watermarkState === 'throttle'
                          ? 'text-[#F59E0B]'
                          : 'text-[#22FF7A]'
                    }`}
                  >
                    {memory.watermarkState}
                  </div>
                </div>
              </div>

              <div className="border border-[#123721] bg-[#040B06] p-3.5 space-y-2">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#6FA883]">
                    ACTIVE HEAP ({memory.heapSource === 'performance.memory' ? 'JS Heap' : 'Tracked Buffers'})
                  </span>
                  <span className="text-[#D8FBE4] font-bold">
                    {memory.activeHeapMb} / {memory.ramCeilingMb} MB ({memory.heapUtilizationPct}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-[#0B2214] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      memory.watermarkState === 'critical'
                        ? 'bg-[#F43F5E]'
                        : memory.watermarkState === 'throttle'
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#22FF7A]'
                    }`}
                    style={{ width: `${Math.min(100, memory.heapUtilizationPct)}%` }}
                  />
                </div>
                <div className="flex flex-wrap justify-between text-[11px] text-[#87BA98] pt-1">
                  <span>Jobs offloaded: <strong className="text-[#D8FBE4]">{workerPool.jobsCompleted}</strong></span>
                  <span>Last job: <strong className="text-[#D8FBE4]">{workerPool.lastJobMs} ms</strong></span>
                  <span>Throughput: <strong className="text-[#22FF7A]">{workerPool.opsPerSec.toLocaleString()} ops/s</strong></span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const res = await onRunBenchmark();
                      setStatusMsg(
                        `Benchmark complete via ${res.viaWorker ? 'Web Worker' : 'main thread'}: ${res.opsPerSec.toLocaleString()} ops/s in ${res.durationMs} ms.`
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A] hover:bg-[#22FF7A]/22 disabled:opacity-50 cursor-pointer"
                >
                  <Gauge className="w-3.5 h-3.5" />
                  <span>RUN WORKER BENCHMARK</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const res = await onScanDuplicates();
                      setFoundDupes(res.duplicateIds.length);
                      setStatusMsg(
                        `Library scan via ${res.viaWorker ? 'Web Worker' : 'main thread'} found ${res.duplicateIds.length} duplicate/unused item(s) in ${res.durationMs} ms.`
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#38BDF8] bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/22 disabled:opacity-50 cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>OFFLOAD DUPLICATE SCAN</span>
                </button>
                {foundDupes > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const removed = onPurgeDuplicates();
                      setFoundDupes(0);
                      setStatusMsg(`Purged ${removed} duplicate/unused item(s) from Product Library.`);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 border border-[#F43F5E] bg-[#F43F5E]/15 text-[#F43F5E] hover:bg-[#F43F5E]/25 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>PURGE {foundDupes} DUPES</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onFlushMemory();
                    setStatusMsg('Flushed tracked tensor/asset buffers.');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#F59E0B] bg-[#F59E0B]/12 text-[#F59E0B] hover:bg-[#F59E0B]/22 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>FLUSH BUFFERS</span>
                </button>
              </div>
            </>
          )}

          {tab === 'swarm' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">LOCAL PEER</div>
                  <div className="text-sm font-bold text-[#38BDF8] mt-0.5">{swarm.localPeerId}</div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">SWARM STATUS</div>
                  <div className="text-sm font-bold text-[#22FF7A] mt-0.5 uppercase">{swarm.status}</div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">SYNCED DELTAS</div>
                  <div className="text-sm font-bold text-[#D8FBE4] mt-0.5">
                    {swarm.packetsSent} ↑ / {swarm.packetsReceived} ↓
                  </div>
                </div>
                <div className="border border-[#123721] bg-[#040B06] p-3">
                  <div className="text-[10px] text-[#6FA883]">DUPES DROPPED</div>
                  <div className="text-sm font-bold text-[#F59E0B] mt-0.5">{swarm.duplicatesDropped}</div>
                </div>
              </div>

              <div className="border border-[#123721] bg-[#040B06] p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#6FA883] mb-1">MODE</label>
                    <select
                      value={swarm.mode}
                      onChange={(e) => onSetSwarmMode(e.target.value as SwarmMode, roomDraft, wsDraft)}
                      className="w-full bg-[#06120A] border border-[#164429] px-2.5 py-2 text-xs text-[#D8FBE4] focus:outline-none"
                    >
                      <option value="standalone">Standalone (Local Only)</option>
                      <option value="lan_ws">LAN / Cloud WebSocket</option>
                      <option value="p2p_webrtc">Direct P2P / Broadcast</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6FA883] mb-1">SWARM ROOM ID</label>
                    <input
                      type="text"
                      value={roomDraft}
                      onChange={(e) => setRoomDraft(e.target.value)}
                      className="w-full bg-[#06120A] border border-[#164429] px-2.5 py-2 text-xs text-[#D8FBE4] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6FA883] mb-1">WS RELAY URL (OPTIONAL)</label>
                    <input
                      type="text"
                      value={wsDraft}
                      onChange={(e) => setWsDraft(e.target.value)}
                      placeholder="wss://host/ws/swarm"
                      className="w-full bg-[#06120A] border border-[#164429] px-2.5 py-2 text-xs text-[#D8FBE4] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="border-t border-[#10301D] pt-2.5 flex flex-wrap justify-between gap-2 text-[11px] text-[#87BA98]">
                  <span>
                    RAM Shard: <strong className="text-[#22FF7A]">{swarm.allocation.localPct}% Local ({swarm.allocation.localRamMb} MB)</strong> /{' '}
                    <strong className="text-[#38BDF8]">{swarm.allocation.peerPct}% Peer ({swarm.allocation.peerRamMb} MB)</strong>
                  </span>
                  <span>
                    Peer: <strong className="text-[#D8FBE4]">{swarm.peer ? `${swarm.peer.peerId} (${swarm.peer.deviceClass})` : 'None connected'}</strong>
                  </span>
                </div>

                {swarm.lastError && (
                  <div className="text-[11px] text-[#F59E0B]">{swarm.lastError}</div>
                )}
              </div>

              {swarm.mode === 'p2p_webrtc' && (
                <div className="border border-[#164429] bg-[#040B06] p-3.5 space-y-2.5">
                  <div className="text-[10.5px] font-semibold text-[#38BDF8]">
                    DIRECT WEBRTC DATA-CHANNEL HANDSHAKE (SERVER-FREE)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="block text-[10px] text-[#6FA883]">LOCAL OFFER / ANSWER TOKEN</label>
                      <textarea
                        rows={3}
                        readOnly
                        value={localRtcToken}
                        placeholder="Generate an Offer or accept a remote Offer to produce your token..."
                        className="w-full bg-[#06120A] border border-[#164429] p-2 text-[10px] text-[#22FF7A] focus:outline-none break-all"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] text-[#6FA883]">PASTE REMOTE TOKEN</label>
                      <textarea
                        rows={3}
                        value={remoteRtcToken}
                        onChange={(e) => setRemoteRtcToken(e.target.value)}
                        placeholder="Paste peer Offer or Answer base64url token here..."
                        className="w-full bg-[#06120A] border border-[#164429] p-2 text-[10px] text-[#D8FBE4] focus:outline-none break-all"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const token = await onCreateRtcOffer();
                          setLocalRtcToken(token);
                          setStatusMsg('Generated WebRTC Offer token. Paste it on the second device.');
                        } catch (err) {
                          setStatusMsg(err instanceof Error ? err.message : 'Failed to create Offer.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-2.5 py-1.5 border border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A] hover:bg-[#22FF7A]/22 text-[10.5px] cursor-pointer disabled:opacity-50"
                    >
                      1. CREATE OFFER
                    </button>
                    <button
                      type="button"
                      disabled={busy || !remoteRtcToken.trim()}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const answer = await onAcceptRtcOffer(remoteRtcToken);
                          setLocalRtcToken(answer);
                          setStatusMsg('Accepted Offer and generated Answer token. Send it back to Peer 1.');
                        } catch (err) {
                          setStatusMsg(err instanceof Error ? err.message : 'Failed to accept Offer.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-2.5 py-1.5 border border-[#38BDF8] bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/22 text-[10.5px] cursor-pointer disabled:opacity-50"
                    >
                      2. ACCEPT OFFER → ANSWER
                    </button>
                    <button
                      type="button"
                      disabled={busy || !remoteRtcToken.trim()}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onAcceptRtcAnswer(remoteRtcToken);
                          setStatusMsg('WebRTC Answer applied — waiting for DataChannel open.');
                        } catch (err) {
                          setStatusMsg(err instanceof Error ? err.message : 'Failed to accept Answer.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-2.5 py-1.5 border border-[#E879F9] bg-[#E879F9]/12 text-[#E879F9] hover:bg-[#E879F9]/22 text-[10.5px] cursor-pointer disabled:opacity-50"
                    >
                      3. ACCEPT ANSWER
                    </button>
                    {localRtcToken && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(localRtcToken).catch(() => {});
                          setStatusMsg('Local SDP token copied to clipboard.');
                        }}
                        className="px-2.5 py-1.5 border border-[#164429] text-[#87BA98] hover:text-[#22FF7A] text-[10.5px] cursor-pointer ml-auto"
                      >
                        COPY TOKEN
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetSwarmMode(swarm.mode === 'standalone' ? 'p2p_webrtc' : swarm.mode, roomDraft, wsDraft);
                    setStatusMsg('Swarm room settings applied and local peer announced.');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#22FF7A] bg-[#22FF7A]/12 text-[#22FF7A] hover:bg-[#22FF7A]/22 cursor-pointer"
                >
                  <Network className="w-3.5 h-3.5" />
                  <span>ANNOUNCE / CONNECT</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSyncNeuralDelta();
                    setStatusMsg('Broadcast quantized Int8 neural weight delta across swarm bus.');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[#38BDF8] bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/22 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>SYNC NEURAL DELTA</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
