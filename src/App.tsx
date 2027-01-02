import React, { useEffect, useRef, useState } from 'react';
import { INITIAL_OS_STATE } from './data/initialState';
import {
  Agent,
  BrainConfig,
  ChatMessage,
  DesignCard,
  DirectoryAccessMode,
  InfoPacket,
  LibraryItem,
  LogEntry,
  OSState,
  ResearchFile,
  RoomId,
  TaskStatus,
  VocabularyTerm,
  WorkerAccessKey,
} from './types/os';
import {
  analyzeCompetitorCopy,
  detectGameConcept,
  generateAudioLoop,
  generateSfxWav,
  generateSpriteSheet,
  generateThumbnailPng,
  generateVibeGameHtml,
} from './utils/generators';
import {
  ACCESS_GRANT_META,
  buildDirectoryManifest,
  createWorkerPacket,
  inferRequiredAccessForPacket,
  mountLocalWorkspaceDirectory,
  parsePacketCommand,
  resolveChannelForMode,
  saveVocabularyToOfflineDir,
  verifyPacketWithOnlineBrain,
  writeArtifactToMountedFolder,
  writeManifestToMountedFolder,
} from './utils/directoryBus';
import {
  getNavigatorConnection,
  readDeviceNetworkSnapshot,
  runUltronInternetLookup,
} from './utils/deviceNetwork';
import { callExternalAiChat } from './utils/externalAi';
import { detectMemoryBudget, flushTrackedBuffers, MemoryBudget } from './utils/memoryBudget';
import {
  inferIntentByHeuristic,
  IntentPrediction,
  NeuralTelemetrySnapshot,
  normalizeSpeechTranscript,
  UltronIntentId,
  UltronIntentNeuralEngine,
} from './utils/intentNeuralEngine';
import { UltronWorkerPool, WorkerPoolTelemetry } from './utils/ultronWorkerPool';
import { SwarmMode, SwarmSnapshot, UltronSwarmCoordinator } from './utils/swarmCoordinator';
import { downloadUltronNeuralBundle, importUltronNeuralBundle } from './utils/portableBundle';
import { TopBar } from './components/TopBar';
import { AgentSidebar } from './components/AgentSidebar';
import { BottomDock } from './components/BottomDock';
import { AgentInspectorView } from './components/AgentInspectorView';
import { FacilityMapView } from './components/FacilityMapView';
import { FactoryTerminalView, GeneratorKind } from './components/FactoryTerminalView';
import { ResearchLabView } from './components/ResearchLabView';
import { LibraryView } from './components/LibraryView';
import { BrainModal } from './components/BrainModal';
import { TasksView } from './components/TasksView';
import { LogsView } from './components/LogsView';
import { UltronChatBox } from './components/UltronChatBox';
import { ColdWalletModal } from './components/ColdWalletModal';
import { WorkerSkillTreeModal } from './components/WorkerSkillTreeModal';
import { NeuralSwarmModal } from './components/NeuralSwarmModal';
import { DepartmentSwitcherModal } from './components/DepartmentSwitcherModal';
import {
  ColdWalletState,
  ColdWalletTransaction,
  DepartmentProfileId,
  DepartmentSlotId,
  InternalEngineId,
  MechanicSpec,
  SourceLicenseTag,
  VibePacketTemplateKind,
} from './types/os';
import {
  applySingleBayShift,
  createDefaultDepartmentSlots,
  DEPARTMENT_PROFILES,
  DEPARTMENT_SLOT_META,
  DEPARTMENT_SLOT_ORDER,
  saveDepartmentShiftHistory,
  saveDepartmentSlots,
} from './utils/departmentProfiles';
import {
  distillMechanicFromResearchFile,
  distillMechanicFromSource,
  INTERNAL_ENGINES,
  saveMechanicSpecs,
  synthesizeCleanRoomPacket,
} from './utils/mechanicHarvester';
import {
  generateVibeBotPacket,
  screenVibePacketInHouse,
  VIBE_TEMPLATE_META,
} from './utils/vibePacketBots';

function nowStamp(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function calcLevel(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 20)) + 1;
}

const HIRE_CALLSIGNS = [
  'SHERLOCK',
  'NEO',
  'TRINITY',
  'MOZART',
  'PICASSO',
  'TESLA',
  'ADA',
  'TURING',
  'ORION',
  'LYRA',
  'KESTREL',
  'VALKYRIE',
];

export default function App() {
  const [state, setState] = useState<OSState>(() => ({
    ...INITIAL_OS_STATE,
    rooms: INITIAL_OS_STATE.rooms.map((room) => {
      if (room.id === 'factory1' || room.id === 'factory2' || room.id === 'media') {
        const slot = INITIAL_OS_STATE.departmentSlots[room.id];
        if (slot) {
          const meta = DEPARTMENT_PROFILES[slot.profileId];
          return { ...room, subtitle: meta.roomSubtitle, description: meta.description };
        }
      }
      return room;
    }),
  }));
  const [brainModalOpen, setBrainModalOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'server' | 'directory' | 'ui'>('server');
  const [latestBuiltItem, setLatestBuiltItem] = useState<LibraryItem | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [coldWalletModalOpen, setColdWalletModalOpen] = useState(false);
  const [skillTreeModalOpen, setSkillTreeModalOpen] = useState(false);
  const [neuralModalOpen, setNeuralModalOpen] = useState(false);
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [deptModalBayId, setDeptModalBayId] = useState<DepartmentSlotId>('factory1');

  // Standalone Neural Intent Engine, Worker Pool, RAM Guard & Swarm Coordinator
  const neuralRef = useRef<UltronIntentNeuralEngine | null>(null);
  if (!neuralRef.current) {
    neuralRef.current = UltronIntentNeuralEngine.loadOrBootstrap();
  }
  const workerPoolRef = useRef<UltronWorkerPool | null>(null);
  const swarmRef = useRef<UltronSwarmCoordinator | null>(null);

  const [neuralTelemetry, setNeuralTelemetry] = useState<NeuralTelemetrySnapshot>(() =>
    neuralRef.current!.getTelemetry()
  );
  const [memoryBudget, setMemoryBudget] = useState<MemoryBudget>(() => detectMemoryBudget());
  const [workerTelemetry, setWorkerTelemetry] = useState<WorkerPoolTelemetry>({
    activeWorkers: 0,
    jobsCompleted: 0,
    lastJobMs: 0,
    opsPerSec: 0,
    watermarkState: 'nominal',
    throttled: false,
    usingWorkers: false,
  });
  const [swarmSnapshot, setSwarmSnapshot] = useState<SwarmSnapshot>({
    mode: 'standalone',
    status: 'offline',
    roomId: 'ultron-main',
    wsUrl: '',
    localPeerId: 'ULN-LOCAL',
    peer: null,
    allocation: {
      localRamMb: detectMemoryBudget().ramCeilingMb,
      peerRamMb: 0,
      localPct: 100,
      peerPct: 0,
      localTaskShare: 100,
      peerTaskShare: 0,
    },
    packetsSent: 0,
    packetsReceived: 0,
    duplicatesDropped: 0,
    lastError: null,
  });
  const [predictedNext, setPredictedNext] = useState<string[]>(() =>
    neuralRef.current!.getPredictedNextCommands()
  );

  const packetSeqRef = useRef(404);
  const vibePacketSeqRef = useRef(102);
  const mechanicSeqRef = useRef(
    INITIAL_OS_STATE.mechanicSpecs.reduce((max, s) => {
      const m = /MEC-(\d+)/.exec(s.code);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 3)
  );
  const verifyingPacketIdsRef = useRef<Set<string>>(new Set());
  const lastAiVerifyAtRef = useRef(0);

  // Lifecycle for background Web Worker pool & Swarm Coordinator
  useEffect(() => {
    const budget = detectMemoryBudget();
    setMemoryBudget(budget);
    const pool = new UltronWorkerPool(budget);
    workerPoolRef.current = pool;
    setWorkerTelemetry(pool.getTelemetry());

    const swarm = new UltronSwarmCoordinator(
      (pkt) => {
        const eng = neuralRef.current;
        if (!eng) return;
        const merged = eng.mergeDeltaWeights(pkt.deltaValues, pkt.scale, pkt.weightFormat, 0.25);
        if (merged) {
          eng.saveToStorage();
          setNeuralTelemetry(eng.getTelemetry());
          setState((prev) => ({
            ...prev,
            logs: appendLog(
              prev,
              'Swarm Bus',
              pkt.fromPeerId,
              `Merged quantized (${pkt.weightFormat.toUpperCase()}) neural delta ${pkt.lineageHash}.`,
              'command'
            ),
          }));
        }
      },
      (snap) => setSwarmSnapshot(snap)
    );
    swarmRef.current = swarm;
    setSwarmSnapshot(swarm.getSnapshot());

    const memTimer = window.setInterval(() => {
      setMemoryBudget(detectMemoryBudget());
      if (workerPoolRef.current) {
        setWorkerTelemetry(workerPoolRef.current.getTelemetry());
      }
    }, 8000);

    return () => {
      window.clearInterval(memTimer);
      pool.dispose();
      swarm.dispose();
    };
  }, []);

  // Auto-build cycle for local Vibe Coding packet-programmer bots (locked to factory2)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setState((prev) => {
        const f2 = prev.rooms.find((r) => r.id === 'factory2');
        if (prev.halted || f2?.paused) return prev;
        if (prev.vibePackets.length >= 12) return prev;
        const activeBots = prev.vibeBots.filter((b) => b.autoMode && b.status !== 'paused');
        if (activeBots.length === 0) return prev;
        const chosen = activeBots[Math.floor(Date.now() / 12000) % activeBots.length];
        vibePacketSeqRef.current += 1;
        const pkt = generateVibeBotPacket({
          bot: chosen,
          seq: vibePacketSeqRef.current,
        });
        return {
          ...prev,
          vibeBots: prev.vibeBots.map((b) =>
            b.id === chosen.id
              ? { ...b, packetsBuilt: b.packetsBuilt + 1, lastBuiltAt: Date.now() }
              : b
          ),
          vibePackets: [pkt, ...prev.vibePackets].slice(0, 16),
          logs: appendLog(
            prev,
            'Vibe Coding (Factory 2)',
            chosen.name,
            `Auto-programmed offline packet ${pkt.code} [${pkt.title}] for in-house review.`,
            'info'
          ),
        };
      });
    }, 12000);
    return () => window.clearInterval(timer);
  }, []);
  const serverAiCooldownUntilRef = useRef(0);

  // Probe Server AI availability on startup so Ultron's Online Brain auto-links when ready
  useEffect(() => {
    let cancelled = false;
    fetch('/api/ultron/status')
      .then((res) => res.json())
      .then((data: { serverAiAvailable?: boolean; model?: string }) => {
        if (cancelled) return;
        setState((prev) => {
          const activeModel = data.model ?? 'gemini-helium';
          if (data.serverAiAvailable && prev.brain.provider === 'server-ai') {
            return {
              ...prev,
              brain: {
                ...prev.brain,
                linkMode: 'server-ai',
                model: activeModel,
                connected: true,
                serverAiAvailable: true,
                statusText: `SERVER AI LIVE · ${activeModel}`,
              },
            };
          }
          return {
            ...prev,
            brain: {
              ...prev.brain,
              serverAiAvailable: Boolean(data.serverAiAvailable),
              linkMode: prev.brain.connected ? prev.brain.linkMode : 'offline',
              statusText: data.serverAiAvailable
                ? `Server AI ready (${activeModel})`
                : 'Offline local QA & engines active (Open Settings for Server/OSS AI)',
            },
          };
        });
      })
      .catch(() => {
        // Offline local fallback remains active
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Track real-time browser device internet capabilities (online/offline, 4g/wifi, downlink, rtt)
  useEffect(() => {
    const syncNetwork = () => {
      setState((prev) => ({
        ...prev,
        deviceNet: readDeviceNetworkSnapshot(
          prev.deviceNet.internetAccessEnabled,
          prev.deviceNet.lastWebQuery,
          prev.deviceNet.lastWebSources
        ),
      }));
    };

    syncNetwork();
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);
    const conn = getNavigatorConnection();
    conn?.addEventListener?.('change', syncNetwork);

    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
      conn?.removeEventListener?.('change', syncNetwork);
    };
  }, []);

  // Constant Update Link (SSE): keeps Ultron synchronized & autonomously balances cross-dept workers when set independent
  useEffect(() => {
    if (!state.brain.constantSync) return;
    const es = new EventSource('/api/ultron/stream');

    const handlePulse = (evt: MessageEvent) => {
      try {
        const data = JSON.parse(evt.data) as {
          seq?: number;
          serverAiAvailable?: boolean;
          model?: string;
        };
        setState((prev) => {
          const nextPulse = data.seq ?? prev.brain.pulseCount + 1;
          let nextAgents = prev.agents;
          let nextPackets = prev.packets;
          let nextLogs = prev.logs;

          // When Ultron is in independent control mode and active, periodically rebalance cross-dept compute
          if (
            !prev.halted &&
            prev.brain.autonomyControl === 'ultron-independent' &&
            nextPulse % 4 === 0 &&
            prev.packets.length < 4
          ) {
            const cipher = prev.agents.find((a) => a.id === 'cipher');
            const pixel = prev.agents.find((a) => a.id === 'pixel');
            const targetHelper = nextPulse % 8 === 0 ? cipher : pixel;
            if (targetHelper) {
              const isCipher = targetHelper.id === 'cipher';
              const grant: WorkerAccessKey = isCipher ? 'youtube_thumbnails' : 'etsy_orders';
              const targetRoom: RoomId = isCipher ? 'factory2' : 'factory1';
              const targetReceiver =
                prev.agents.find((a) => a.roomId === targetRoom && a.id !== targetHelper.id) ??
                prev.agents[0];
              packetSeqRef.current += 1;
              const pkt = createWorkerPacket({
                seq: packetSeqRef.current,
                fromAgent: targetHelper,
                toAgent: targetReceiver,
                packetType: 'ORDER_PACKET',
                verb: isCipher ? 'ASSIST_YT_THUMB' : 'FULFILL_ETSY_ORDER',
                summary: isCipher
                  ? 'Independent shift: Coder lending compute to YouTube Thumbnails'
                  : 'Independent shift: Asset creator assisting Etsy Order batch',
                directoryChannel: resolveChannelForMode(
                  prev.directory.accessMode,
                  prev.brain.connected
                ),
                orderStage: 'to_be_fulfilled',
                requiredAccess: grant,
                assistFromRoomId: targetHelper.homeRoomId,
              });
              nextPackets = [pkt, ...prev.packets].slice(0, 10);
              nextAgents = prev.agents.map((a) =>
                a.id === targetHelper.id
                  ? {
                      ...a,
                      assistingRoomId: targetRoom,
                      thought: `Auto-assisting ${ACCESS_GRANT_META[grant].short}`,
                    }
                  : a
              );
              nextLogs = [
                {
                  id: `log-auto-${Date.now()}`,
                  timestamp: nowStamp(),
                  sector: 'ULTRON HUB',
                  agent: 'ULTRON',
                  message: `Constant Link #${nextPulse}: Independently dispatched ${targetHelper.name} (${ACCESS_GRANT_META[grant].short} access) for Server QA.`,
                  kind: 'command' as const,
                },
                ...prev.logs,
              ].slice(0, 80);
            }
          }

          return {
            ...prev,
            agents: nextAgents,
            packets: nextPackets,
            logs: nextLogs,
            brain: {
              ...prev.brain,
              serverAiAvailable: data.serverAiAvailable ?? prev.brain.serverAiAvailable,
              lastPulseAt: nowStamp(),
              pulseCount: nextPulse,
            },
          };
        });
      } catch {
        // Ignore malformed SSE pulse
      }
    };

    es.addEventListener('ultron_pulse', handlePulse);
    return () => {
      es.removeEventListener('ultron_pulse', handlePulse);
      es.close();
    };
  }, [state.brain.constantSync]);

  // Trigger real Server AI / External AI verification when an order packet enters 'server_qa' (throttled to preserve quota)
  useEffect(() => {
    const pendingVerify = state.packets.filter(
      (p) =>
        p.stage === 'server_qa' &&
        p.serverVerification?.status !== 'verifying' &&
        !verifyingPacketIdsRef.current.has(p.id)
    );
    if (pendingVerify.length === 0) return;

    for (const pkt of pendingVerify) {
      const now = Date.now();
      const isOrderPacket = pkt.packetType === 'ORDER_PACKET';
      const serverInCooldown =
        state.brain.linkMode === 'server-ai' && now < serverAiCooldownUntilRef.current;
      const shouldThrottle =
        !isOrderPacket && now - lastAiVerifyAtRef.current < 18000;

      if (serverInCooldown || shouldThrottle) {
        setState((prev) => ({
          ...prev,
          packets: prev.packets.map((p) =>
            p.id === pkt.id
              ? {
                  ...p,
                  stage: 'to_target' as const,
                  qaVerdict: 'approved' as const,
                  progress: 0.06,
                  serverVerification: {
                    status: 'verified' as const,
                    verifier: serverInCooldown ? 'ULTRON LOCAL QA (QUOTA SAVER)' : 'ULTRON LOCAL QA',
                    confidence: 93,
                    notes: 'Verified locally so AI bandwidth stays free for operator chat.',
                    checkedAt: nowStamp(),
                  },
                }
              : p
          ),
        }));
        continue;
      }

      lastAiVerifyAtRef.current = now;
      verifyingPacketIdsRef.current.add(pkt.id);
      const sender = state.agents.find((a) => a.id === pkt.fromAgentId);

      setState((prev) => ({
        ...prev,
        packets: prev.packets.map((p) =>
          p.id === pkt.id
            ? {
                ...p,
                serverVerification: {
                  status: 'verifying',
                  verifier:
                    prev.brain.linkMode === 'server-ai'
                      ? `SERVER AI (${prev.brain.model})`
                      : `EXTERNAL AI (${prev.brain.model})`,
                  notes: 'Handed off by Ultron for verification...',
                },
              }
            : p
        ),
      }));

      void verifyPacketWithOnlineBrain({
        packet: pkt,
        brain: state.brain,
        workerAccess: sender?.accessGrants ?? ['qa_verify'],
      }).then((result) => {
        if (!result.ok && /429|rate limit|quota/i.test(result.error ?? '')) {
          serverAiCooldownUntilRef.current = Date.now() + 5 * 60 * 1000;
        }
        verifyingPacketIdsRef.current.delete(pkt.id);
        setState((prev) => {
          const exists = prev.packets.some((p) => p.id === pkt.id);
          if (!exists) return prev;
          const approved = !result.ok || result.verdict === 'approved';
          const updatedPackets = prev.packets.map((p) => {
            if (p.id !== pkt.id) return p;
            if (approved) {
              return {
                ...p,
                stage: 'to_target' as const,
                qaVerdict: 'approved' as const,
                progress: 0.06,
                serverVerification: {
                  status: result.ok ? ('verified' as const) : ('error' as const),
                  verifier: result.verifier,
                  confidence: result.confidence || undefined,
                  notes: result.notes,
                  checkedAt: nowStamp(),
                },
              };
            }
            return {
              ...p,
              fromAgentId: 'ultron',
              fromAgentName: 'ULTRON',
              fromRoomId: 'bridge' as const,
              toAgentId: p.fromAgentId,
              toAgentName: p.fromAgentName,
              toRoomId: p.fromRoomId,
              viaUltron: false,
              stage: 'to_target' as const,
              qaVerdict: 'revision' as const,
              progress: 0.06,
              serverVerification: {
                status: 'verified' as const,
                verifier: result.verifier,
                confidence: result.confidence,
                notes: result.notes,
                checkedAt: nowStamp(),
              },
            };
          });

          return {
            ...prev,
            packets: updatedPackets,
            qaStats: {
              ...prev.qaStats,
              approved: prev.qaStats.approved + (approved ? 1 : 0),
              revised: prev.qaStats.revised + (approved ? 0 : 1),
            },
            logs: [
              {
                id: `log-verify-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                timestamp: nowStamp(),
                sector: 'ULTRON QA',
                agent: result.verifier,
                message: result.ok
                  ? `${pkt.code} verified (${result.verdict.toUpperCase()} · ${result.confidence}%): ${result.notes}`
                  : `${pkt.code} verification fallback (${result.error}): released locally.`,
                kind: result.ok
                  ? approved
                    ? ('command' as const)
                    : ('warning' as const)
                  : ('warning' as const),
              },
              ...prev.logs,
            ].slice(0, 80),
          };
        });
      });
    }
  }, [state.packets, state.brain, state.agents]);

  // Live autopilot simulation: agents shift inside rooms scaled by room power & UI cadence; respects First-Law halt
  useEffect(() => {
    if (state.mode !== 'autopilot' || state.halted || state.uiSettings.animationLevel === 'reduced')
      return;

    const timer = window.setInterval(() => {
      setState((prev) => {
        if (prev.halted) return prev;
        const roomMap = new Map(prev.rooms.map((r) => [r.id, r]));

        const nextAgents = prev.agents.map((a) => {
          const rm = roomMap.get(a.roomId);
          if (a.status === 'holding' || rm?.paused) return a;
          const power = (rm?.power ?? 1) * (a.computePower ?? 1);
          const dx = (Math.random() - 0.5) * 8 * Math.min(1.6, power);
          const dy = (Math.random() - 0.5) * 8 * Math.min(1.6, power);
          const nextX = Math.max(16, Math.min(84, a.x + dx));
          const nextY = Math.max(22, Math.min(82, a.y + dy));
          const stepInc = Math.max(1, Math.round(power));
          const nextProg = a.progress >= 99 ? 42 : Math.min(100, a.progress + stepInc);
          return {
            ...a,
            x: Number(nextX.toFixed(1)),
            y: Number(nextY.toFixed(1)),
            progress: nextProg,
          };
        });

        // Emit periodic warehouse-to-warehouse order/assist packet through centered Ultron QA if queue < 3
        let nextPackets = prev.packets;
        if (prev.packets.length < 3 && prev.vocabulary.length > 0) {
          const term = prev.vocabulary[Math.floor(Math.random() * prev.vocabulary.length)];
          const fromAgent =
            nextAgents.find((a) => a.roomId === term.sourceRoom && a.status !== 'holding') ??
            nextAgents.find((a) => a.id !== 'ultron');
          const toAgent =
            nextAgents.find((a) => a.roomId === term.targetRoom && a.id !== fromAgent?.id) ??
            nextAgents.find((a) => a.id === 'ultron');
          if (fromAgent && toAgent && !roomMap.get(fromAgent.roomId)?.paused) {
            packetSeqRef.current += 1;
            const ch = resolveChannelForMode(
              prev.directory.accessMode,
              prev.brain.connected,
              term.directoryScope === 'online' ? 'online' : 'offline'
            );
            const newPkt = createWorkerPacket({
              seq: packetSeqRef.current,
              fromAgent,
              toAgent,
              packetType: term.packetType,
              verb: term.verb,
              summary: term.meaning.slice(0, 44),
              directoryChannel: ch,
              orderStage:
                term.packetType === 'ORDER_PACKET' || term.packetType === 'SKU_BATCH'
                  ? 'to_be_fulfilled'
                  : undefined,
              requiredAccess: inferRequiredAccessForPacket(
                term.packetType,
                toAgent.roomId,
                term.meaning
              ),
            });
            nextPackets = [...prev.packets, newPkt];
          }
        }

        return {
          ...prev,
          agents: nextAgents,
          packets: nextPackets,
        };
      });
    }, state.uiSettings.tickMs);

    return () => window.clearInterval(timer);
  }, [state.mode, state.halted, state.uiSettings.tickMs, state.uiSettings.animationLevel]);

  // Smooth packet transport loop: Worker -> ULTRON (qa_review) -> Server AI (server_qa) -> Target Worker
  useEffect(() => {
    if (state.halted || state.uiSettings.animationLevel === 'reduced') return;

    const pktTimer = window.setInterval(() => {
      setState((prev) => {
        if (prev.halted || prev.packets.length === 0) return prev;
        let approvedDelta = 0;
        let relayedDelta = 0;
        const deliveredThoughts = new Map<string, string>();
        const completedMessages: { agent: string; sector: string; msg: string }[] = [];

        const updatedPackets = prev.packets
          .map((pkt) => {
            if (pkt.stage === 'to_ultron') {
              const nextP = pkt.progress + 0.045;
              if (nextP >= 1) {
                return { ...pkt, stage: 'qa_review' as const, progress: 0.05 };
              }
              return { ...pkt, progress: nextP };
            }

            if (pkt.stage === 'qa_review') {
              const nextP = pkt.progress + 0.16;
              if (nextP >= 1) {
                // If Server AI or Open-Source Online Brain is linked, hand off to Server AI to verify!
                if (prev.brain.connected && prev.brain.linkMode !== 'offline') {
                  return {
                    ...pkt,
                    stage: 'server_qa' as const,
                    progress: 0.1,
                  };
                }
                if (prev.mode === 'autopilot' || prev.brain.autonomyControl === 'ultron-independent') {
                  approvedDelta += 1;
                  return {
                    ...pkt,
                    stage: 'to_target' as const,
                    qaVerdict: 'approved' as const,
                    progress: 0.04,
                    serverVerification: {
                      status: 'verified' as const,
                      verifier: 'ULTRON LOCAL QA',
                      confidence: 92,
                      notes: 'Passed offline QA schema.',
                      checkedAt: nowStamp(),
                    },
                  };
                }
              }
              return { ...pkt, progress: Math.min(0.95, nextP) };
            }

            if (pkt.stage === 'server_qa') {
              // Async Server AI verification effect handles transitioning out of server_qa
              return { ...pkt, progress: Math.min(0.95, pkt.progress + 0.04) };
            }

            // stage === 'to_target'
            const nextP = pkt.progress + 0.048;
            if (nextP >= 1) {
              relayedDelta += 1;
              deliveredThoughts.set(pkt.toAgentId, `Rx ${pkt.code}: ${pkt.verb}`);
              completedMessages.push({
                agent: pkt.toAgentName,
                sector: pkt.toRoomId.toUpperCase(),
                msg: `${pkt.code} (${pkt.verb}) delivered via ULTRON + ${pkt.serverVerification?.verifier ?? 'QA'}.`,
              });
              return null;
            }
            return { ...pkt, progress: nextP };
          })
          .filter((p): p is NonNullable<typeof p> => p !== null);

        let nextLogs = prev.logs;
        if (completedMessages.length > 0) {
          const added: LogEntry[] = completedMessages.map((c, idx) => ({
            id: `log-pkt-${Date.now()}-${idx}`,
            timestamp: nowStamp(),
            sector: c.sector,
            agent: c.agent,
            message: c.msg,
            kind: 'info',
          }));
          nextLogs = [...added, ...prev.logs].slice(0, 80);
        }

        return {
          ...prev,
          packets: updatedPackets,
          qaStats: {
            approved: prev.qaStats.approved + approvedDelta,
            revised: prev.qaStats.revised,
            relayed: prev.qaStats.relayed + relayedDelta,
          },
          agents:
            deliveredThoughts.size > 0
              ? prev.agents.map((a) =>
                  deliveredThoughts.has(a.id)
                    ? { ...a, thought: deliveredThoughts.get(a.id)! }
                    : a
                )
              : prev.agents,
          logs: nextLogs,
        };
      });
    }, 80);

    return () => window.clearInterval(pktTimer);
  }, [state.halted, state.uiSettings.animationLevel]);

  const appendLog = (
    prev: OSState,
    sector: string,
    agent: string,
    message: string,
    kind: LogEntry['kind'] = 'info'
  ): LogEntry[] => {
    const entry: LogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowStamp(),
      sector,
      agent,
      message,
      kind,
    };
    return [entry, ...prev.logs].slice(0, 80);
  };

  const handleToggleMode = () => {
    setState((prev) => {
      const nextMode = prev.mode === 'autopilot' ? 'manual' : 'autopilot';
      return {
        ...prev,
        mode: nextMode,
        logs: appendLog(
          prev,
          'Bridge Deck',
          'ULTRON',
          `Switched command mode to ${nextMode.toUpperCase()}.`,
          'command'
        ),
      };
    });
  };

  const handleToggleHalt = () => {
    setState((prev) => {
      const nextHalted = !prev.halted;
      return {
        ...prev,
        halted: nextHalted,
        logs: appendLog(
          prev,
          'Bridge Deck',
          'ULTRON',
          nextHalted
            ? 'FIRST LAW HALT ENGAGED: All autonomous pipelines & couriers stopped immediately.'
            : 'RESUMED: All cleared bays and couriers restored to active duty.',
          nextHalted ? 'warning' : 'command'
        ),
      };
    });
  };

  const handleUpdateBrain = (nextBrain: BrainConfig) => {
    setState((prev) => ({
      ...prev,
      brain: nextBrain,
      logs: appendLog(prev, 'ULTRON HUB', 'ULTRON', `Brain link: ${nextBrain.statusText}`, 'command'),
    }));
  };

  const handleToggleInternetAccess = () => {
    setState((prev) => {
      const nextEnabled = !prev.deviceNet.internetAccessEnabled;
      return {
        ...prev,
        deviceNet: {
          ...prev.deviceNet,
          internetAccessEnabled: nextEnabled,
        },
        logs: appendLog(
          prev,
          'ULTRON HUB',
          'ULTRON',
          nextEnabled
            ? `Device Internet Access ENABLED (${prev.deviceNet.effectiveType}${
                prev.deviceNet.downlinkMbps !== null ? ` · ${prev.deviceNet.downlinkMbps} Mbps` : ''
              }).`
            : 'Device Internet Access LOCKED by operator.',
          nextEnabled ? 'command' : 'warning'
        ),
      };
    });
  };

  const handleUltronWebLookup = async (queryOrUrl: string) => {
    const clean = queryOrUrl.trim();
    const res = await runUltronInternetLookup({
      queryOrUrl: clean,
      deviceNet: state.deviceNet,
    });

    setState((prev) => {
      const nova = prev.agents.find((a) => a.id === 'nova') ?? prev.agents[0];
      const ultron = prev.agents.find((a) => a.id === 'ultron') ?? prev.agents[0];
      let nextPackets = prev.packets;

      if (res.ok) {
        packetSeqRef.current += 1;
        const pkt = createWorkerPacket({
          seq: packetSeqRef.current,
          fromAgent: ultron,
          toAgent: nova,
          packetType: 'INTEL_BRIEF',
          verb: 'REPLICATE_SIGNAL',
          summary: `WEB [${res.via}]: ${clean.slice(0, 32)}`,
          directoryChannel: 'online',
          requiredAccess: 'research_intel',
        });
        nextPackets = [pkt, ...prev.packets].slice(0, 10);
      }

      const sourceNote =
        res.sources.length > 0
          ? ` (${res.sources.slice(0, 2).map((s) => s.title || s.url).join(' · ')})`
          : '';

      return {
        ...prev,
        packets: nextPackets,
        deviceNet: {
          ...prev.deviceNet,
          lastWebQuery: clean,
          lastWebSources: res.sources.length > 0 ? res.sources : prev.deviceNet.lastWebSources,
        },
        logs: appendLog(
          prev,
          'ULTRON WEB',
          'ULTRON',
          res.ok
            ? `Web [${res.via}] "${clean}": ${res.summary.slice(0, 180)}${sourceNote}`
            : `Web lookup blocked/failed for "${clean}": ${res.summary}`,
          res.ok ? 'command' : 'warning'
        ),
      };
    });

    return res;
  };

  const handlePredictInput = (text: string): IntentPrediction | null => {
    if (!neuralRef.current || text.trim().length < 2) return null;
    return neuralRef.current.predict(text);
  };

  const handleDispatchPacket = (params: {
    fromAgentId: string;
    toAgentId: string;
    verb: string;
    channel: 'offline' | 'online';
    summary?: string;
    orderStage?: InfoPacket['orderStage'];
    requiredAccess?: WorkerAccessKey;
  }) => {
    setState((prev) => {
      const fromAgent = prev.agents.find((a) => a.id === params.fromAgentId) ?? prev.agents[0];
      const toAgent = prev.agents.find((a) => a.id === params.toAgentId) ?? prev.agents[0];
      const vocab = prev.vocabulary.find((v) => v.verb === params.verb);
      const packetType = vocab?.packetType ?? 'ORDER_PACKET';
      const summary = params.summary || vocab?.meaning || `${fromAgent.name} -> ${toAgent.name}`;
      const requiredAccess =
        params.requiredAccess ?? inferRequiredAccessForPacket(packetType, toAgent.roomId, summary);

      packetSeqRef.current += 1;
      const ch = resolveChannelForMode(prev.directory.accessMode, prev.brain.connected, params.channel);
      const pkt = createWorkerPacket({
        seq: packetSeqRef.current,
        fromAgent,
        toAgent,
        packetType,
        verb: params.verb,
        summary,
        directoryChannel: ch,
        orderStage: params.orderStage ?? 'to_be_fulfilled',
        requiredAccess,
      });

      // Automatically grant required operational access (e.g. Etsy access) to the completing worker if needed
      const nextAgents =
        fromAgent.id !== 'ultron' && !fromAgent.accessGrants.includes(requiredAccess)
          ? prev.agents.map((a) =>
              a.id === fromAgent.id
                ? { ...a, accessGrants: [...a.accessGrants, requiredAccess] }
                : a
            )
          : prev.agents;

      return {
        ...prev,
        agents: nextAgents,
        packets: [pkt, ...prev.packets].slice(0, 10),
        logs: appendLog(
          prev,
          'ULTRON HUB',
          fromAgent.name,
          `Dispatched ${pkt.code} [${pkt.verb}] → ULTRON QA → ${toAgent.name} (${ACCESS_GRANT_META[requiredAccess].short}).`,
          'command'
        ),
      };
    });
  };

  const handleShiftWorkerAssist = (
    agentId: string,
    targetRoomId: RoomId,
    grantAccess?: WorkerAccessKey
  ) => {
    setState((prev) => {
      const agent = prev.agents.find((a) => a.id === agentId);
      const room = prev.rooms.find((r) => r.id === targetRoomId);
      if (!agent || !room || agent.id === 'ultron') return prev;

      const access: WorkerAccessKey =
        grantAccess ??
        (targetRoomId === 'factory1'
          ? 'etsy_orders'
          : agent.id === 'cipher'
            ? 'youtube_thumbnails'
            : 'vibe_code_files');

      const nextGrants = agent.accessGrants.includes(access)
        ? agent.accessGrants
        : [...agent.accessGrants, access];

      const leadReceiver =
        prev.agents.find((a) => a.roomId === targetRoomId && a.id !== agent.id) ??
        prev.agents[0];

      packetSeqRef.current += 1;
      const assistPkt = createWorkerPacket({
        seq: packetSeqRef.current,
        fromAgent: agent,
        toAgent: leadReceiver,
        packetType: 'ORDER_PACKET',
        verb:
          access === 'etsy_orders'
            ? 'FULFILL_ETSY_ORDER'
            : access === 'youtube_thumbnails'
              ? 'ASSIST_YT_THUMB'
              : 'ASSIST_VIBE_FILES',
        summary: `${agent.name} lent ${agent.computePower.toFixed(1)}× CPU to ${room.name} (${ACCESS_GRANT_META[access].short})`,
        directoryChannel: resolveChannelForMode(prev.directory.accessMode, prev.brain.connected),
        orderStage: 'to_be_fulfilled',
        requiredAccess: access,
        assistFromRoomId: agent.homeRoomId,
      });

      return {
        ...prev,
        packets: [assistPkt, ...prev.packets].slice(0, 10),
        agents: prev.agents.map((a) =>
          a.id === agentId
            ? {
                ...a,
                roomId: room.id,
                roomLabel: room.name,
                assistingRoomId: room.id,
                accessGrants: nextGrants,
                thought: `Assisting ${room.name} (${ACCESS_GRANT_META[access].short})`,
                x: 30 + Math.round(Math.random() * 40),
                y: 35 + Math.round(Math.random() * 35),
              }
            : a
        ),
        logs: appendLog(
          prev,
          room.name,
          'ULTRON',
          `Shifted ${agent.name} (${agent.computePower.toFixed(2)}× CPU) to ${room.name} with ${ACCESS_GRANT_META[access].label}.`,
          'command'
        ),
      };
    });
  };

  const handleReturnWorkerHome = (agentId: string) => {
    setState((prev) => {
      const agent = prev.agents.find((a) => a.id === agentId);
      if (!agent) return prev;
      const homeRoom = prev.rooms.find((r) => r.id === agent.homeRoomId);
      if (!homeRoom) return prev;
      return {
        ...prev,
        agents: prev.agents.map((a) =>
          a.id === agentId
            ? {
                ...a,
                roomId: homeRoom.id,
                roomLabel: homeRoom.name,
                assistingRoomId: null,
                thought: `Returned to ${homeRoom.name}`,
                x: 45,
                y: 48,
              }
            : a
        ),
        logs: appendLog(
          prev,
          homeRoom.name,
          'ULTRON',
          `Returned ${agent.name} back to home bay (${homeRoom.name}).`,
          'info'
        ),
      };
    });
  };

  const handleQaPacketDecision = (packetId: string, decision: 'approved' | 'revision') => {
    setState((prev) => {
      const target = prev.packets.find((p) => p.id === packetId);
      if (!target) return prev;
      const updated = prev.packets.map((p) => {
        if (p.id !== packetId) return p;
        if (decision === 'approved') {
          return {
            ...p,
            stage: 'to_target' as const,
            qaVerdict: 'approved' as const,
            progress: 0.05,
          };
        }
        // Bounce revision packet back from Ultron to original sender
        return {
          ...p,
          fromAgentId: 'ultron',
          fromAgentName: 'ULTRON',
          fromRoomId: 'bridge' as const,
          toAgentId: p.fromAgentId,
          toAgentName: p.fromAgentName,
          toRoomId: p.fromRoomId,
          viaUltron: false,
          stage: 'to_target' as const,
          qaVerdict: 'revision' as const,
          summary: `REVISION: ${p.summary}`,
          progress: 0.05,
        };
      });

      return {
        ...prev,
        packets: updated,
        qaStats: {
          ...prev.qaStats,
          approved: prev.qaStats.approved + (decision === 'approved' ? 1 : 0),
          revised: prev.qaStats.revised + (decision === 'revision' ? 1 : 0),
        },
        logs: appendLog(
          prev,
          'ULTRON QA',
          'ULTRON',
          decision === 'approved'
            ? `QA PASSED ${target.code} · Cleared to ${target.toAgentName}.`
            : `QA REVISION ${target.code} · Returned to ${target.fromAgentName}.`,
          decision === 'approved' ? 'command' : 'warning'
        ),
      };
    });
  };

  const handleUpdateDirectoryMode = (mode: DirectoryAccessMode) => {
    setState((prev) => {
      const manifest = buildDirectoryManifest({
        accessMode: mode,
        onlineConnected: prev.brain.connected,
        onlineEndpoint: prev.brain.url,
        localFolderName: prev.directory.localFolderName,
        vocabulary: prev.vocabulary,
        library: prev.library,
      });
      void writeManifestToMountedFolder(manifest);
      return {
        ...prev,
        directory: {
          ...prev.directory,
          accessMode: mode,
          lastSyncedAt: nowStamp(),
        },
        logs: appendLog(
          prev,
          'Directory Vault',
          'KRONOS',
          `Switched directory routing mode to ${mode.toUpperCase()}.`,
          'command'
        ),
      };
    });
  };

  const handleMountLocalFolder = async (): Promise<string> => {
    const res = await mountLocalWorkspaceDirectory();
    if (res.ok && res.folderName) {
      setState((prev) => {
        const manifest = buildDirectoryManifest({
          accessMode: prev.directory.accessMode,
          onlineConnected: prev.brain.connected,
          onlineEndpoint: prev.brain.url,
          localFolderName: res.folderName,
          vocabulary: prev.vocabulary,
          library: prev.library,
        });
        void writeManifestToMountedFolder(manifest);
        return {
          ...prev,
          directory: {
            ...prev.directory,
            localFolderName: res.folderName,
            lastSyncedAt: nowStamp(),
          },
          logs: appendLog(
            prev,
            'Directory Vault',
            'KRONOS',
            `Mounted offline local directory "/${res.folderName}" for live deliverable sync.`,
            'command'
          ),
        };
      });
    }
    return res.reason;
  };

  const handleExportDirectoryManifest = () => {
    const manifest = buildDirectoryManifest({
      accessMode: state.directory.accessMode,
      onlineConnected: state.brain.connected,
      onlineEndpoint: state.brain.url,
      localFolderName: state.directory.localFolderName,
      vocabulary: state.vocabulary,
      library: state.library,
    });
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ultron-directory-manifest.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setState((prev) => ({
      ...prev,
      directory: { ...prev.directory, lastSyncedAt: nowStamp() },
      logs: appendLog(
        prev,
        'Directory Vault',
        'KRONOS',
        `Exported Offline/Online directory manifest (${manifest.artifacts.length} items, ${manifest.vocabularyCount} vocab verbs).`,
        'info'
      ),
    }));
  };

  const handleAddVocabularyTerm = (term: Omit<VocabularyTerm, 'id'>) => {
    const newTerm: VocabularyTerm = {
      ...term,
      id: `vocab-${Date.now()}`,
    };
    setState((prev) => {
      const nextVocab = [...prev.vocabulary, newTerm];
      saveVocabularyToOfflineDir(nextVocab);
      return {
        ...prev,
        vocabulary: nextVocab,
        logs: appendLog(
          prev,
          'ULTRON QA',
          'ULTRON',
          `Registered station vocabulary verb "${newTerm.verb}" (${newTerm.sourceRoom} → ${newTerm.targetRoom}).`,
          'command'
        ),
      };
    });
  };

  const handleUpdateAgent = (agentId: string, patch: Partial<Agent>) => {
    setState((prev) => {
      const target = prev.agents.find((a) => a.id === agentId);
      const nextAgents = prev.agents.map((a) => (a.id === agentId ? { ...a, ...patch } : a));
      return {
        ...prev,
        agents: nextAgents,
        logs: target
          ? appendLog(
              prev,
              patch.roomLabel ?? target.roomLabel,
              target.name,
              `Updated configuration for ${target.name}.`,
              'command'
            )
          : prev.logs,
      };
    });
  };

  const handleSetRoomPower = (roomId: RoomId, power: number) => {
    setState((prev) => {
      const room = prev.rooms.find((r) => r.id === roomId);
      return {
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === roomId ? { ...r, power, load: Math.min(100, Math.round(45 + power * 18)) } : r
        ),
        logs: room
          ? appendLog(
              prev,
              room.name,
              'ULTRON',
              `Set ${room.name} power multiplier to ${power.toFixed(2)}×.`,
              'command'
            )
          : prev.logs,
      };
    });
  };

  const handleHireAgent = (roomId: RoomId, customName?: string) => {
    setState((prev) => {
      const room = prev.rooms.find((r) => r.id === roomId) ?? prev.rooms[0];
      const existingNames = new Set(prev.agents.map((a) => a.name.toUpperCase()));
      const autoName =
        HIRE_CALLSIGNS.find((n) => !existingNames.has(n)) ??
        `UNIT-${String(prev.agents.length + 1).padStart(2, '0')}`;
      const callsign = (customName || autoName).toUpperCase();

      const roleByRoom: Record<RoomId, { role: string; genres: string[]; model: string }> = {
        bridge: { role: 'BRIDGE OFFICER', genres: ['command', 'qa'], model: 'GPT 5.4' },
        research: {
          role: 'COMPETITOR SCOUT',
          genres: ['market research', 'seo', 'trend'],
          model: 'GPT 5.4',
        },
        security: { role: 'IP AUDITOR', genres: ['compliance', 'trademark'], model: 'GPT 5.4' },
        archive: { role: 'LEDGER SPECIALIST', genres: ['analytics', 'payout'], model: 'GPT 5.4' },
        factory1: {
          role: 'POD FABRICATOR',
          genres: ['etsy', 'merch', 'floral', 'candle'],
          model: 'GPT-Images-2',
        },
        factory2: {
          role: 'ASSET & VIBE SPECIALIST',
          genres: ['sprite', 'thumbnail', 'arcade', 'prototype'],
          model: 'Claude 4.5',
        },
        media: { role: 'AUDIO & QA SYNTH', genres: ['chiptune', 'sfx', 'loop'], model: 'Gemini 2.5 Pro' },
      };

      const grantsByRoom: Record<RoomId, WorkerAccessKey[]> = {
        bridge: ['qa_verify', 'etsy_orders', 'youtube_thumbnails', 'vibe_code_files'],
        research: ['research_intel', 'etsy_orders'],
        security: ['qa_verify', 'etsy_orders'],
        archive: ['etsy_orders', 'qa_verify'],
        factory1: ['etsy_orders', 'vibe_code_files'],
        factory2: ['youtube_thumbnails', 'vibe_code_files', 'etsy_orders'],
        media: ['media_stems', 'vibe_code_files'],
      };

      const spec = roleByRoom[room.id];
      const newAgent: Agent = {
        id: `agent-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: callsign,
        roleClass: spec.role,
        model: spec.model,
        roomId: room.id,
        homeRoomId: room.id,
        assistingRoomId: null,
        roomLabel: room.name,
        coreFunction: `Autonomous specialist assigned to ${room.name} production queue.`,
        priorityRule: 'Three Laws compliant · Ship to Library on completion',
        directive: `Support ${room.name} throughput and deliver verified output.`,
        status: 'working',
        thought: `Commissioned in ${room.name}`,
        progress: 65,
        lv: 1,
        xp: 0,
        computePower: 1.0,
        genres: spec.genres,
        accessGrants: grantsByRoom[room.id],
        directoryScope: 'both',
        vocabularyTags: ['QA_INSPECT_SIGN', 'SYNC_DIR_INDEX'],
        x: 35 + Math.round(Math.random() * 35),
        y: 35 + Math.round(Math.random() * 35),
      };

      return {
        ...prev,
        agents: [...prev.agents, newAgent],
        selectedAgentId: newAgent.id,
        selectedRoomId: room.id,
        logs: appendLog(
          prev,
          room.name,
          'ULTRON',
          `Hired specialist ${newAgent.name} (${newAgent.roleClass}) into ${room.name}.`,
          'command'
        ),
      };
    });
  };

  const handleReleaseAgent = (agentId: string) => {
    if (agentId === 'ultron') return;
    setState((prev) => {
      const target = prev.agents.find((a) => a.id === agentId);
      if (!target) return prev;
      const remaining = prev.agents.filter((a) => a.id !== agentId);
      return {
        ...prev,
        agents: remaining,
        selectedAgentId: prev.selectedAgentId === agentId ? 'ultron' : prev.selectedAgentId,
        logs: appendLog(
          prev,
          target.roomLabel,
          'ULTRON',
          `Released unit ${target.name} from active colony roster.`,
          'warning'
        ),
      };
    });
  };

  const handleRunGenerator = async (
    kind: GeneratorKind,
    brief: string,
    variant?: string,
    sectorOverride?: string,
    agentOverride?: string
  ) => {
    const sector =
      sectorOverride ??
      (state.activeView === 'factory1'
        ? 'Factory 1 · Etsy'
        : state.activeView === 'factory2'
          ? 'Factory 2 · Output'
          : 'Colony Studio');

    let item: LibraryItem;
    let agentCallsign = agentOverride ?? 'PIXEL';
    const xpAward = kind === 'game' ? 40 : kind === 'loop' ? 30 : 25;

    if (kind === 'sprite') {
      agentCallsign = agentOverride ?? 'PIXEL';
      const spriteType =
        (variant as 'creature' | 'item' | 'tile' | 'hero' | 'enemy' | 'prop' | 'ui') || 'creature';
      const res = await generateSpriteSheet(brief, spriteType);
      item = {
        id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: `${brief.toUpperCase()} (${spriteType.toUpperCase()} SHEET)`,
        sector,
        agent: agentCallsign,
        kind: 'png',
        createdAt: Date.now(),
        bytes: res.bytes,
        xpAwarded: xpAward,
        dataUrl: res.dataUrl,
        blob: res.blob,
        note: `512×256 8-frame PixelLab sprite sheet generated from brief "${brief}".`,
      };
    } else if (kind === 'thumbnail') {
      agentCallsign = agentOverride ?? (state.activeView === 'factory1' ? 'MUSE' : 'PIXEL');
      const style =
        (variant as 'neon' | 'fire' | 'ice' | 'pastel' | 'cyber' | 'forest') || 'neon';
      const res = await generateThumbnailPng(brief, brief + Date.now(), style);
      item = {
        id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: `${brief.toUpperCase()} (1280×720)`,
        sector,
        agent: agentCallsign,
        kind: 'png',
        createdAt: Date.now(),
        bytes: res.bytes,
        xpAwarded: xpAward,
        dataUrl: res.dataUrl,
        blob: res.blob,
        note: `1280×720 high-contrast ${style} render ready for Fiverr / Etsy export.`,
      };
    } else if (kind === 'loop') {
      agentCallsign = agentOverride ?? 'ECHO';
      const mood = (variant as 'happy' | 'dark' | 'mystic' | 'epic' | 'chill' | 'tense') || 'epic';
      const res = await generateAudioLoop(brief + Date.now(), mood, 118);
      item = {
        id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: `${brief.toUpperCase()} (${mood.toUpperCase()} LOOP)`,
        sector: 'Media Vault',
        agent: agentCallsign,
        kind: 'wav',
        createdAt: Date.now(),
        bytes: res.bytes,
        xpAwarded: xpAward,
        dataUrl: res.url,
        blob: res.blob,
        note: `4-bar ${mood} WebAudio WAV loop (118 BPM).`,
      };
    } else if (kind === 'sfx') {
      agentCallsign = agentOverride ?? 'ECHO';
      const res = generateSfxWav(brief);
      item = {
        id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: `SFX · ${brief.toUpperCase()}`,
        sector: 'Media Vault',
        agent: agentCallsign,
        kind: 'wav',
        createdAt: Date.now(),
        bytes: res.bytes,
        xpAwarded: xpAward,
        dataUrl: res.url,
        blob: res.blob,
        note: `Retro game WAV sound effect synthesized from "${brief}".`,
      };
    } else {
      agentCallsign = agentOverride ?? 'CIPHER';
      const html = generateVibeGameHtml(brief, brief);
      const blob = new Blob([html], { type: 'text/html' });
      item = {
        id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: `${brief.toUpperCase()} (HTML5 BUILD)`,
        sector: 'Factory 2 · Vibe Coder',
        agent: agentCallsign,
        kind: 'html',
        createdAt: Date.now(),
        bytes: blob.size,
        xpAwarded: xpAward,
        blob,
        text: html,
        note: `Playable HTML5 build compiled by ${agentCallsign}. Click PLAY DEMO in Library.`,
      };
    }

    setLatestBuiltItem(item);
    void writeArtifactToMountedFolder(item);
    setState((prev) => {
      const nextLib = [item, ...prev.library];
      const manifest = buildDirectoryManifest({
        accessMode: prev.directory.accessMode,
        onlineConnected: prev.brain.connected,
        onlineEndpoint: prev.brain.url,
        localFolderName: prev.directory.localFolderName,
        vocabulary: prev.vocabulary,
        library: nextLib,
      });
      void writeManifestToMountedFolder(manifest);

      const sender =
        prev.agents.find((a) => a.name === agentCallsign) ?? prev.agents[0];
      const archivist = prev.agents.find((a) => a.id === 'kronos') ?? prev.agents[0];
      packetSeqRef.current += 1;
      const pkt = createWorkerPacket({
        seq: packetSeqRef.current,
        fromAgent: sender,
        toAgent: archivist,
        packetType:
          kind === 'loop' || kind === 'sfx'
            ? 'AUDIO_STEM'
            : kind === 'game'
              ? 'CODE_BUILD'
              : 'RENDER_PACK',
        verb:
          kind === 'loop' || kind === 'sfx'
            ? 'SYNTH_WAV_STEM'
            : kind === 'game'
              ? 'COMPILE_VIBE_BUILD'
              : 'RENDER_THUMB_PACK',
        summary: item.title.slice(0, 42),
        directoryChannel: resolveChannelForMode(prev.directory.accessMode, prev.brain.connected),
      });

      return {
        ...prev,
        library: nextLib,
        packets: [pkt, ...prev.packets].slice(0, 10),
        directory: {
          ...prev.directory,
          offlineVaultCount: nextLib.length,
          lastSyncedAt: nowStamp(),
        },
        agents: prev.agents.map((a) => {
          if (a.name !== agentCallsign) return a;
          const nextXp = a.xp + xpAward;
          return {
            ...a,
            xp: nextXp,
            lv: Math.max(a.lv, calcLevel(nextXp)),
            thought: `Shipped ${item.title.slice(0, 22)}`,
            progress: 100,
          };
        }),
        logs: appendLog(
          prev,
          item.sector,
          agentCallsign,
          `Delivered "${item.title}" (${(item.bytes / 1024).toFixed(1)} KB) to Product Library (+${xpAward} XP).`,
          'revenue'
        ),
      };
    });
  };

  const handleAnalyzeCopy = (copy: string): string => {
    const analysis = analyzeCompetitorCopy(copy);
    const blob = new Blob([analysis], { type: 'text/plain' });
    const item: LibraryItem = {
      id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: `COMPETITOR AUDIT · ${copy.slice(0, 24).toUpperCase()}`,
      sector: 'Research Lab',
      agent: 'NOVA',
      kind: 'text',
      createdAt: Date.now(),
      bytes: blob.size,
      xpAwarded: 20,
      blob,
      text: analysis,
      note: 'Automated hook, price anchor, CTA & keyword extraction.',
    };

    setState((prev) => ({
      ...prev,
      library: [item, ...prev.library],
      agents: prev.agents.map((a) => {
        if (a.id !== 'nova') return a;
        const nextXp = a.xp + 20;
        return {
          ...a,
          xp: nextXp,
          lv: Math.max(a.lv, calcLevel(nextXp)),
          thought: 'Archived competitor tear-down',
        };
      }),
      logs: appendLog(
        prev,
        'Research Lab',
        'NOVA',
        `Analyzed competitor copy and archived "${item.title}" to Product Library.`,
        'command'
      ),
    }));

    return analysis;
  };

  const handleSyncRoom = (roomId: RoomId) => {
    setState((prev) => {
      const room = prev.rooms.find((r) => r.id === roomId);
      if (!room) return prev;
      return {
        ...prev,
        agents: prev.agents.map((a) =>
          a.roomId === roomId
            ? { ...a, progress: Math.min(100, a.progress + 12), thought: 'Synchronized with Bridge' }
            : a
        ),
        logs: appendLog(
          prev,
          room.name,
          'ULTRON',
          `Synchronized all units inside ${room.name}.`,
          'command'
        ),
      };
    });
  };

  const handleToggleRoomHold = (roomId: RoomId) => {
    setState((prev) => {
      const room = prev.rooms.find((r) => r.id === roomId);
      if (!room) return prev;
      const nextPaused = !room.paused;
      return {
        ...prev,
        rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, paused: nextPaused } : r)),
        logs: appendLog(
          prev,
          room.name,
          'ULTRON',
          nextPaused ? `Sector ${room.name} placed on HOLD.` : `Sector ${room.name} RESUMED.`,
          nextPaused ? 'warning' : 'command'
        ),
      };
    });
  };

  const handleReassignAgent = (agentId: string, roomId: RoomId) => {
    setState((prev) => {
      const agent = prev.agents.find((a) => a.id === agentId);
      const room = prev.rooms.find((r) => r.id === roomId);
      if (!agent || !room) return prev;
      return {
        ...prev,
        agents: prev.agents.map((a) =>
          a.id === agentId
            ? {
                ...a,
                roomId: room.id,
                roomLabel: room.name,
                thought: `Reassigned to ${room.name}`,
                x: 50,
                y: 50,
              }
            : a
        ),
        logs: appendLog(
          prev,
          room.name,
          agent.name,
          `${agent.name} reassigned from ${agent.roomLabel} to ${room.name}.`,
          'command'
        ),
      };
    });
  };

  const handleToggleObjective = (objId: string) => {
    setState((prev) => {
      const updated = prev.objectives.map((o) => {
        if (o.id !== objId) return o;
        const nextDone = !o.done;
        return {
          ...o,
          done: nextDone,
          status: (nextDone ? 'completed' : 'in_progress') as TaskStatus,
        };
      });
      const autoPruned = prev.taskAutoPrune
        ? updated.filter((o) => !(o.done || o.status === 'completed'))
        : updated;
      const prunedCount = updated.length - autoPruned.length;
      return {
        ...prev,
        objectives: autoPruned,
        logs:
          prunedCount > 0
            ? appendLog(
                prev,
                'Bridge Deck',
                'ULTRON',
                `Auto-cleared ${prunedCount} completed task(s) from the active queue.`,
                'command'
              )
            : prev.logs,
      };
    });
  };

  const handleSetObjectiveStatus = (objId: string, nextStatus: TaskStatus) => {
    setState((prev) => {
      const updated = prev.objectives.map((o) => {
        if (o.id !== objId) return o;
        return {
          ...o,
          status: nextStatus,
          done: nextStatus === 'completed',
        };
      });
      const autoPruned = prev.taskAutoPrune
        ? updated.filter((o) => !(o.done || o.status === 'completed'))
        : updated;
      const prunedCount = updated.length - autoPruned.length;
      return {
        ...prev,
        objectives: autoPruned,
        logs:
          prunedCount > 0
            ? appendLog(
                prev,
                'Bridge Deck',
                'ULTRON',
                `Auto-cleared ${prunedCount} completed task(s) after status update.`,
                'command'
              )
            : prev.logs,
      };
    });
  };

  const handleDeleteObjective = (objId: string) => {
    setState((prev) => {
      const target = prev.objectives.find((o) => o.id === objId);
      return {
        ...prev,
        objectives: prev.objectives.filter((o) => o.id !== objId),
        logs: target
          ? appendLog(prev, target.sector, 'ULTRON', `Deleted task: "${target.label}".`, 'command')
          : prev.logs,
      };
    });
  };

  const handleClearCompletedObjectives = (): number => {
    const removedCount = state.objectives.filter((o) => o.done || o.status === 'completed').length;
    setState((prev) => {
      const remaining = prev.objectives.filter((o) => !(o.done || o.status === 'completed'));
      const cleared = prev.objectives.length - remaining.length;
      if (cleared === 0) return prev;
      return {
        ...prev,
        objectives: remaining,
        logs: appendLog(
          prev,
          'Bridge Deck',
          'ULTRON',
          `Cleared ${cleared} completed task(s) from shift objectives.`,
          'command'
        ),
      };
    });
    return removedCount;
  };

  const handleClearFailedObjectives = (): number => {
    const removedCount = state.objectives.filter(
      (o) => o.status === 'failed' || o.status === 'research_faulted'
    ).length;
    setState((prev) => {
      const remaining = prev.objectives.filter(
        (o) => o.status !== 'failed' && o.status !== 'research_faulted'
      );
      const cleared = prev.objectives.length - remaining.length;
      if (cleared === 0) return prev;
      return {
        ...prev,
        objectives: remaining,
        logs: appendLog(
          prev,
          'Bridge Deck',
          'ULTRON',
          `Cleared ${cleared} faulted/failed task(s) from shift objectives.`,
          'warning'
        ),
      };
    });
    return removedCount;
  };

  const handleToggleTaskAutoPrune = () => {
    setState((prev) => {
      const nextAuto = !prev.taskAutoPrune;
      const remaining = nextAuto
        ? prev.objectives.filter((o) => !(o.done || o.status === 'completed'))
        : prev.objectives;
      const pruned = prev.objectives.length - remaining.length;
      return {
        ...prev,
        taskAutoPrune: nextAuto,
        objectives: remaining,
        logs: appendLog(
          prev,
          'Bridge Deck',
          'ULTRON',
          nextAuto
            ? `Auto-clear completed tasks ENABLED${pruned > 0 ? ` (immediately cleared ${pruned})` : ''}.`
            : 'Auto-clear completed tasks DISABLED.',
          'command'
        ),
      };
    });
  };

  const handleClearUnnecessaryAssets = (): number => {
    const seen = new Set<string>();
    const toRemoveIds = new Set<string>();
    for (const item of state.library) {
      const key = `${item.kind}:${item.title.trim().toLowerCase()}`;
      if (seen.has(key) || /unnecessary|temp|unused/i.test(item.title)) {
        toRemoveIds.add(item.id);
      } else {
        seen.add(key);
      }
    }
    const count = toRemoveIds.size;
    if (count > 0) {
      setState((prev) => ({
        ...prev,
        library: prev.library.filter((it) => !toRemoveIds.has(it.id)),
        logs: appendLog(
          prev,
          'Product Library',
          'ULTRON',
          `Swept library and deleted ${count} duplicate/unnecessary asset(s).`,
          'command'
        ),
      }));
    }
    return count;
  };

  // === Vibe Coding Department (factory2) Local Packet-Programmer Bot Handlers ===
  const handleToggleVibeBotAuto = (botId: string) => {
    setState((prev) => ({
      ...prev,
      vibeBots: prev.vibeBots.map((b) =>
        b.id === botId
          ? {
              ...b,
              autoMode: !b.autoMode,
              status: !b.autoMode ? 'building' : 'idle',
            }
          : b
      ),
    }));
  };

  const handleBuildVibePacket = (
    botId: string,
    templateKind?: VibePacketTemplateKind,
    customTitle?: string
  ) => {
    setState((prev) => {
      const bot = prev.vibeBots.find((b) => b.id === botId);
      if (!bot || bot.lockedDepartment !== 'factory2') return prev;
      vibePacketSeqRef.current += 1;
      const pkt = generateVibeBotPacket({
        bot,
        seq: vibePacketSeqRef.current,
        templateKind,
        customTitle,
      });
      return {
        ...prev,
        vibeBots: prev.vibeBots.map((b) =>
          b.id === bot.id
            ? { ...b, packetsBuilt: b.packetsBuilt + 1, lastBuiltAt: Date.now() }
            : b
        ),
        vibePackets: [pkt, ...prev.vibePackets].slice(0, 20),
        logs: appendLog(
          prev,
          'Vibe Coding (Factory 2)',
          bot.name,
          `Created offline code packet ${pkt.code} (${pkt.title}) — awaiting in-house review.`,
          'command'
        ),
      };
    });
  };

  const handleScreenVibePacket = (packetId: string, reviewerName: string) => {
    setState((prev) => {
      const target = prev.vibePackets.find((p) => p.id === packetId);
      if (!target || target.department !== 'factory2') return prev;
      const screened = screenVibePacketInHouse(target, reviewerName);
      return {
        ...prev,
        vibePackets: prev.vibePackets.map((p) => (p.id === packetId ? screened : p)),
        logs: appendLog(
          prev,
          'Vibe Coding (Factory 2)',
          reviewerName,
          screened.checkIssues.length === 0
            ? `In-house screen PASSED for ${screened.code} (${screened.checksPassed.length}/4 checks).`
            : `In-house screen flagged ${screened.code}: ${screened.checkIssues[0]}`,
          screened.checkIssues.length === 0 ? 'info' : 'warning'
        ),
      };
    });
  };

  const handleUpdateVibePacket = (
    packetId: string,
    title: string,
    codeSnippet: string,
    editorName: string
  ) => {
    setState((prev) => {
      const target = prev.vibePackets.find(
        (p) => p.id === packetId && p.department === 'factory2'
      );
      if (!target) return prev;
      const nextVersion = target.version + 1;
      return {
        ...prev,
        vibePackets: prev.vibePackets.map((p) =>
          p.id === packetId
            ? {
                ...p,
                title: title.trim() || p.title,
                codeSnippet,
                version: nextVersion,
                updatedBy: editorName,
                stage: 'in_house_draft',
                checksPassed: [],
                checkIssues: [],
                updatedAt: Date.now(),
              }
            : p
        ),
        logs: appendLog(
          prev,
          'Vibe Coding (Factory 2)',
          editorName,
          `Updated in-house packet ${target.code} to v${nextVersion} — re-screening recommended.`,
          'command'
        ),
      };
    });
  };

  const handleApproveVibePacket = (packetId: string, reviewerName: string) => {
    setState((prev) => {
      const pkt = prev.vibePackets.find((p) => p.id === packetId);
      if (!pkt || pkt.department !== 'factory2') return prev;
      const screened =
        pkt.checksPassed.length === 5 && pkt.checkIssues.length === 0
          ? pkt
          : screenVibePacketInHouse(pkt, reviewerName);
      if (screened.checkIssues.length > 0) {
        return {
          ...prev,
          vibePackets: prev.vibePackets.map((p) => (p.id === packetId ? screened : p)),
          logs: appendLog(
            prev,
            'Vibe Coding (Factory 2)',
            reviewerName,
            `Blocked in-house approval for ${pkt.code}: ${screened.checkIssues[0]}`,
            'warning'
          ),
        };
      }
      return {
        ...prev,
        vibePackets: prev.vibePackets.map((p) =>
          p.id === packetId
            ? {
                ...screened,
                stage: 'in_house_approved',
                screenedBy: reviewerName,
                destination: 'in_house_sale',
                updatedAt: Date.now(),
              }
            : p
        ),
        logs: appendLog(
          prev,
          'Vibe Coding (Factory 2)',
          reviewerName,
          `Approved ${pkt.code} v${pkt.version} in-house — cleared for sale or Ultron QA.`,
          'command'
        ),
      };
    });
  };

  const handlePushVibePacketToQa = (packetId: string, reviewerName: string) => {
    const pkt = state.vibePackets.find((p) => p.id === packetId);
    if (!pkt || pkt.department !== 'factory2') return;
    const sender =
      state.agents.find((a) => a.name === reviewerName && a.id !== 'ultron') ??
      state.agents.find((a) => a.roomId === 'factory2' && a.id !== 'ultron') ??
      state.agents.find((a) => a.id === 'cipher') ??
      state.agents[0];

    handleDispatchPacket({
      fromAgentId: sender.id,
      toAgentId: 'ultron',
      verb: pkt.verb,
      channel: 'offline',
      summary: `${pkt.code} v${pkt.version}: ${pkt.title} (Vibe Bot local packet → Ultron QA)`,
      requiredAccess: 'vibe_code_files',
      orderStage: 'to_be_fulfilled',
    });

    setState((prev) => ({
      ...prev,
      vibePackets: prev.vibePackets.map((p) =>
        p.id === packetId
          ? {
              ...p,
              stage: 'pushed_to_qa',
              destination: 'ultron_qa',
              screenedBy: p.screenedBy ?? reviewerName,
              updatedAt: Date.now(),
            }
          : p
      ),
    }));
  };

  const handleSendVibePacketToSale = (packetId: string, reviewerName: string) => {
    setState((prev) => {
      const pkt = prev.vibePackets.find((p) => p.id === packetId);
      if (
        !pkt ||
        pkt.department !== 'factory2' ||
        (pkt.stage !== 'in_house_approved' && pkt.stage !== 'pushed_to_qa')
      ) {
        return prev;
      }
      const meta = VIBE_TEMPLATE_META[pkt.templateKind];
      const bytes = new Blob([pkt.codeSnippet]).size;
      const libItem = {
        id: `lib-vbp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: `${pkt.code} · ${pkt.title} (v${pkt.version})`,
        sector: 'Vibe Coding (Factory 2)',
        agent: `${pkt.botName} / ${reviewerName}`,
        kind: meta.ext,
        createdAt: Date.now(),
        bytes,
        xpAwarded: 25,
        text: pkt.codeSnippet,
        note: `Programmed locally by ${pkt.botName}, ${pkt.destination === 'ultron_qa' ? 'pushed through Ultron QA' : 'approved in-house'}, staged for production & sale.`,
      };
      return {
        ...prev,
        library: [libItem, ...prev.library],
        vibePackets: prev.vibePackets.map((p) =>
          p.id === packetId ? { ...p, stage: 'sent_to_sale', updatedAt: Date.now() } : p
        ),
        outputChannels: prev.outputChannels.map((ch) =>
          ch.id === 'software' ? { ...ch, orders: ch.orders + 1, revenue: ch.revenue + 19 } : ch
        ),
        logs: appendLog(
          prev,
          'Product Library',
          reviewerName,
          `Released ${pkt.code} v${pkt.version} (${pkt.title}) to Library for sale (+$19 software pack).`,
          'revenue'
        ),
      };
    });
  };

  const handleDeleteVibePacket = (packetId: string) => {
    setState((prev) => ({
      ...prev,
      vibePackets: prev.vibePackets.filter((p) => p.id !== packetId),
    }));
  };

  // === Single-Bay Department Switcher Handlers (Research Lab stays permanently fixed) ===
  const handleShiftDepartmentSlot = (
    slotId: DepartmentSlotId,
    profileId: DepartmentProfileId,
    overrides: { genre: string; subject: string; batchScale: number }
  ): { ok: boolean; error?: string } => {
    const result = applySingleBayShift(
      state.departmentSlots,
      slotId,
      profileId,
      overrides,
      nowStamp()
    );
    if (!result.record) {
      return { ok: false, error: result.error ?? 'Shift blocked.' };
    }
    const targetMeta = DEPARTMENT_PROFILES[profileId];
    const bayMeta = DEPARTMENT_SLOT_META[slotId];
    const nextHistory = [result.record, ...state.departmentShiftHistory].slice(0, 12);
    saveDepartmentSlots(result.nextSlots);
    saveDepartmentShiftHistory(nextHistory);

    setState((prev) => ({
      ...prev,
      departmentSlots: result.nextSlots,
      departmentShiftHistory: nextHistory,
      rooms: prev.rooms.map((r) =>
        r.id === slotId
          ? {
              ...r,
              subtitle: targetMeta.roomSubtitle,
              description: targetMeta.description,
            }
          : r
      ),
      logs: appendLog(
        prev,
        bayMeta.name,
        'ULTRON',
        `Shifted ONLY ${bayMeta.name} → ${targetMeta.label} (${result.record!.genre.replace(/_/g, ' ')}, ${result.record!.batchScale}× batch, seed #${result.nextSlots[slotId].seed}).`,
        'command'
      ),
    }));
    return { ok: true };
  };

  const handleToggleDepartmentLock = (slotId: DepartmentSlotId) => {
    if (slotId === 'research') return;
    setState((prev) => {
      const slot = prev.departmentSlots[slotId];
      if (!slot || slot.permanentLock) return prev;
      const nextSlots = {
        ...prev.departmentSlots,
        [slotId]: { ...slot, locked: !slot.locked },
      };
      saveDepartmentSlots(nextSlots);
      return {
        ...prev,
        departmentSlots: nextSlots,
        logs: appendLog(
          prev,
          DEPARTMENT_SLOT_META[slotId].name,
          'ULTRON',
          `${DEPARTMENT_SLOT_META[slotId].name} ${nextSlots[slotId].locked ? 'PINNED' : 'UNPINNED'} for department shifting.`,
          'info'
        ),
      };
    });
  };

  const handleResetDepartmentsToDefault = (): { resetCount: number; skipped: string[] } => {
    const defaults = createDefaultDepartmentSlots();
    const skipped: string[] = [];
    const nextSlots = { ...state.departmentSlots };
    let resetCount = 0;

    for (const slotId of DEPARTMENT_SLOT_ORDER) {
      if (slotId === 'research' || state.departmentSlots[slotId].permanentLock) {
        skipped.push('Research Lab (FIXED)');
        continue;
      }
      if (state.departmentSlots[slotId].locked) {
        skipped.push(`${DEPARTMENT_SLOT_META[slotId].shortName} (PINNED)`);
        continue;
      }
      const cur = state.departmentSlots[slotId];
      const def = defaults[slotId];
      if (
        cur.profileId !== def.profileId ||
        cur.genre !== def.genre ||
        cur.subject !== def.subject ||
        cur.batchScale !== def.batchScale
      ) {
        nextSlots[slotId] = {
          ...def,
          revision: cur.revision + 1,
          updatedAt: nowStamp(),
        };
        resetCount += 1;
      }
    }

    if (resetCount > 0) {
      saveDepartmentSlots(nextSlots);
      setState((prev) => ({
        ...prev,
        departmentSlots: nextSlots,
        rooms: prev.rooms.map((r) => {
          const slot = nextSlots[r.id as DepartmentSlotId];
          if (!slot) return r;
          const meta = DEPARTMENT_PROFILES[slot.profileId];
          return {
            ...r,
            subtitle: meta.roomSubtitle,
            description: meta.description,
          };
        }),
        logs: appendLog(
          prev,
          'Bridge Deck',
          'ULTRON',
          `Reset ${resetCount} unlocked bay(s) to default profiles. Research Lab stayed permanently fixed.`,
          'command'
        ),
      }));
    }

    return { resetCount, skipped };
  };

  // === Two-Step License-Quarantined Mechanic Harvester Handlers ===
  const handleDistillManualMechanic = (params: {
    title: string;
    sourceOrigin: string;
    sourceFileName: string;
    rawText: string;
    licenseTag: SourceLicenseTag;
    targetEngine: InternalEngineId;
  }): { ok: boolean; error?: string } => {
    mechanicSeqRef.current += 1;
    const res = distillMechanicFromSource({
      ...params,
      seq: mechanicSeqRef.current,
    });
    if (!res.spec) {
      return { ok: false, error: res.error ?? 'Blocked by harvester filter.' };
    }
    const created = res.spec;
    setState((prev) => {
      const nextSpecs = [created, ...prev.mechanicSpecs].slice(0, 32);
      saveMechanicSpecs(nextSpecs);
      return {
        ...prev,
        mechanicSpecs: nextSpecs,
        logs: appendLog(
          prev,
          'Mechanic Harvester',
          'ULTRON',
          `Step 1 distilled ${created.code} [${created.licenseTag}] "${created.title}" (raw source stripped, target=${created.targetEngine}).`,
          created.commercialSafe ? 'info' : 'warning'
        ),
      };
    });
    return { ok: true };
  };

  const handleDistillResearchMechanic = (file: ResearchFile): { ok: boolean; error?: string } => {
    mechanicSeqRef.current += 1;
    const res = distillMechanicFromResearchFile(file, mechanicSeqRef.current);
    if (!res.spec) {
      return { ok: false, error: res.error ?? 'Could not distill research signal.' };
    }
    const created = res.spec;
    setState((prev) => {
      const nextSpecs = [created, ...prev.mechanicSpecs].slice(0, 32);
      saveMechanicSpecs(nextSpecs);
      return {
        ...prev,
        mechanicSpecs: nextSpecs,
        logs: appendLog(
          prev,
          'Research → Vibe Lab',
          'NOVA',
          `Fed fixed Research signal "${file.title}" into Step 1 firewall (${created.code}, raw text stripped).`,
          'command'
        ),
      };
    });
    return { ok: true };
  };

  const handleSynthesizeMechanicPacket = (specId: string) => {
    setState((prev) => {
      const spec = prev.mechanicSpecs.find((s) => s.id === specId);
      if (!spec) return prev;
      const bot = prev.vibeBots[0];
      if (!bot) return prev;
      vibePacketSeqRef.current += 1;
      const cleanPacket = screenVibePacketInHouse(
        synthesizeCleanRoomPacket({
          spec,
          bot,
          seq: vibePacketSeqRef.current,
        }),
        'CIPHER'
      );
      const nextSpecs = prev.mechanicSpecs.map((s) =>
        s.id === specId
          ? { ...s, status: 'synthesized' as const, linkedPacketCode: cleanPacket.code }
          : s
      );
      saveMechanicSpecs(nextSpecs);
      return {
        ...prev,
        mechanicSpecs: nextSpecs,
        vibeBots: prev.vibeBots.map((b) =>
          b.id === bot.id
            ? { ...b, packetsBuilt: b.packetsBuilt + 1, lastBuiltAt: Date.now() }
            : b
        ),
        vibePackets: [cleanPacket, ...prev.vibePackets].slice(0, 20),
        logs: appendLog(
          prev,
          'Vibe Coding (Factory 2)',
          bot.name,
          `Step 2 clean-room synthesized ${cleanPacket.code} from ${spec.code} (${cleanPacket.checksPassed.length}/5 checks passed).`,
          'command'
        ),
      };
    });
  };

  const handleBuildAssetFromMechanic = async (spec: MechanicSpec) => {
    const engineMeta = INTERNAL_ENGINES[spec.targetEngine];
    if (!engineMeta.generatorKind) return;
    await handleRunGenerator(
      engineMeta.generatorKind,
      spec.title,
      engineMeta.generatorKind === 'sprite'
        ? 'creature'
        : engineMeta.generatorKind === 'loop'
          ? 'dark'
          : engineMeta.generatorKind === 'thumbnail'
            ? 'neon'
            : 'arcade',
      `Factory 2 · Clean-Room (${spec.code})`,
      'PIXEL'
    );
    setState((prev) => {
      const nextSpecs = prev.mechanicSpecs.map((s) =>
        s.id === spec.id
          ? { ...s, status: 'synthesized' as const, linkedLibraryTitle: spec.title }
          : s
      );
      saveMechanicSpecs(nextSpecs);
      return { ...prev, mechanicSpecs: nextSpecs };
    });
  };

  const handleDeleteMechanicSpec = (specId: string) => {
    setState((prev) => {
      const nextSpecs = prev.mechanicSpecs.filter((s) => s.id !== specId);
      saveMechanicSpecs(nextSpecs);
      return { ...prev, mechanicSpecs: nextSpecs };
    });
  };

  const handleAddObjective = (
    label: string,
    sector: string,
    status: TaskStatus = 'in_progress'
  ) => {
    setState((prev) => ({
      ...prev,
      objectives: [
        {
          id: `obj-${Date.now()}`,
          label,
          sector,
          status,
          done: status === 'completed',
        },
        ...prev.objectives,
      ],
      logs: appendLog(prev, sector, 'ULTRON', `Added objective: "${label}".`, 'command'),
    }));
  };

  const appendChatMessage = (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const entry: ChatMessage = {
      ...msg,
      id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowStamp(),
    };
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, entry].slice(-60),
    }));
  };

  const executeConversationalBrainDirection = async (rawCmd: string) => {
    if (!state.brain.connected) {
      const looksLikeQuestion =
        /\?$/.test(rawCmd.trim()) ||
        /^(who|what|which|why|how|where|when|can you|are you|do you)\b/i.test(rawCmd.trim());
      if (!looksLikeQuestion) {
        handleAddObjective(rawCmd, 'Bridge Deck');
      }
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'OFFLINE KERNEL',
        text: looksLikeQuestion
          ? `No live AI brain is connected right now (${state.brain.linkMode.toUpperCase()}). Open the BRAIN button in the top bar to connect Server AI or a local model (like Ollama) so I can answer open-ended questions.`
          : `Logged "${rawCmd}" as an active Shift Objective. Open the BRAIN button in the top bar to connect Server AI or a local model for live planning.`,
        actionsTaken: looksLikeQuestion ? ['No brain connected'] : ['Added shift objective'],
      });
      return;
    }

    setChatSending(true);
    try {
      if (state.brain.linkMode === 'server-ai') {
        const completedTaskCount = state.objectives.filter(
          (o) => o.done || o.status === 'completed'
        ).length;
        const snapshot = [
          `Mode: ${state.mode} (halted=${state.halted}, autonomy=${state.brain.autonomyControl}, taskAutoPrune=${Boolean(state.taskAutoPrune)})`,
          `Active workers: ${state.agents
            .map((a) => `${a.name}@${a.roomId}${a.assistingRoomId ? `(assisting)` : ''}`)
            .join(', ')}`,
          `Objectives (${state.objectives.length} total, ${completedTaskCount} completed): ${state.objectives
            .slice(0, 8)
            .map((o) => `[${o.done ? 'DONE' : o.status.toUpperCase()}] ${o.label}`)
            .join('; ')}`,
          `Packets in flight: ${state.packets.length}, QA passed: ${state.qaStats.approved}`,
          `Library items: ${state.library.length}`,
          `Etsy revenue: $${state.etsyStores.reduce((s, e) => s + e.revenue, 0).toFixed(2)}`,
        ].join(' | ');

        const res = await fetch('/api/ultron/direct', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: state.brain.model,
            message: rawCmd,
            history: state.chatMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
            snapshot,
          }),
          signal: AbortSignal.timeout(21000),
        });

        const textBody = await res.text();
        let data: {
          ok?: boolean;
          reply?: string;
          model?: string;
          error?: string;
          action?: {
            type?: string;
            agentId?: string;
            targetAgentId?: string;
            roomId?: string;
            accessGrant?: string;
            generatorKind?: string;
            brief?: string;
            query?: string;
            mode?: string;
            haltedState?: string;
          };
        } = {};

        try {
          if (!textBody.trim().startsWith('<')) {
            data = JSON.parse(textBody);
          } else {
            data = { ok: false, error: `Gateway connection busy or timed out (HTTP ${res.status}).` };
          }
        } catch {
          data = { ok: false, error: `Invalid response format (HTTP ${res.status}).` };
        }

        if (!res.ok || !data.ok) {
          const rawErr = data.error || `Server AI returned HTTP ${res.status}.`;
          const isTimeout = /timeout|timed out|abort/i.test(rawErr);
          appendChatMessage({
            role: 'ultron',
            sender: 'ULTRON',
            via: 'SERVER AI ERROR',
            text: isTimeout
              ? `${rawErr} Local commands still run instantly (try "status", "what research is available", "reset departments to default", or "RPG demo").`
              : rawErr,
          });
          return;
        }

        const actionsTaken: string[] = [];
        let webSources: { url: string; title?: string }[] | undefined;
        const act = data.action;

        if (act?.type === 'shift_worker' && act.agentId && act.roomId) {
          const ag = state.agents.find(
            (a) =>
              a.id === act.agentId?.toLowerCase() ||
              a.name.toLowerCase() === act.agentId?.toLowerCase()
          );
          const rm = state.rooms.find((r) => r.id === act.roomId);
          if (ag && rm) {
            const validGrants: WorkerAccessKey[] = [
              'etsy_orders',
              'youtube_thumbnails',
              'vibe_code_files',
              'media_stems',
              'research_intel',
              'qa_verify',
            ];
            const grant = validGrants.includes(act.accessGrant as WorkerAccessKey)
              ? (act.accessGrant as WorkerAccessKey)
              : undefined;
            handleShiftWorkerAssist(ag.id, rm.id, grant);
            actionsTaken.push(`Shifted ${ag.name} → ${rm.name}`);
          }
        } else if (act?.type === 'clear_completed_tasks') {
          const cleared = handleClearCompletedObjectives();
          actionsTaken.push(
            cleared > 0 ? `Cleared ${cleared} completed task(s)` : 'No completed tasks to clear'
          );
        } else if (act?.type === 'delete_unnecessary_assets') {
          const removed = handleClearUnnecessaryAssets();
          actionsTaken.push(
            removed > 0 ? `Removed ${removed} duplicate/unused asset(s)` : 'Library already clean'
          );
        } else if (act?.type === 'add_objective' && act.brief) {
          handleAddObjective(act.brief, 'Bridge Deck');
          actionsTaken.push(`Objective: ${act.brief.slice(0, 32)}`);
        } else if (act?.type === 'generate_asset' && act.brief) {
          const kind = (['thumbnail', 'sprite', 'game', 'loop', 'sfx'].includes(
            act.generatorKind ?? ''
          )
            ? act.generatorKind
            : 'thumbnail') as GeneratorKind;
          await handleRunGenerator(kind, act.brief);
          actionsTaken.push(`Generated ${kind}: ${act.brief.slice(0, 26)}`);
        } else if (act?.type === 'dispatch_packet') {
          const fromAg =
            state.agents.find(
              (a) =>
                a.id === act.agentId?.toLowerCase() ||
                a.name.toLowerCase() === act.agentId?.toLowerCase()
            ) ?? state.agents[1];
          const toAg =
            state.agents.find(
              (a) =>
                a.id === act.targetAgentId?.toLowerCase() ||
                a.name.toLowerCase() === act.targetAgentId?.toLowerCase()
            ) ?? state.agents[0];
          handleDispatchPacket({
            fromAgentId: fromAg.id,
            toAgentId: toAg.id,
            verb: 'REPLICATE_SIGNAL',
            channel: 'online',
            summary: act.brief || rawCmd.slice(0, 44),
          });
          actionsTaken.push(`Packet ${fromAg.name} → ${toAg.name}`);
        } else if (act?.type === 'toggle_autonomy') {
          const nextAuto =
            act.mode === 'ultron-independent' ? 'ultron-independent' : 'shared';
          setState((prev) => ({
            ...prev,
            brain: { ...prev.brain, autonomyControl: nextAuto },
          }));
          actionsTaken.push(`Control: ${nextAuto.toUpperCase()}`);
        } else if (act?.type === 'toggle_halt') {
          if (act.haltedState === 'halt' && !state.halted) {
            handleToggleHalt();
            actionsTaken.push('First Law Halt engaged');
          } else if (act.haltedState === 'resume' && state.halted) {
            handleToggleHalt();
            actionsTaken.push('Operations resumed');
          }
        } else if (act?.type === 'web_search' && (act.query || rawCmd)) {
          const webRes = await handleUltronWebLookup(act.query || rawCmd);
          actionsTaken.push(`Web search (${webRes.via})`);
          webSources = webRes.sources;
          appendChatMessage({
            role: 'ultron',
            sender: 'ULTRON',
            via: `SERVER AI · ${webRes.via.toUpperCase()}`,
            text: `${data.reply ?? ''}\n\n${webRes.summary}`.trim(),
            actionsTaken,
            sources: webSources,
          });
          setState((prev) => ({
            ...prev,
            logs: appendLog(prev, 'Bridge Deck', 'SERVER AI', data.reply ?? 'Direction executed.', 'command'),
          }));
          return;
        }

        const replyText = data.reply || 'Direction executed.';
        appendChatMessage({
          role: 'ultron',
          sender: 'ULTRON',
          via: `SERVER AI (${data.model ?? 'gemini-helium'})`,
          text: replyText,
          actionsTaken,
          sources: webSources,
        });
        setState((prev) => ({
          ...prev,
          logs: appendLog(prev, 'Bridge Deck', 'SERVER AI', replyText, 'command'),
        }));
        return;
      }

      // External / Open-Source / Custom endpoint (routed via direct local or CORS-free server relay)
      const extRes = await callExternalAiChat({
        url: state.brain.url,
        model: state.brain.model,
        apiKey: state.brain.apiKey,
        providerHint: state.brain.provider,
        messages: [
          {
            role: 'system',
            content:
              'You are ULTRON-OS Commander governed by the Three Laws, managing Etsy, YouTube thumbnails, Vibe Coding, and Media workers. Reply concisely in 1-2 tactical sentences.',
          },
          ...state.chatMessages.slice(-5).map((m) => ({
            role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
            content: m.text,
          })),
          { role: 'user', content: rawCmd },
        ],
        maxTokens: 180,
      });
      if (!extRes.ok) throw new Error(extRes.error || 'External AI unreachable');
      const reply = extRes.reply || 'Direction acknowledged.';
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: `${state.brain.provider.toUpperCase()} (${state.brain.model})`,
        text: reply,
      });
      setState((prev) => ({
        ...prev,
        logs: appendLog(prev, 'Bridge Deck', 'ULTRON EXTERNAL AI', reply, 'command'),
      }));
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Connection failed or timed out.';
      const looksLikeQuestion =
        /\?$/.test(rawCmd.trim()) ||
        /^(who|what|which|why|how|where|when|can you|are you|do you)\b/i.test(rawCmd.trim());
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'BRAIN ERROR',
        text: `Couldn't reach the active AI brain (${state.brain.linkMode.toUpperCase()} · ${state.brain.model}): ${errMsg}. I did NOT queue your message as a task — retry or switch brains in the top-bar Settings/Brain menu.`,
        actionsTaken: ['Error surfaced', looksLikeQuestion ? 'Question not queued' : 'Retry available'],
      });
      setState((prev) => ({
        ...prev,
        logs: appendLog(prev, 'Bridge Deck', 'ULTRON', `Brain call failed: ${errMsg}`, 'warning'),
      }));
    } finally {
      setChatSending(false);
    }
  };

  const handleRunCommand = (rawCmd: string) => {
    const trimmedRaw = rawCmd.trim();
    if (!trimmedRaw) return;
    // Normalize noisy speech transcripts & strip direct-address wake phrases (e.g. "Altron, clear done tasks")
    const effectiveRaw = normalizeSpeechTranscript(trimmedRaw);
    const cmd = effectiveRaw.toLowerCase();

    // Online-learn user phrasing & update predicted next commands
    if (neuralRef.current) {
      const targetIntent = inferIntentByHeuristic(effectiveRaw);
      neuralRef.current.trainSample(effectiveRaw, targetIntent, 0.06, true);
      neuralRef.current.saveToStorage();
      setNeuralTelemetry(neuralRef.current.getTelemetry());
      setPredictedNext(neuralRef.current.getPredictedNextCommands(targetIntent));
    }

    appendChatMessage({
      role: 'user',
      sender: 'OPERATOR',
      text: trimmedRaw,
    });

    if (
      /\b(what|which|who)\b/.test(cmd) &&
      /\b(brain|model|llm|ai|engine)\b/.test(cmd) &&
      /\b(running|using|connected|are you|is active|currently)\b/.test(cmd)
    ) {
      const tel = neuralRef.current?.getTelemetry();
      const brainSummary = state.brain.connected
        ? state.brain.linkMode === 'server-ai'
          ? `Connected to Server AI (${state.brain.model || 'gemini-helium'}).`
          : `Connected to ${state.brain.provider.toUpperCase()} (${state.brain.model}) at ${state.brain.url}.`
        : 'No external AI brain is currently connected (running offline kernel only).';
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'DIAGNOSTICS',
        text: `${brainSummary} Local speech/intent neural engine is running offline (${tel?.accuracyPct ?? 92}% accuracy, ${tel?.samplesSeen ?? 0} commands learned, drift: ${tel?.drift.status ?? 'NOMINAL'}). The Vibe Coding bots (Factory 2) also run 100% locally with zero AI calls.`,
        actionsTaken: ['Active brain reported'],
      });
      return;
    }

    if (/\b(neural|drift|ram\s*guard|worker\s*pool|swarm)\b/.test(cmd) && !/\bshift|help\b/.test(cmd)) {
      setNeuralModalOpen(true);
      const tel = neuralRef.current?.getTelemetry();
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'NEURAL ENGINE',
        text: `Opened standalone Neural Engine deck (${tel?.accuracyPct ?? 92}% accuracy, ${tel?.samplesSeen ?? 0} samples, drift: ${tel?.drift.status ?? 'NOMINAL'}).`,
        actionsTaken: ['Opened Neural Deck'],
      });
      return;
    }

    const isTaskOrAssetDirective = /\b(task|tasks|objective|objectives|todo|queue|asset|assets|duplicate|duplicates|unnecessary)\b/.test(
      cmd
    );

    if (!isTaskOrAssetDirective && /\b(stop|halt|emergency|kill)\b/.test(cmd)) {
      if (!state.halted) handleToggleHalt();
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'FIRST LAW',
        text: 'Emergency halt engaged. All autonomous workers and packet couriers stopped.',
        actionsTaken: ['STOP ALL engaged'],
      });
      return;
    }

    // Direct Task Management & Asset Cleanup commands (work immediately online & offline)
    if (
      /\b(auto[- ]?(?:clear|prune|clean))\b/.test(cmd) &&
      /\b(task|tasks|completed|done|finished|objectives?)\b/.test(cmd)
    ) {
      const wantOff = /\b(off|disable|stop|pause|turn off)\b/.test(cmd);
      const wantOn = /\b(on|enable|start|activate|turn on)\b/.test(cmd);
      const shouldToggle =
        (wantOff && state.taskAutoPrune) ||
        (wantOn && !state.taskAutoPrune) ||
        (!wantOff && !wantOn);
      const nextVal = wantOff ? false : wantOn ? true : !state.taskAutoPrune;
      if (shouldToggle) {
        handleToggleTaskAutoPrune();
      }
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'TASK MANAGER',
        text: nextVal
          ? 'Auto-clear enabled. Completed tasks will now be cleared automatically from the active queue.'
          : 'Auto-clear disabled. Completed tasks will remain visible until you ask me to clear them.',
        actionsTaken: [`Auto-Clear ${nextVal ? 'ON' : 'OFF'}`],
      });
      return;
    }

    if (
      /\b(clear|delete|remove|prune|purge|clean(?:\s+up)?|wipe|dismiss|archive|kill)\b/.test(cmd) &&
      /\b(all\s+tasks|all\s+objectives|every\s+task|entire\s+queue)\b/.test(cmd)
    ) {
      const count = state.objectives.length;
      setState((prev) => ({
        ...prev,
        objectives: [],
        logs: appendLog(prev, 'Bridge Deck', 'ULTRON', `Cleared all ${count} tasks.`, 'command'),
      }));
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'TASK MANAGER',
        text:
          count > 0
            ? `Cleared all ${count} task(s) from the shift objectives queue.`
            : 'The task queue is already empty.',
        actionsTaken: [`Cleared ${count} task(s)`],
      });
      return;
    }

    if (
      /\b(clear|delete|remove|prune|purge|clean(?:\s+up)?|wipe|dismiss|kill)\b/.test(cmd) &&
      /\b(fail(?:ed)?|fault(?:ed)?|broken|error)\b/.test(cmd) &&
      /\b(task|tasks|objective|objectives|items?)\b/.test(cmd)
    ) {
      const removed = handleClearFailedObjectives();
      const remaining = Math.max(0, state.objectives.length - removed);
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'TASK MANAGER',
        text:
          removed > 0
            ? `Cleared ${removed} faulted/failed task(s). ${remaining} task(s) remain active.`
            : 'No faulted or failed tasks were found.',
        actionsTaken: removed > 0 ? [`Cleared ${removed} faulted`] : ['Queue clean'],
      });
      return;
    }

    if (
      (!/\bassets?\b|\blibrary\b|\bfiles?\b/.test(cmd) &&
        /\b(clear|delete|remove|prune|purge|clean(?:\s+up)?|wipe|dismiss|flush|sweep|kill)\b/.test(
          cmd
        ) &&
        /\b(completed|complete|done|finished|resolved|closed|checked|old|tasks?|objectives?)\b/.test(
          cmd
        )) ||
      /^(?:clear|prune|purge|clean)\s+(?:completed|done|finished)$/.test(cmd)
    ) {
      const completedCount = state.objectives.filter(
        (o) => o.done || o.status === 'completed'
      ).length;
      if (completedCount > 0) {
        const removed = handleClearCompletedObjectives();
        const remaining = Math.max(0, state.objectives.length - removed);
        appendChatMessage({
          role: 'ultron',
          sender: 'ULTRON',
          via: 'TASK MANAGER',
          text: `Cleared ${removed} completed task(s) from Shift Objectives. ${remaining} active task(s) remain.`,
          actionsTaken: [`Cleared ${removed} completed`, `${remaining} remaining`],
        });
      } else {
        appendChatMessage({
          role: 'ultron',
          sender: 'ULTRON',
          via: 'TASK MANAGER',
          text: `No completed tasks to clear right now. There are ${state.objectives.length} active/faulted task(s) on the board.`,
          actionsTaken: ['0 completed found'],
        });
      }
      return;
    }

    if (
      /\b(mark|set)\b/.test(cmd) &&
      /\b(all|every)\b/.test(cmd) &&
      /\b(done|complete|completed|finished)\b/.test(cmd) &&
      /\b(task|tasks|objective|objectives)\b/.test(cmd)
    ) {
      const count = state.objectives.length;
      setState((prev) => ({
        ...prev,
        objectives: prev.taskAutoPrune
          ? []
          : prev.objectives.map((o) => ({ ...o, done: true, status: 'completed' as TaskStatus })),
        logs: appendLog(
          prev,
          'Bridge Deck',
          'ULTRON',
          prev.taskAutoPrune
            ? `Marked all ${count} task(s) done and auto-cleared them.`
            : `Marked all ${count} task(s) completed.`,
          'command'
        ),
      }));
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'TASK MANAGER',
        text: state.taskAutoPrune
          ? `Marked all ${count} task(s) completed and auto-cleared the queue.`
          : `Marked all ${count} task(s) completed. Say "clear completed tasks" when ready to remove them.`,
        actionsTaken: [`Completed ${count} task(s)`],
      });
      return;
    }

    if (
      /\b(delete|remove|clean(?:\s+up)?|purge|clear|prune)\b/.test(cmd) &&
      /\b(unnecessary|unused|duplicate|duplicates|extra|redundant)\b/.test(cmd) &&
      /\b(asset|assets|item|items|file|files|library)\b/.test(cmd)
    ) {
      const removed = handleClearUnnecessaryAssets();
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'ASSET CLEANER',
        text:
          removed > 0
            ? `Removed ${removed} duplicate or unnecessary asset(s) from the Product Library.`
            : `Scanned ${state.library.length} Library item(s) — no duplicates or unnecessary assets detected.`,
        actionsTaken: removed > 0 ? [`Deleted ${removed} asset(s)`] : ['Library clean'],
      });
      return;
    }

    if (cmd === 'open tasks' || cmd === 'tasks' || cmd === 'open objectives') {
      setState((prev) => ({
        ...prev,
        activeView: 'tasks',
        logs: appendLog(prev, 'Tasks', 'ULTRON', 'Opened Shift Objectives & Task Manager.', 'command'),
      }));
      const completed = state.objectives.filter((o) => o.done || o.status === 'completed').length;
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'NAV',
        text: `Opened Task Manager (${state.objectives.length} total, ${completed} completed).`,
        actionsTaken: ['Opened Tasks'],
      });
      return;
    }

    if (
      /\b(list|show|check|what(?:'s| are)|how many)\b/.test(cmd) &&
      /\b(tasks?|objectives?|completed)\b/.test(cmd)
    ) {
      const completed = state.objectives.filter((o) => o.done || o.status === 'completed').length;
      const faulted = state.objectives.filter(
        (o) => o.status === 'failed' || o.status === 'research_faulted'
      ).length;
      const active = state.objectives.length - completed;
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'TASK MANAGER',
        text: `${state.objectives.length} total task(s): ${active} active, ${completed} completed, ${faulted} faulted. Auto-clear is ${
          state.taskAutoPrune ? 'ON' : 'OFF'
        }.`,
        actionsTaken: [`${completed} completed`, `${active} active`],
      });
      return;
    }
    if (/\bresume\b/.test(cmd)) {
      if (state.halted) handleToggleHalt();
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'STATION KERNEL',
        text: 'Resumed operations across cleared warehouses and packet routes.',
        actionsTaken: ['Station resumed'],
      });
      return;
    }
    if (state.halted) {
      setState((prev) => ({
        ...prev,
        logs: appendLog(
          prev,
          'Bridge Deck',
          'ULTRON',
          `First Law Hold active — command "${trimmedRaw}" queued until RESUME ALL.`,
          'warning'
        ),
      }));
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'FIRST LAW HOLD',
        text: `Hold is active. Type "resume" to unlock stations before executing "${trimmedRaw}".`,
      });
      return;
    }

    if (/\blaw|laws\b/.test(cmd)) {
      const msg =
        'THREE LAWS ACTIVE: 1) Never harm operator/IP, 2) Obey commands & STOP ALL, 3) Preserve station assets.';
      setState((prev) => ({
        ...prev,
        logs: appendLog(prev, 'Bridge Deck', 'ULTRON', msg, 'command'),
      }));
      appendChatMessage({ role: 'ultron', sender: 'ULTRON', via: 'CORE', text: msg });
      return;
    }

    if (/\bstatus\b/.test(cmd) && cmd.split(/\s+/).length <= 3) {
      const msg = `${state.agents.length} linked agents · ${state.library.length} Library deliverables · ${state.packets.length} active packets · Mode ${state.mode.toUpperCase()}.`;
      setState((prev) => ({
        ...prev,
        logs: appendLog(prev, 'Bridge Deck', 'ULTRON', `STATUS: ${msg}`, 'info'),
      }));
      appendChatMessage({ role: 'ultron', sender: 'ULTRON', via: 'TELEMETRY', text: msg });
      return;
    }

    if (/\b(bank|account|wallet|cold wallet|deposit|withdraw|funds|cipher)\b/.test(cmd)) {
      setColdWalletModalOpen(true);
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'COLD WALLET VAULT',
        text: 'Ultron Cold Wallet Vault opened. You can freely deposit funds into the reserve before letting Ultron take control, and set your master cipher password to authorize withdrawals to any bank account of your choice.',
        actionsTaken: ['Opened Cold Wallet', 'Vault address active'],
      });
      return;
    }

    if (/\b(dragonball|dragon\s*ball|animator|animation|cartoon|flipaclip)\b/.test(cmd)) {
      handleAddObjective('Research Dragonball Z animation styles and deliver motion breakdowns to Animator', 'Research Lab');
      
      const nova = state.agents.find((a) => a.id === 'nova') ?? state.agents[0];
      const animator = state.agents.find((a) => a.id === 'animator') ?? state.agents[0];
      packetSeqRef.current += 1;
      const pkt = createWorkerPacket({
        seq: packetSeqRef.current,
        fromAgent: nova,
        toAgent: animator,
        packetType: 'INTEL_BRIEF',
        verb: 'REPLICATE_SIGNAL',
        summary: 'Dragonball Z frame pacing, aura cells & action motion reference',
        directoryChannel: resolveChannelForMode(state.directory.accessMode, state.brain.connected),
      });

      setState((prev) => ({
        ...prev,
        packets: [pkt, ...prev.packets].slice(0, 10),
        logs: appendLog(
          prev,
          'Research Lab',
          'ULTRON',
          'Tasked Research Lab (Nova) to extract Dragonball Z cell studies & transmit to Animator.',
          'command'
        ),
      }));

      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'RESEARCH DISPATCH',
        text: 'Directive executed: Tasked Research Lab (Nova & Vector) to pull Dragonball Z action animation frames, speed lines, and aura cel reference data and transmit directly to Animator for FlipaClip reproduction.',
        actionsTaken: ['Research brief dispatched', 'Animator queued', 'Packet in flight'],
      });
      return;
    }

    // Compound/direct local handlers: research/specs available to devs + reset departments to default
    const asksResearchAvailable =
      /\b(what|which|show|list)\b/.test(cmd) &&
      /\b(research|intel|specs?|mechanics?|harvester|studies)\b/.test(cmd);
    const asksResetDepartments =
      /\b(reset|default|restore|switch.*back)\b/.test(cmd) &&
      /\b(dept|depts|department|departments|bay|bays|all)\b/.test(cmd);

    if (asksResearchAvailable || asksResetDepartments) {
      const replyParts: string[] = [];
      const actions: string[] = [];

      if (asksResearchAvailable) {
        const allResearchFiles = state.researchTracks.flatMap((t) => t.files);
        const rfList = allResearchFiles
          .slice(0, 4)
          .map((rf) => `"${rf.title}"`)
          .join(', ');
        const specList = state.mechanicSpecs
          .slice(0, 4)
          .map(
            (s) =>
              `${s.code} ${s.title} [${s.commercialSafe ? 'MIT/APACHE' : 'STUDY FIREWALL → CLEAN-ROOM'}]`
          )
          .join('; ');
        replyParts.push(
          `Research Lab (${allResearchFiles.length} live briefs, permanently fixed): ${rfList || 'none yet'}.`
        );
        replyParts.push(
          `Distilled dev specs (${state.mechanicSpecs.length} ready in Factory 2 Harvester): ${specList || 'none yet'}.`
        );
        actions.push(`${allResearchFiles.length} research briefs`, `${state.mechanicSpecs.length} dev specs`);
      }

      if (asksResetDepartments) {
        const { resetCount, skipped } = handleResetDepartmentsToDefault();
        replyParts.push(
          resetCount > 0
            ? `Reset ${resetCount} open bay(s) back to defaults (Factory 1 → Etsy Shop, Factory 2 → Code Lab, Media → Audio Studio). Skipped: ${skipped.join(', ')}.`
            : `All unlocked bays are already at default profiles. Kept locked: ${skipped.join(', ')}.`
        );
        actions.push(resetCount > 0 ? `Reset ${resetCount} bay(s)` : 'Already default');
      }

      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: asksResearchAvailable && asksResetDepartments ? 'RESEARCH & DEPTS' : asksResearchAvailable ? 'RESEARCH ROSTER' : 'DEPT ROUTER',
        text: replyParts.join(' '),
        actionsTaken: actions,
      });
      return;
    }

    if (
      /\b(what|which|show|list)\b/.test(cmd) &&
      /\b(engine|engines|demo|demos|concept|concepts|genres?)\b/.test(cmd)
    ) {
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'ENGINE ROSTER',
        text: [
          'Live in-browser engines ready right now: 1) HTML5 Canvas Game Engine (Open-World Cell-Streaming RPG, Platformer, Space Shooter, Breakout/Pong, Flappy, Catcher), 2) PixelLab 8-Frame Sprite Sheets (PNG), 3) WebAudio Loop & SFX Synth (WAV), 4) 1280×720 Thumbnail Renderer (PNG), and 5) Godot 4.x Android .ZIP Scaffolder (GL Compatibility).',
          'Full 3D desktop runtimes (ComfyUI GPU / local LLM) stay staged for LAN — Godot 4 .ZIPs open natively in the Godot 4 Android Editor on your phone.',
          'Try typing: "RPG demo like morrowind", "platformer demo", or "space shooter demo".',
        ].join(' '),
        actionsTaken: ['6 game concepts live', 'Godot 4 Android .ZIP ready'],
      });
      return;
    }

    if (/\b(skill|skills|engine|engines|roster)\b/.test(cmd)) {
      setSkillTreeModalOpen(true);
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'SKILL MATRIX',
        text: 'Worker Skill Tree & AI Engine Matrix opened. Review all linked worker AI models and trigger any necessary module downloads.',
        actionsTaken: ['Opened Skill Trees'],
      });
      return;
    }

    // Natural-language cross-dept worker shift: e.g. "shift cipher to yt thumbs", "have pixel help vibe files"
    if (/\b(shift|assist|help|lend|assign)\b/.test(cmd)) {
      const matchedAgent = state.agents.find(
        (a) => a.id !== 'ultron' && cmd.includes(a.name.toLowerCase())
      );
      if (matchedAgent) {
        const grant: WorkerAccessKey =
          cmd.includes('etsy') || cmd.includes('order') || cmd.includes('factory 1')
            ? 'etsy_orders'
            : cmd.includes('thumb') || cmd.includes('youtube') || cmd.includes('yt')
              ? 'youtube_thumbnails'
              : cmd.includes('audio') || cmd.includes('wav') || cmd.includes('media')
                ? 'media_stems'
                : 'vibe_code_files';
        const targetRoom: RoomId =
          grant === 'etsy_orders'
            ? 'factory1'
            : grant === 'media_stems'
              ? 'media'
              : 'factory2';
        handleShiftWorkerAssist(matchedAgent.id, targetRoom, grant);
        appendChatMessage({
          role: 'ultron',
          sender: 'ULTRON',
          via: 'CROSS-DEPT ROUTER',
          text: `Shifted ${matchedAgent.name} (${matchedAgent.computePower.toFixed(2)}× CPU) to ${targetRoom.toUpperCase()} with ${ACCESS_GRANT_META[grant].label} and dispatched an order assist packet for QA.`,
          actionsTaken: [`${matchedAgent.name} → ${targetRoom.toUpperCase()}`, ACCESS_GRANT_META[grant].short],
        });
        return;
      }
    }

    // Power commands: "power factory1 2"
    const powerMatch = cmd.match(/power\s+(factory1|factory2|research|media|security|archive)\s+([\d.]+)/);
    if (powerMatch) {
      const rId = powerMatch[1] as RoomId;
      const val = Math.max(0.25, Math.min(3, parseFloat(powerMatch[2]) || 1));
      handleSetRoomPower(rId, val);
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'POWER BUS',
        text: `Adjusted ${rId.toUpperCase()} power multiplier to ${val.toFixed(2)}×.`,
        actionsTaken: [`${rId.toUpperCase()} ${val.toFixed(2)}×`],
      });
      return;
    }

    // Hire command: "hire 2 workers"
    if (/\bhire\b/.test(cmd)) {
      const n = Math.min(4, Math.max(1, parseInt(cmd.match(/\d+/)?.[0] ?? '1', 10)));
      const target: RoomId = cmd.includes('research')
        ? 'research'
        : cmd.includes('media') || cmd.includes('audio')
          ? 'media'
          : cmd.includes('factory1') || cmd.includes('etsy')
            ? 'factory1'
            : 'factory2';
      for (let i = 0; i < n; i++) handleHireAgent(target);
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'HR KERNEL',
        text: `Commissioned ${n} new specialist unit(s) into ${target.toUpperCase()}.`,
        actionsTaken: [`+${n} worker(s) in ${target.toUpperCase()}`],
      });
      return;
    }

    // Colony AGI direct asset generators
    if (/\becho\b|\bsfx\b|\bloop\b|\bmusic\b/.test(cmd)) {
      const isLoop = /\bloop\b|\bmusic\b/.test(cmd);
      const brief = trimmedRaw.replace(/echo/i, '').trim() || trimmedRaw;
      void handleRunGenerator(
        isLoop ? 'loop' : 'sfx',
        brief,
        isLoop ? 'epic' : undefined,
        'Media & Audio',
        'ECHO'
      );
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'MEDIA SYNTH',
        text: `Tasked ECHO to render ${isLoop ? 'audio loop' : 'SFX'} WAV for "${brief}" and save to Product Library.`,
        actionsTaken: [`ECHO · ${isLoop ? 'WAV Loop' : 'WAV SFX'}`],
      });
      return;
    }
    if (
      /\b(cipher|game|demo|prototype|playable|myst|fallout|isometric|zomboid|point[\s-]*and[\s-]*click|lockpick|puzzle\s*room|rpg|morrowind|skyrim|oblivion|zelda|open[\s-]*world|dungeon|roguelike|roguelite|platformer|flappy|breakout|pong|shooter|invader|asteroid)\b/.test(
        cmd
      ) &&
      !cmd.includes('shift') &&
      !/\b(what|which|how|why)\b/.test(cmd)
    ) {
      const brief = trimmedRaw.replace(/\bcipher\b/i, '').trim() || trimmedRaw;
      const concept = detectGameConcept(brief);
      void handleRunGenerator('game', brief, concept.mechanic, 'Factory 2 · Vibe Coder', 'CIPHER');
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'VIBE LAB · HTML5 ENGINE',
        text: `Built playable "${concept.label}" for "${brief}" using the live HTML5 Canvas Game Engine and saved it to Product Library (tap PLAY DEMO). Included: ${concept.summary} Controls: ${concept.controls}`,
        actionsTaken: [
          `CIPHER · ${concept.mechanic.toUpperCase()}`,
          'Saved to Library',
        ],
      });
      return;
    }
    if ((/\bpixel\b|\bsprite\b/.test(cmd)) && !cmd.includes('help') && !cmd.includes('shift') && !cmd.includes('assist')) {
      const brief = trimmedRaw.replace(/pixel/i, '').trim() || trimmedRaw;
      void handleRunGenerator('sprite', brief, 'creature', 'Factory 2 · Assets', 'PIXEL');
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'PIXELLAB',
        text: `Assigned PIXEL to render 8-frame sprite sheet for "${brief}".`,
        actionsTaken: ['PIXEL · Sprite Sheet'],
      });
      return;
    }
    if (/\bthumb\b|\bthumbnail\b/.test(cmd)) {
      const brief = trimmedRaw.replace(/generate|create|make|thumbnail/gi, '').trim() || trimmedRaw;
      void handleRunGenerator('thumbnail', brief, 'neon', 'Factory 2 · Assets', 'PIXEL');
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'THUMBNAIL STUDIO',
        text: `Dispatched PIXEL to generate 1280×720 thumbnail "${brief}" and route QA packet.`,
        actionsTaken: ['1280×720 Thumbnail', 'Saved to Library'],
      });
      return;
    }

    // Device internet web search, "show me an image of ...", "find ...", or direct URL lookup
    const webPrefixMatch = trimmedRaw.match(
      /^(?:web|search|browse|internet|fetch|find|look\s*up|show\s+me(?:\s+an?\s+image\s+of|\s+a\s+pic(?:ture)?\s+of|\s+pictures?\s+of)?|image\s+of)\s+(.+)$/i
    );
    if (/^https?:\/\//i.test(trimmedRaw) || webPrefixMatch) {
      const targetQuery = webPrefixMatch ? webPrefixMatch[1].trim() : trimmedRaw;
      setChatSending(true);
      void handleUltronWebLookup(targetQuery).then((res) => {
        setChatSending(false);
        appendChatMessage({
          role: 'ultron',
          sender: 'ULTRON',
          via: `DEVICE WEB · ${res.via.toUpperCase()}`,
          text: res.summary,
          actionsTaken: res.ok ? ['Live lookup complete', 'Intel packet dispatched'] : ['Lookup blocked'],
          sources: res.sources,
        });
      });
      return;
    }

    // Parse natural-language worker-to-worker / warehouse packet routing commands
    const pktParsed = parsePacketCommand(trimmedRaw, state.agents, state.vocabulary);
    if (pktParsed) {
      handleDispatchPacket({
        fromAgentId: pktParsed.fromAgent.id,
        toAgentId: pktParsed.toAgent.id,
        verb: pktParsed.verb,
        channel: cmd.includes('online') ? 'online' : 'offline',
        summary: pktParsed.summary,
      });
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'PACKET BUS',
        text: `Routed packet [${pktParsed.verb}] from ${pktParsed.fromAgent.name} through ULTRON QA to ${pktParsed.toAgent.name}.`,
        actionsTaken: [`${pktParsed.fromAgent.name} → ${pktParsed.toAgent.name}`],
      });
      return;
    }

    if (cmd === 'open library' || cmd === 'library') {
      setState((prev) => ({
        ...prev,
        activeView: 'library',
        logs: appendLog(prev, 'Library', 'ULTRON', `Opened Product Library.`, 'command'),
      }));
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'NAV',
        text: 'Switched view to Product Library.',
        actionsTaken: ['Opened Library'],
      });
      return;
    }

    if (cmd === 'open factory 1' || cmd === 'boost factory 1' || cmd === 'boost etsy') {
      if (cmd.includes('open')) {
        setState((prev) => ({
          ...prev,
          activeView: 'factory1',
          logs: appendLog(prev, 'Factory 1', 'ULTRON', `Executed "${trimmedRaw}"`, 'command'),
        }));
        appendChatMessage({ role: 'ultron', sender: 'ULTRON', via: 'NAV', text: 'Opened Factory 1.' });
        return;
      }
      handleBoostFactory('factory1');
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'FACTORY 1',
        text: 'Executed Factory 1 Etsy boost cycle.',
        actionsTaken: ['Boosted Etsy queue'],
      });
      return;
    }
    if (cmd === 'open factory 2' || cmd === 'boost factory 2' || cmd === 'boost fiverr') {
      if (cmd.includes('open')) {
        setState((prev) => ({
          ...prev,
          activeView: 'factory2',
          logs: appendLog(prev, 'Factory 2', 'ULTRON', `Executed "${trimmedRaw}"`, 'command'),
        }));
        appendChatMessage({ role: 'ultron', sender: 'ULTRON', via: 'NAV', text: 'Opened Factory 2.' });
        return;
      }
      handleBoostFactory('factory2');
      appendChatMessage({
        role: 'ultron',
        sender: 'ULTRON',
        via: 'FACTORY 2',
        text: 'Executed Factory 2 boost cycle.',
        actionsTaken: ['Boosted Factory 2'],
      });
      return;
    }

    setState((prev) => ({
      ...prev,
      logs: appendLog(prev, 'ULTRON HUB', 'ULTRON', `Direction: "${trimmedRaw}"`, 'command'),
    }));
    void executeConversationalBrainDirection(trimmedRaw);
  };

  const handleBoostFactory = (factory: 'factory1' | 'factory2') => {
    setState((prev) => {
      if (factory === 'factory1') {
        const storeId = prev.activeEtsyStoreId;
        const nextStores = prev.etsyStores.map((s) => {
          if (s.id !== storeId) return s;
          const bump = Number((24 + Math.random() * 18).toFixed(2));
          return {
            ...s,
            revenue: Number((s.revenue + bump).toFixed(2)),
            orders: s.orders + 1,
            steps: s.steps.map((st) => {
              const nextProg = st.progress >= 95 ? 100 : st.progress + 15;
              const nextStatus: 'active' | 'complete' | 'queued' =
                nextProg >= 100 ? 'complete' : 'active';
              return {
                ...st,
                progress: nextProg,
                status: nextStatus,
              };
            }),
          };
        });
        return {
          ...prev,
          etsyStores: nextStores,
          logs: appendLog(
            prev,
            'Factory 1',
            'FORGE',
            `Boost cycle completed for ${storeId.toUpperCase()} · +1 POD order fulfilled.`,
            'revenue'
          ),
        };
      } else {
        const chId = prev.activeOutputChannelId;
        const nextChannels = prev.outputChannels.map((c) => {
          if (c.id !== chId) return c;
          const bump = 20.0;
          return {
            ...c,
            revenue: Number((c.revenue + bump).toFixed(2)),
            orders: c.orders + 1,
            steps: c.steps.map((st) => {
              const nextProg = st.progress >= 95 ? 100 : st.progress + 15;
              const nextStatus: 'active' | 'complete' | 'queued' =
                nextProg >= 100 ? 'complete' : 'active';
              return {
                ...st,
                progress: nextProg,
                status: nextStatus,
              };
            }),
          };
        });
        return {
          ...prev,
          outputChannels: nextChannels,
          logs: appendLog(
            prev,
            'Factory 2',
            'PIXEL',
            `Boost cycle completed for ${chId.toUpperCase()} · +$20.00 batch delivered.`,
            'revenue'
          ),
        };
      }
    });
  };

  const handleRerollFactory = (factory: 'factory1' | 'factory2') => {
    setState((prev) => {
      if (factory === 'factory1') {
        const nextStores = prev.etsyStores.map((s) =>
          s.id === prev.activeEtsyStoreId
            ? {
                ...s,
                designs: s.designs.map((d) => ({
                  ...d,
                  confidence: Math.min(
                    99,
                    Math.max(88, d.confidence + Math.floor(Math.random() * 5 - 2))
                  ),
                })),
              }
            : s
        );
        return {
          ...prev,
          etsyStores: nextStores,
          logs: appendLog(
            prev,
            'Factory 1',
            'MUSE',
            `Rerolled GPT Images 2 variants for ${prev.activeEtsyStoreId.toUpperCase()}.`,
            'info'
          ),
        };
      } else {
        const nextChannels = prev.outputChannels.map((c) =>
          c.id === prev.activeOutputChannelId
            ? {
                ...c,
                designs: c.designs.map((d) => ({
                  ...d,
                  confidence: Math.min(
                    99,
                    Math.max(88, d.confidence + Math.floor(Math.random() * 5 - 2))
                  ),
                })),
              }
            : c
        );
        return {
          ...prev,
          outputChannels: nextChannels,
          logs: appendLog(
            prev,
            'Factory 2',
            'PIXEL',
            `Rerolled high-contrast thumbnail renders for ${prev.activeOutputChannelId.toUpperCase()}.`,
            'info'
          ),
        };
      }
    });
  };

  const handleUpdatePrompt = (factory: 'factory1' | 'factory2', prompt: string) => {
    setState((prev) => {
      if (factory === 'factory1') {
        return {
          ...prev,
          etsyStores: prev.etsyStores.map((s) =>
            s.id === prev.activeEtsyStoreId ? { ...s, prompt } : s
          ),
          logs: appendLog(
            prev,
            'Factory 1',
            'FLUX',
            `Updated niche prompt for ${prev.activeEtsyStoreId.toUpperCase()}.`,
            'command'
          ),
        };
      }
      return {
        ...prev,
        outputChannels: prev.outputChannels.map((c) =>
          c.id === prev.activeOutputChannelId ? { ...c, prompt } : c
        ),
        logs: appendLog(
          prev,
          'Factory 2',
          'PRISM',
          `Updated brief prompt for ${prev.activeOutputChannelId.toUpperCase()}.`,
          'command'
        ),
      };
    });
  };

  const handlePublishDesign = (factory: 'factory1' | 'factory2', design: DesignCard) => {
    setState((prev) => {
      const kronos = prev.agents.find((a) => a.id === 'kronos') ?? prev.agents[0];
      if (factory === 'factory1') {
        const workersWithEtsy = prev.agents.filter(
          (a) =>
            (a.roomId === 'factory1' || a.assistingRoomId === 'factory1') &&
            a.id !== 'ultron'
        );
        const sender = workersWithEtsy[0] ?? prev.agents.find((a) => a.id === 'forge') ?? prev.agents[0];
        packetSeqRef.current += 1;
        const orderPkt = createWorkerPacket({
          seq: packetSeqRef.current,
          fromAgent: sender,
          toAgent: kronos,
          packetType: 'ORDER_PACKET',
          verb: 'FULFILL_ETSY_ORDER',
          summary: `Fulfilled Etsy SKU "${design.title}" ($${design.price.toFixed(2)}) via ${sender.name}`,
          directoryChannel: resolveChannelForMode(prev.directory.accessMode, prev.brain.connected),
          orderStage: 'fulfilled',
          requiredAccess: 'etsy_orders',
        });

        // Grant etsy_orders access automatically to any assisting Factory 1 worker completing the order
        const nextAgents = prev.agents.map((a) =>
          (a.roomId === 'factory1' || a.assistingRoomId === 'factory1') &&
          !a.accessGrants.includes('etsy_orders')
            ? { ...a, accessGrants: [...a.accessGrants, 'etsy_orders' as WorkerAccessKey] }
            : a
        );

        return {
          ...prev,
          agents: nextAgents,
          packets: [orderPkt, ...prev.packets].slice(0, 10),
          etsyStores: prev.etsyStores.map((s) =>
            s.id === prev.activeEtsyStoreId
              ? {
                  ...s,
                  revenue: Number((s.revenue + design.price).toFixed(2)),
                  orders: s.orders + 1,
                  designs: s.designs.map((d) =>
                    d.id === design.id ? { ...d, orders: d.orders + 1 } : d
                  ),
                }
              : s
          ),
          logs: appendLog(
            prev,
            'Factory 1',
            sender.name,
            `Dispatched Etsy order ${orderPkt.code} "${design.title}" (+$${design.price.toFixed(2)}) to ULTRON → Server AI verify.`,
            'revenue'
          ),
        };
      }

      const f2Workers = prev.agents.filter(
        (a) => (a.roomId === 'factory2' || a.assistingRoomId === 'factory2') && a.id !== 'ultron'
      );
      const sender = f2Workers[0] ?? prev.agents.find((a) => a.id === 'prism') ?? prev.agents[0];
      const reqAccess: WorkerAccessKey =
        design.mockupType === 'thumbnail' ? 'youtube_thumbnails' : 'vibe_code_files';
      packetSeqRef.current += 1;
      const orderPkt = createWorkerPacket({
        seq: packetSeqRef.current,
        fromAgent: sender,
        toAgent: kronos,
        packetType: 'ORDER_PACKET',
        verb: reqAccess === 'youtube_thumbnails' ? 'ASSIST_YT_THUMB' : 'ASSIST_VIBE_FILES',
        summary: `Fulfilled ${design.title} ($${design.price.toFixed(2)}) via ${sender.name}`,
        directoryChannel: resolveChannelForMode(prev.directory.accessMode, prev.brain.connected),
        orderStage: 'fulfilled',
        requiredAccess: reqAccess,
      });

      return {
        ...prev,
        packets: [orderPkt, ...prev.packets].slice(0, 10),
        outputChannels: prev.outputChannels.map((c) =>
          c.id === prev.activeOutputChannelId
            ? {
                ...c,
                revenue: Number((c.revenue + design.price).toFixed(2)),
                orders: c.orders + 1,
                designs: c.designs.map((d) =>
                  d.id === design.id ? { ...d, orders: d.orders + 1 } : d
                ),
              }
            : c
        ),
        logs: appendLog(
          prev,
          'Factory 2',
          sender.name,
          `Delivered order ${orderPkt.code} "${design.title}" (+$${design.price.toFixed(2)}) to ULTRON → Server AI verify.`,
          'revenue'
        ),
      };
    });
  };

  const handleDispatchResearchFile = (file: ResearchFile) => {
    setState((prev) => {
      const nova = prev.agents.find((a) => a.id === 'nova') ?? prev.agents[0];
      const target =
        file.targetFactory === 'Factory 1'
          ? prev.agents.find((a) => a.id === 'forge') ?? prev.agents[0]
          : prev.agents.find((a) => a.id === 'pixel') ?? prev.agents[0];
      packetSeqRef.current += 1;
      const pkt = createWorkerPacket({
        seq: packetSeqRef.current,
        fromAgent: nova,
        toAgent: target,
        packetType: 'INTEL_BRIEF',
        verb: 'REPLICATE_SIGNAL',
        summary: file.title.slice(0, 42),
        directoryChannel: resolveChannelForMode(prev.directory.accessMode, prev.brain.connected),
      });
      return {
        ...prev,
        packets: [pkt, ...prev.packets].slice(0, 10),
        logs: appendLog(
          prev,
          file.targetFactory,
          'NOVA',
          `Dispatched ${pkt.code} "${file.title}" replication brief via ULTRON QA to ${file.targetFactory}.`,
          'command'
        ),
      };
    });
  };

  const handleScanResearchSignals = () => {
    setState((prev) => ({
      ...prev,
      researchTracks: prev.researchTracks.map((t) =>
        t.id === prev.activeResearchTrackId
          ? { ...t, confidence: Math.min(99, t.confidence + 1) }
          : t
      ),
      logs: appendLog(
        prev,
        'Research Lab',
        'NOVA',
        `Completed fresh competitor signal sweep for ${prev.activeResearchTrackId.toUpperCase()}.`,
        'info'
      ),
    }));
  };

  const handleUpdateColdWallet = (patch: Partial<ColdWalletState>) => {
    setState((prev) => ({
      ...prev,
      coldWallet: { ...prev.coldWallet, ...patch },
      logs: appendLog(
        prev,
        'Cold Wallet',
        'ULTRON',
        patch.encrypted !== undefined
          ? `Vault cipher status: ${patch.encrypted ? 'SEALED & ENCRYPTED' : 'UNSEALED'}`
          : `Cold wallet reserve balance: $${(patch.balanceUsd ?? prev.coldWallet.balanceUsd).toFixed(2)}`,
        'info'
      ),
    }));
  };

  const handleAddWalletTransaction = (tx: ColdWalletTransaction) => {
    setState((prev) => ({
      ...prev,
      coldWallet: {
        ...prev.coldWallet,
        transactions: [tx, ...prev.coldWallet.transactions],
      },
      logs: appendLog(
        prev,
        'Cold Wallet',
        'ULTRON',
        `Vault ${tx.type}: $${tx.amount.toFixed(2)} (${tx.reason})`,
        'revenue'
      ),
    }));
  };

  const handleTriggerSkillDownload = (agentId: string, skillId: string) => {
    const profile = state.workerSkills.find((p) => p.agentId === agentId);
    const skill = profile?.skills.find((s) => s.id === skillId);
    const filename = skill?.requiredDownload || 'plugin_package.zip';

    const blob = new Blob(
      [
        `ULTRON WORKER SKILL PACKAGE: ${skill?.title}\nAgent: ${profile?.agentName}\nEngine: ${profile?.aiEngine}\nTimestamp: ${new Date().toISOString()}`,
      ],
      { type: 'text/plain' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    setState((prev) => ({
      ...prev,
      logs: appendLog(
        prev,
        'Bridge Deck',
        'ULTRON',
        `Downloaded skill module "${skill?.title}" (${filename}) for ${profile?.agentName}.`,
        'info'
      ),
    }));
    appendChatMessage({
      role: 'ultron',
      sender: 'ULTRON',
      via: 'SKILL TREE BUS',
      text: `Downloaded skill package "${filename}" for ${profile?.agentName} (${profile?.aiEngine}). Skill module linked and synchronized.`,
      actionsTaken: [`Downloaded ${filename}`],
    });
  };

  const selectedAgent =
    state.agents.find((a) => a.id === state.selectedAgentId) ?? state.agents[0];
  const factory1Room = state.rooms.find((r) => r.id === 'factory1');
  const factory2Room = state.rooms.find((r) => r.id === 'factory2');

  return (
    <div
      className={`h-screen w-screen overflow-hidden flex flex-col bg-[#040A06] text-[#D8FBE4] relative ${
        state.uiSettings.crtGrid ? 'crt-grid' : ''
      }`}
    >
      {state.uiSettings.scanlines && (
        <div className="pointer-events-none fixed inset-0 z-40 crt-scanlines opacity-35" />
      )}

      <TopBar
        state={state}
        neuralDriftAlert={neuralTelemetry.drift.status === 'DRIFT_DETECTED'}
        onToggleMode={handleToggleMode}
        onToggleHalt={handleToggleHalt}
        onOpenSettings={(tab = 'server') => {
          setSettingsTab(tab);
          setBrainModalOpen(true);
        }}
        onNavigate={(view) => setState((prev) => ({ ...prev, activeView: view }))}
        onOpenColdWallet={() => setColdWalletModalOpen(true)}
        onOpenSkillTree={() => setSkillTreeModalOpen(true)}
        onOpenNeuralSwarm={() => setNeuralModalOpen(true)}
        onOpenDepartments={() => {
          const defaultBay: DepartmentSlotId =
            state.activeView === 'factory2' ? 'factory2' : 'factory1';
          setDeptModalBayId(defaultBay);
          setDeptModalOpen(true);
        }}
      />

      <div className="flex-1 flex overflow-hidden">
        <div className="hidden md:flex">
          <AgentSidebar
            agents={state.agents}
            selectedAgentId={state.selectedAgentId}
            halted={state.halted}
            onSelectAgent={(id) => {
              const found = state.agents.find((a) => a.id === id);
              setState((prev) => ({
                ...prev,
                selectedAgentId: id,
                selectedRoomId: found ? found.roomId : prev.selectedRoomId,
              }));
            }}
            onInspectAgent={(id) =>
              setState((prev) => ({
                ...prev,
                selectedAgentId: id,
                activeView: 'agents',
              }))
            }
          />
        </div>

        <main className="flex-1 flex overflow-hidden">
          {state.activeView === 'agents' && (
            <AgentInspectorView
              agent={selectedAgent}
              rooms={state.rooms}
              onUpdateAgent={handleUpdateAgent}
              onJumpToRoom={(roomId) => {
                const room = state.rooms.find((r) => r.id === roomId);
                setState((prev) => ({
                  ...prev,
                  selectedRoomId: roomId,
                  activeView: room?.hasTerminal ? room.hasTerminal : 'map',
                }));
              }}
              onSetRoomPower={handleSetRoomPower}
              onHireAgent={handleHireAgent}
              onReleaseAgent={handleReleaseAgent}
              onShiftWorkerAssist={handleShiftWorkerAssist}
              onReturnWorkerHome={handleReturnWorkerHome}
              onSendPacketToUltron={(ag) => {
                handleDispatchPacket({
                  fromAgentId: ag.id,
                  toAgentId: 'ultron',
                  verb: ag.vocabularyTags[0] ?? 'QA_INSPECT_SIGN',
                  channel: ag.directoryScope === 'online' ? 'online' : 'offline',
                  summary: `${ag.name} QA check -> Ultron Center`,
                });
                setState((prev) => ({ ...prev, activeView: 'map' }));
              }}
            />
          )}

          {state.activeView === 'map' && (
            <FacilityMapView
              rooms={state.rooms}
              agents={state.agents}
              packets={state.packets}
              vocabulary={state.vocabulary}
              directory={state.directory}
              brain={state.brain}
              deviceNet={state.deviceNet}
              chatMessages={state.chatMessages}
              chatSending={chatSending}
              qaStats={state.qaStats}
              selectedRoomId={state.selectedRoomId}
              selectedAgentId={state.selectedAgentId}
              objectives={state.objectives}
              logs={state.logs}
              halted={state.halted}
              animationLevel={state.uiSettings.animationLevel}
              onSelectRoom={(roomId) => setState((prev) => ({ ...prev, selectedRoomId: roomId }))}
              onSelectAgent={(agentId) =>
                setState((prev) => ({ ...prev, selectedAgentId: agentId }))
              }
              onOpenTerminal={(terminal) =>
                setState((prev) => ({
                  ...prev,
                  activeView: terminal,
                  selectedRoomId: terminal,
                }))
              }
              onOpenDirectorySettings={() => {
                setSettingsTab('directory');
                setBrainModalOpen(true);
              }}
              onSyncRoom={handleSyncRoom}
              onToggleRoomHold={handleToggleRoomHold}
              onReassignAgent={handleReassignAgent}
              onShiftWorkerAssist={handleShiftWorkerAssist}
              onReturnWorkerHome={handleReturnWorkerHome}
              onDispatchPacket={handleDispatchPacket}
              onQaPacketDecision={handleQaPacketDecision}
              onToggleObjective={handleToggleObjective}
              onClearCompletedObjectives={handleClearCompletedObjectives}
              onDeleteObjective={handleDeleteObjective}
              predictedNext={predictedNext}
              onPredictInput={handlePredictInput}
              onRunCommand={handleRunCommand}
              onClearChat={() =>
                setState((prev) => ({
                  ...prev,
                  chatMessages: prev.chatMessages.slice(0, 1),
                }))
              }
              onExpandChatDrawer={() => setChatOpen(true)}
            />
          )}

          {state.activeView === 'research' && (
            <ResearchLabView
              tracks={state.researchTracks}
              activeTrackId={state.activeResearchTrackId}
              agents={state.agents}
              onSelectTrack={(id) =>
                setState((prev) => ({ ...prev, activeResearchTrackId: id }))
              }
              onBackToMap={() => setState((prev) => ({ ...prev, activeView: 'map' }))}
              onScanSignals={handleScanResearchSignals}
              onDispatchFile={handleDispatchResearchFile}
              onAskResearch={(q) => {
                setState((prev) => ({
                  ...prev,
                  logs: appendLog(
                    prev,
                    'Research Warehouse',
                    'NOVA',
                    `Research directive queued: "${q}"`,
                    'command'
                  ),
                }));
                if (state.deviceNet.deviceOnline && state.deviceNet.internetAccessEnabled) {
                  void handleUltronWebLookup(q);
                }
              }}
              onAnalyzeCopy={handleAnalyzeCopy}
            />
          )}

          {state.activeView === 'factory1' && (
            <FactoryTerminalView
              mode="factory1"
              etsyStores={state.etsyStores}
              activeEtsyStoreId={state.activeEtsyStoreId}
              outputChannels={state.outputChannels}
              activeOutputChannelId={state.activeOutputChannelId}
              agents={state.agents}
              latestBuiltItem={latestBuiltItem}
              isPaused={Boolean(factory1Room?.paused)}
              onBackToMap={() => setState((prev) => ({ ...prev, activeView: 'map' }))}
              onOpenLibrary={() => setState((prev) => ({ ...prev, activeView: 'library' }))}
              onSelectEtsyStore={(id) =>
                setState((prev) => ({ ...prev, activeEtsyStoreId: id }))
              }
              onSelectOutputChannel={(id) =>
                setState((prev) => ({ ...prev, activeOutputChannelId: id }))
              }
              onToggleHold={() => handleToggleRoomHold('factory1')}
              onBoost={() => handleBoostFactory('factory1')}
              onReroll={() => handleRerollFactory('factory1')}
              onUpdatePrompt={(p) => handleUpdatePrompt('factory1', p)}
              onPublishDesign={(d) => handlePublishDesign('factory1', d)}
              onShiftWorkerAssist={handleShiftWorkerAssist}
              onReturnWorkerHome={handleReturnWorkerHome}
              onRunGenerator={handleRunGenerator}
              activeSlot={state.departmentSlots.factory1}
              onOpenDepartmentSwitcher={() => {
                setDeptModalBayId('factory1');
                setDeptModalOpen(true);
              }}
            />
          )}

          {state.activeView === 'factory2' && (
            <FactoryTerminalView
              mode="factory2"
              etsyStores={state.etsyStores}
              activeEtsyStoreId={state.activeEtsyStoreId}
              outputChannels={state.outputChannels}
              activeOutputChannelId={state.activeOutputChannelId}
              agents={state.agents}
              latestBuiltItem={latestBuiltItem}
              isPaused={Boolean(factory2Room?.paused)}
              onBackToMap={() => setState((prev) => ({ ...prev, activeView: 'map' }))}
              onOpenLibrary={() => setState((prev) => ({ ...prev, activeView: 'library' }))}
              onSelectEtsyStore={(id) =>
                setState((prev) => ({ ...prev, activeEtsyStoreId: id }))
              }
              onSelectOutputChannel={(id) =>
                setState((prev) => ({ ...prev, activeOutputChannelId: id }))
              }
              onToggleHold={() => handleToggleRoomHold('factory2')}
              onBoost={() => handleBoostFactory('factory2')}
              onReroll={() => handleRerollFactory('factory2')}
              onUpdatePrompt={(p) => handleUpdatePrompt('factory2', p)}
              onPublishDesign={(d) => handlePublishDesign('factory2', d)}
              onShiftWorkerAssist={handleShiftWorkerAssist}
              onReturnWorkerHome={handleReturnWorkerHome}
              onRunGenerator={handleRunGenerator}
              vibeBots={state.vibeBots}
              vibePackets={state.vibePackets}
              onToggleVibeBotAuto={handleToggleVibeBotAuto}
              onBuildVibePacket={handleBuildVibePacket}
              onScreenVibePacket={handleScreenVibePacket}
              onUpdateVibePacket={handleUpdateVibePacket}
              onApproveVibePacket={handleApproveVibePacket}
              onPushVibePacketToQa={handlePushVibePacketToQa}
              onSendVibePacketToSale={handleSendVibePacketToSale}
              onDeleteVibePacket={handleDeleteVibePacket}
              activeSlot={state.departmentSlots.factory2}
              onOpenDepartmentSwitcher={() => {
                setDeptModalBayId('factory2');
                setDeptModalOpen(true);
              }}
              mechanicSpecs={state.mechanicSpecs}
              researchFiles={state.researchTracks.flatMap((t) => t.files)}
              onDistillManualMechanic={handleDistillManualMechanic}
              onDistillResearchMechanic={handleDistillResearchMechanic}
              onSynthesizeMechanicPacket={handleSynthesizeMechanicPacket}
              onBuildAssetFromMechanic={handleBuildAssetFromMechanic}
              onDeleteMechanicSpec={handleDeleteMechanicSpec}
            />
          )}

          {state.activeView === 'library' && (
            <LibraryView
              items={state.library}
              directory={state.directory}
              onUpdateItem={(id, patch) =>
                setState((prev) => ({
                  ...prev,
                  library: prev.library.map((it) => (it.id === id ? { ...it, ...patch } : it)),
                }))
              }
              onDeleteItem={(id) =>
                setState((prev) => ({
                  ...prev,
                  library: prev.library.filter((it) => it.id !== id),
                }))
              }
              onLogZipExport={(count, zipBytes) =>
                setState((prev) => ({
                  ...prev,
                  logs: appendLog(
                    prev,
                    'Product Library',
                    'ULTRON',
                    `Compiled ${count} deliverables into sellable catalog bundle (${(zipBytes / 1024).toFixed(1)} KB .ZIP).`,
                    'revenue'
                  ),
                }))
              }
              onExportManifest={handleExportDirectoryManifest}
              onOpenDirectorySettings={() => {
                setSettingsTab('directory');
                setBrainModalOpen(true);
              }}
            />
          )}

          {state.activeView === 'tasks' && (
            <TasksView
              objectives={state.objectives}
              rooms={state.rooms}
              taskAutoPrune={state.taskAutoPrune}
              onToggleObjective={handleToggleObjective}
              onSetObjectiveStatus={handleSetObjectiveStatus}
              onDeleteObjective={handleDeleteObjective}
              onClearCompleted={handleClearCompletedObjectives}
              onClearFailed={handleClearFailedObjectives}
              onToggleAutoPrune={handleToggleTaskAutoPrune}
              onAddObjective={handleAddObjective}
            />
          )}

          {state.activeView === 'logs' && <LogsView logs={state.logs} />}
        </main>
      </div>

      <BottomDock
        activeView={state.activeView}
        libraryCount={state.library.length}
        chatOpen={chatOpen}
        chatCount={state.chatMessages.length}
        onSelectView={(view) => setState((prev) => ({ ...prev, activeView: view }))}
        onToggleChat={() => setChatOpen((o) => !o)}
      />

      {chatOpen && (
        <UltronChatBox
          variant="drawer"
          messages={state.chatMessages}
          brain={state.brain}
          deviceNet={state.deviceNet}
          sending={chatSending}
          halted={state.halted}
          predictedNext={predictedNext}
          onPredictInput={handlePredictInput}
          onSendDirection={handleRunCommand}
          onClearChat={() =>
            setState((prev) => ({
              ...prev,
              chatMessages: prev.chatMessages.slice(0, 1),
            }))
          }
          onClose={() => setChatOpen(false)}
        />
      )}

      {brainModalOpen && (
        <BrainModal
          initialTab={settingsTab}
          brain={state.brain}
          deviceNet={state.deviceNet}
          directory={state.directory}
          vocabulary={state.vocabulary}
          rooms={state.rooms}
          libraryCount={state.library.length}
          uiSettings={state.uiSettings}
          onClose={() => setBrainModalOpen(false)}
          onUpdateBrain={handleUpdateBrain}
          onToggleInternetAccess={handleToggleInternetAccess}
          onRunWebLookup={handleUltronWebLookup}
          onUpdateDirectoryMode={handleUpdateDirectoryMode}
          onMountLocalFolder={handleMountLocalFolder}
          onExportDirectoryManifest={handleExportDirectoryManifest}
          onAddVocabularyTerm={handleAddVocabularyTerm}
          onUpdateUiSettings={(nextUi) =>
            setState((prev) => ({
              ...prev,
              uiSettings: nextUi,
            }))
          }
        />
      )}

      {coldWalletModalOpen && (
        <ColdWalletModal
          wallet={state.coldWallet}
          onUpdateWallet={handleUpdateColdWallet}
          onAddTransaction={handleAddWalletTransaction}
          onClose={() => setColdWalletModalOpen(false)}
        />
      )}

      {skillTreeModalOpen && (
        <WorkerSkillTreeModal
          profiles={state.workerSkills}
          onTriggerDownload={handleTriggerSkillDownload}
          onClose={() => setSkillTreeModalOpen(false)}
        />
      )}

      {neuralModalOpen && (
        <NeuralSwarmModal
          neural={neuralTelemetry}
          memory={memoryBudget}
          workerPool={workerTelemetry}
          swarm={swarmSnapshot}
          onClose={() => setNeuralModalOpen(false)}
          onTestPhrase={(txt) => neuralRef.current!.predict(txt)}
          onTrainCorrection={(txt, intent: UltronIntentId) => {
            if (!neuralRef.current) return;
            neuralRef.current.trainSample(txt, intent, 0.14, true);
            neuralRef.current.saveToStorage();
            setNeuralTelemetry(neuralRef.current.getTelemetry());
            setPredictedNext(neuralRef.current.getPredictedNextCommands(intent));
          }}
          onReEducate={() => {
            if (!neuralRef.current) return;
            neuralRef.current.reEducateOnRecent(6);
            neuralRef.current.saveToStorage();
            setNeuralTelemetry(neuralRef.current.getTelemetry());
          }}
          onResetNeural={() => {
            const fresh = new UltronIntentNeuralEngine(1337);
            fresh.bootstrap(6);
            fresh.saveToStorage();
            neuralRef.current = fresh;
            setNeuralTelemetry(fresh.getTelemetry());
            setPredictedNext(fresh.getPredictedNextCommands());
          }}
          onExportBundle={(format) => {
            if (!neuralRef.current) return;
            downloadUltronNeuralBundle(neuralRef.current, format);
          }}
          onImportBundle={(jsonText) => {
            if (!neuralRef.current) return { ok: false, message: 'Engine unavailable.' };
            const res = importUltronNeuralBundle(jsonText, neuralRef.current);
            setNeuralTelemetry(neuralRef.current.getTelemetry());
            return res;
          }}
          onRunBenchmark={async () => {
            if (!workerPoolRef.current) workerPoolRef.current = new UltronWorkerPool();
            const pool = workerPoolRef.current;
            const res = await pool.runBenchmark(60000);
            setWorkerTelemetry(pool.getTelemetry());
            return res;
          }}
          onScanDuplicates={async () => {
            if (!workerPoolRef.current) workerPoolRef.current = new UltronWorkerPool();
            const pool = workerPoolRef.current;
            const res = await pool.scanDuplicates(
              state.library.map((it) => ({ id: it.id, kind: it.kind, title: it.title }))
            );
            setWorkerTelemetry(pool.getTelemetry());
            return res;
          }}
          onPurgeDuplicates={() => handleClearUnnecessaryAssets()}
          onFlushMemory={() => {
            flushTrackedBuffers();
            setMemoryBudget(detectMemoryBudget());
          }}
          onSetSwarmMode={(mode: SwarmMode, roomId: string, wsUrl: string) => {
            swarmRef.current?.setMode(mode, roomId, wsUrl);
          }}
          onCreateRtcOffer={async () => {
            if (!swarmRef.current) throw new Error('Swarm coordinator unavailable.');
            return swarmRef.current.createWebRtcOfferToken();
          }}
          onAcceptRtcOffer={async (offerToken: string) => {
            if (!swarmRef.current) throw new Error('Swarm coordinator unavailable.');
            return swarmRef.current.acceptWebRtcOfferAndCreateAnswer(offerToken);
          }}
          onAcceptRtcAnswer={async (answerToken: string) => {
            if (!swarmRef.current) throw new Error('Swarm coordinator unavailable.');
            await swarmRef.current.acceptWebRtcAnswer(answerToken);
          }}
          onSyncNeuralDelta={() => {
            if (!neuralRef.current || !swarmRef.current) return;
            const delta = neuralRef.current.getDeltaWeights('i8');
            swarmRef.current.broadcastNeuralDelta({
              lineageHash: neuralRef.current.getLineageHash(),
              weightFormat: delta.format,
              scale: delta.scale,
              deltaValues: delta.values,
              samplesSeen: neuralRef.current.samplesSeen,
            });
          }}
        />
      )}
      {deptModalOpen && (
        <DepartmentSwitcherModal
          slots={state.departmentSlots}
          history={state.departmentShiftHistory}
          initialBayId={deptModalBayId}
          onShiftSlot={handleShiftDepartmentSlot}
          onToggleLock={handleToggleDepartmentLock}
          onResetOpenBays={handleResetDepartmentsToDefault}
          onClose={() => setDeptModalOpen(false)}
        />
      )}
    </div>
  );
}
