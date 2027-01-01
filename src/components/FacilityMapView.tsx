import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  FolderLock,
  Globe,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Agent,
  BrainConfig,
  ChatMessage,
  DeviceNetworkState,
  DirectoryConfig,
  InfoPacket,
  LogEntry,
  Room,
  RoomId,
  ShiftObjective,
  UiSettings,
  VocabularyTerm,
  WorkerAccessKey,
} from '../types/os';
import { IntentPrediction } from '../utils/intentNeuralEngine';
import { ACCESS_GRANT_META, PACKET_STYLE } from '../utils/directoryBus';
import { UltronChatBox } from './UltronChatBox';

interface FacilityMapViewProps {
  rooms: Room[];
  agents: Agent[];
  packets: InfoPacket[];
  vocabulary: VocabularyTerm[];
  directory: DirectoryConfig;
  brain: BrainConfig;
  deviceNet: DeviceNetworkState;
  chatMessages: ChatMessage[];
  chatSending: boolean;
  qaStats: { approved: number; revised: number; relayed: number };
  selectedRoomId: RoomId;
  selectedAgentId: string;
  objectives: ShiftObjective[];
  logs: LogEntry[];
  halted: boolean;
  animationLevel: UiSettings['animationLevel'];
  onSelectRoom: (roomId: RoomId) => void;
  onSelectAgent: (agentId: string) => void;
  onOpenTerminal: (terminal: 'factory1' | 'factory2' | 'research') => void;
  onOpenDirectorySettings: () => void;
  onSyncRoom: (roomId: RoomId) => void;
  onToggleRoomHold: (roomId: RoomId) => void;
  onReassignAgent: (agentId: string, roomId: RoomId) => void;
  onShiftWorkerAssist: (agentId: string, targetRoomId: RoomId, grantAccess: WorkerAccessKey) => void;
  onReturnWorkerHome: (agentId: string) => void;
  onDispatchPacket: (params: {
    fromAgentId: string;
    toAgentId: string;
    verb: string;
    channel: 'offline' | 'online';
    summary?: string;
    orderStage?: InfoPacket['orderStage'];
    requiredAccess?: WorkerAccessKey;
  }) => void;
  onQaPacketDecision: (packetId: string, decision: 'approved' | 'revision') => void;
  onToggleObjective: (objId: string) => void;
  onClearCompletedObjectives?: () => void;
  onDeleteObjective?: (objId: string) => void;
  predictedNext?: string[];
  onPredictInput?: (text: string) => IntentPrediction | null;
  onRunCommand: (cmd: string) => void;
  onClearChat: () => void;
  onExpandChatDrawer: () => void;
}

const ACCENT_MAP: Record<
  Room['accent'],
  { stroke: string; fill: string; text: string }
> = {
  green: { stroke: '#22FF7A', fill: '#0C160F', text: 'text-[#22FF7A]' },
  cyan: { stroke: '#38BDF8', fill: '#0A131A', text: 'text-[#38BDF8]' },
  red: { stroke: '#F43F5E', fill: '#170B10', text: 'text-[#F43F5E]' },
  amber: { stroke: '#F59E0B', fill: '#161108', text: 'text-[#F59E0B]' },
  magenta: { stroke: '#E879F9', fill: '#170B1A', text: 'text-[#E879F9]' },
  yellow: { stroke: '#FACC15', fill: '#151408', text: 'text-[#FACC15]' },
  emerald: { stroke: '#34D399', fill: '#091611', text: 'text-[#34D399]' },
};

// Clean orthogonal Colony-AGI-style T-junction pipe network centered on Ultron (500, 320)
const CORRIDOR_PATHS: { id: string; d: string; primary: boolean }[] = [
  // Left & Right direct horizontal arms from Ultron center (500, 320)
  { id: 'arm-left', d: 'M 285 320 L 410 320', primary: true },
  { id: 'arm-right', d: 'M 590 320 L 705 320', primary: true },
  // Top vertical spine from Ultron -> splits cleanly left to Research & right to Compliance
  { id: 'spine-top', d: 'M 500 215 L 500 108', primary: true },
  { id: 'branch-research', d: 'M 500 108 L 305 108', primary: true },
  { id: 'branch-security', d: 'M 500 108 L 695 108', primary: true },
  // Bottom vertical spine from Ultron -> splits cleanly left to Factory 2 & right to Media
  { id: 'spine-bot', d: 'M 500 425 L 500 528', primary: true },
  { id: 'branch-factory2', d: 'M 500 528 L 335 528', primary: true },
  { id: 'branch-media', d: 'M 500 528 L 665 528', primary: true },
  // Clean outer warehouse vertical risers (no overlap)
  { id: 'side-west-top', d: 'M 162 188 L 162 235', primary: false },
  { id: 'side-west-bot', d: 'M 162 405 L 162 448', primary: false },
  { id: 'side-east-top', d: 'M 835 188 L 835 230', primary: false },
  { id: 'side-east-bot', d: 'M 835 410 L 835 448', primary: false },
];

const STARS = Array.from({ length: 42 }, (_, i) => ({
  id: i,
  x: ((i * 197) % 980) + 10,
  y: ((i * 131) % 620) + 10,
  r: i % 5 === 0 ? 1.4 : 0.85,
  o: 0.16 + ((i * 17) % 30) / 100,
}));

export const FacilityMapView: React.FC<FacilityMapViewProps> = ({
  rooms,
  agents,
  packets,
  vocabulary,
  directory,
  brain,
  deviceNet,
  chatMessages,
  chatSending,
  qaStats,
  selectedRoomId,
  selectedAgentId,
  objectives,
  logs,
  halted,
  animationLevel,
  onSelectRoom,
  onSelectAgent,
  onOpenTerminal,
  onOpenDirectorySettings,
  onSyncRoom,
  onToggleRoomHold,
  onReassignAgent,
  onShiftWorkerAssist,
  onReturnWorkerHome,
  onDispatchPacket,
  onQaPacketDecision,
  onToggleObjective,
  onClearCompletedObjectives,
  onDeleteObjective,
  predictedNext,
  onPredictInput,
  onRunCommand,
  onClearChat,
  onExpandChatDrawer,
}) => {
  const brainConnected = brain.connected;
  const [targetRoom, setTargetRoom] = useState<RoomId>(selectedRoomId);
  const [zoom, setZoom] = useState(1);
  const [phase, setPhase] = useState(0);
  const [selectedPacketId, setSelectedPacketId] = useState<string | null>(null);
  const [hoveredPacketId, setHoveredPacketId] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<'comms' | 'sector'>('comms');

  // Packet composer fields
  const nonUltronAgents = agents.filter((a) => a.id !== 'ultron');
  const [fromAgentId, setFromAgentId] = useState<string>(nonUltronAgents[0]?.id ?? 'nova');
  const [toAgentId, setToAgentId] = useState<string>(
    agents.find((a) => a.id === 'forge')?.id ?? nonUltronAgents[1]?.id ?? 'ultron'
  );
  const [selectedVerb, setSelectedVerb] = useState<string>(
    vocabulary[0]?.verb ?? 'REPLICATE_SIGNAL'
  );
  const [packetChannel, setPacketChannel] = useState<'offline' | 'online'>('offline');
  const [packetNote, setPacketNote] = useState('');

  const animateFull = !halted && animationLevel === 'full';
  const animateMotion = !halted && animationLevel !== 'reduced';

  useEffect(() => {
    setTargetRoom(selectedRoomId);
  }, [selectedRoomId]);

  useEffect(() => {
    if (!animateMotion) return;
    const id = window.setInterval(() => {
      setPhase((p) => (p + 1) % 10000);
    }, 60);
    return () => window.clearInterval(id);
  }, [animateMotion]);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? rooms[0];
  const selectedAgent = agents.find((a) => a.id === selectedAgentId) ?? agents[0];
  const roomAgents = agents.filter((a) => a.roomId === selectedRoom.id);

  const roomCenters = useMemo(() => {
    const map: Record<string, { cx: number; cy: number }> = {};
    for (const r of rooms) {
      map[r.id] = { cx: r.rect.x + r.rect.w / 2, cy: r.rect.y + r.rect.h / 2 };
    }
    return map;
  }, [rooms]);

  const agentCoords = useMemo(() => {
    const map: Record<string, { px: number; py: number }> = {};
    for (const a of agents) {
      const rm = rooms.find((r) => r.id === a.roomId) ?? rooms[0];
      map[a.id] = {
        px: rm.rect.x + 26 + (a.x / 100) * (rm.rect.w - 52),
        py: rm.rect.y + 46 + (a.y / 100) * (rm.rect.h - 76),
      };
    }
    return map;
  }, [agents, rooms]);

  const bridgeCenter = roomCenters.bridge ?? { cx: 500, cy: 320 };
  const activeQaPackets = packets.filter((p) => p.stage === 'qa_review' || p.stage === 'server_qa');
  const activeServerVerifyPkts = packets.filter((p) => p.stage === 'server_qa');
  const focusedPacket =
    packets.find((p) => p.id === (hoveredPacketId ?? selectedPacketId)) ?? packets[0] ?? null;

  // Snap packet movement cleanly along the central orthogonal pipe spine
  const sampleOrthogonalSpine = (
    start: { x: number; y: number },
    end: { x: number; y: number },
    t: number
  ) => {
    const k = Math.max(0, Math.min(1, t));
    // Route cleanly through center X (500) or center Y (320) so packets ride the corridor pipes
    const elbow =
      Math.abs(start.y - bridgeCenter.cy) < 60 && Math.abs(end.y - bridgeCenter.cy) < 60
        ? { x: (start.x + end.x) / 2, y: bridgeCenter.cy }
        : { x: bridgeCenter.cx, y: start.y };
    if (k < 0.5) {
      const f = k / 0.5;
      return { x: start.x + (elbow.x - start.x) * f, y: start.y + (elbow.y - start.y) * f };
    }
    const f = (k - 0.5) / 0.5;
    return { x: elbow.x + (end.x - elbow.x) * f, y: elbow.y + (end.y - elbow.y) * f };
  };

  const getPacketPosition = (pkt: InfoPacket) => {
    const fromPt = agentCoords[pkt.fromAgentId] ?? {
      px: roomCenters[pkt.fromRoomId]?.cx ?? 200,
      py: roomCenters[pkt.fromRoomId]?.cy ?? 120,
    };
    const toPt = agentCoords[pkt.toAgentId] ?? {
      px: roomCenters[pkt.toRoomId]?.cx ?? 800,
      py: roomCenters[pkt.toRoomId]?.cy ?? 520,
    };

    if (pkt.stage === 'qa_review' || pkt.stage === 'server_qa') {
      return {
        x: bridgeCenter.cx,
        y: pkt.stage === 'server_qa' ? bridgeCenter.cy - 22 : bridgeCenter.cy - 8,
        legStart: { x: fromPt.px, y: fromPt.py },
        legEnd: { x: bridgeCenter.cx, y: bridgeCenter.cy },
      };
    }

    const start =
      pkt.stage === 'to_ultron'
        ? { x: fromPt.px, y: fromPt.py }
        : pkt.viaUltron
          ? { x: bridgeCenter.cx, y: bridgeCenter.cy }
          : { x: fromPt.px, y: fromPt.py };
    const end =
      pkt.stage === 'to_ultron'
        ? { x: bridgeCenter.cx, y: bridgeCenter.cy }
        : { x: toPt.px, y: toPt.py };

    const pt = sampleOrthogonalSpine(start, end, pkt.progress);
    return { x: pt.x, y: pt.y, legStart: start, legEnd: end };
  };

  const handleDispatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onDispatchPacket({
      fromAgentId,
      toAgentId,
      verb: selectedVerb,
      channel: packetChannel,
      summary: packetNote.trim() || undefined,
    });
    setPacketNote('');
  };

  const dirBadgeText = directory.localFolderName
    ? `DIR: /${directory.localFolderName}`
    : brainConnected && directory.accessMode !== 'offline'
      ? 'DIR: ONLINE + OFFLINE VAULT'
      : 'DIR: OFFLINE VAULT';

  return (
    <div className="flex-1 flex flex-col xl:flex-row overflow-hidden bg-[#03070A]">
      {/* Main Interactive Hub-and-Spoke Warehouse Canvas */}
      <div className="relative flex-1 min-h-[420px] overflow-hidden border-b xl:border-b-0 xl:border-r border-[#164429] flex flex-col">
        {/* Streamlined Top Bar */}
        <div className="px-4 py-2 border-b border-[#123721] bg-[#050D09]/95 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[#22FF7A] font-semibold whitespace-nowrap">ULTRON HUB</span>
            <span className="text-[#3D6A4E]">/</span>
            <button
              onClick={onOpenDirectorySettings}
              className="flex items-center gap-1.5 text-[#34D399] hover:text-[#22FF7A] truncate cursor-pointer"
            >
              {brainConnected && directory.accessMode !== 'offline' ? (
                <Globe className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              ) : (
                <FolderLock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{dirBadgeText}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onOpenDirectorySettings}
              className="flex items-center gap-1 px-2 py-1 border border-[#34D399]/60 bg-[#34D399]/10 text-[#34D399] hover:bg-[#34D399]/20 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3 h-3" />
              <span>VOCAB ({vocabulary.length})</span>
            </button>
            <button
              onClick={() => onOpenTerminal('research')}
              className="px-2 py-1 border border-[#38BDF8]/60 bg-[#38BDF8]/10 text-[#38BDF8] hover:bg-[#38BDF8]/20 cursor-pointer whitespace-nowrap"
            >
              RESEARCH
            </button>
            <button
              onClick={() => onOpenTerminal('factory1')}
              className="px-2 py-1 border border-[#F59E0B]/60 bg-[#F59E0B]/10 text-[#F59E0B] hover:bg-[#F59E0B]/20 cursor-pointer whitespace-nowrap"
            >
              FACTORY 1
            </button>
            <button
              onClick={() => onOpenTerminal('factory2')}
              className="px-2 py-1 border border-[#E879F9]/60 bg-[#E879F9]/10 text-[#E879F9] hover:bg-[#E879F9]/20 cursor-pointer whitespace-nowrap"
            >
              FACTORY 2
            </button>
          </div>
        </div>

        {/* SVG Tactical Floorplan (Colony AGI Metallic Hull + Clean Orthogonal Pipes + Centered Ultron) */}
        <div
          className="relative flex-1 overflow-auto flex items-center justify-center p-2"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(45, 22, 74, 0.24) 0%, rgba(5, 11, 8, 0.96) 65%, #020604 100%)',
          }}
        >
          {/* Colony AGI style "+  -  FIT" Zoom Control Box */}
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1 border border-[#22FF7A]/60 bg-[#040B06]/90 p-1 rounded text-[11px] font-mono-tabular">
            <button
              onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in map"
              className="px-2 py-1 border border-[#1E5634] text-[#22FF7A] hover:bg-[#22FF7A]/15 rounded-sm cursor-pointer"
            >
              +
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out map"
              className="px-2 py-1 border border-[#1E5634] text-[#22FF7A] hover:bg-[#22FF7A]/15 rounded-sm cursor-pointer"
            >
              -
            </button>
            <button
              onClick={() => setZoom(1)}
              aria-label="Fit map"
              className="px-2 py-1 border border-[#1E5634] text-[#22FF7A] hover:bg-[#22FF7A]/15 rounded-sm cursor-pointer"
            >
              FIT
            </button>
          </div>

          <svg
            viewBox="0 0 1000 640"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            className="w-full h-full max-h-full select-none transition-transform duration-150"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <pattern id="bayGrid" width="22" height="22" patternUnits="userSpaceOnUse">
                <path
                  d="M 22 0 L 0 0 0 22"
                  fill="none"
                  stroke="rgba(34,255,122,0.06)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            <rect width="1000" height="640" fill="url(#bayGrid)" />

            {STARS.map((s) => (
              <circle key={s.id} cx={s.x} cy={s.y} r={s.r} fill="#9CA3AF" opacity={s.o} />
            ))}

            {/* Clean Colony-AGI Orthogonal Corridor Pipes */}
            {CORRIDOR_PATHS.map((pipe) => (
              <g key={pipe.id}>
                <path
                  d={pipe.d}
                  fill="none"
                  stroke="#64748B"
                  strokeWidth={pipe.primary ? 22 : 16}
                  strokeLinecap="square"
                />
                <path
                  d={pipe.d}
                  fill="none"
                  stroke="#0C1410"
                  strokeWidth={pipe.primary ? 16 : 10}
                  strokeLinecap="square"
                />
                <path
                  d={pipe.d}
                  fill="none"
                  stroke="#22FF7A"
                  strokeOpacity={animateMotion ? (pipe.primary ? '0.55' : '0.28') : '0.15'}
                  strokeWidth="2"
                  strokeDasharray="6 8"
                  className={animateMotion ? 'animate-conveyor' : ''}
                />
              </g>
            ))}

            {/* Warehouse Pods & Centered ULTRON Box */}
            {rooms.map((room) => {
              const style = ACCENT_MAP[room.accent];
              const isSelected = room.id === selectedRoomId;
              const isBridge = room.id === 'bridge';
              const { x, y, w, h } = room.rect;
              const roomHalted = halted || room.paused;
              const speedMul = Math.max(0.35, room.power);

              return (
                <g
                  key={room.id}
                  onClick={() => onSelectRoom(room.id)}
                  onDoubleClick={() => {
                    if (room.hasTerminal) onOpenTerminal(room.hasTerminal);
                  }}
                  className="cursor-pointer"
                >
                  {/* Rounded Metallic Steel Hull (matching Colony AGI reference screenshot) */}
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx="14"
                    fill="#1E293B"
                    stroke={isSelected ? style.stroke : '#94A3B8'}
                    strokeWidth={isSelected ? 2.5 : 2}
                  />
                  {/* Recessed Inner Bay */}
                  <rect
                    x={x + 6}
                    y={y + 6}
                    width={w - 12}
                    height={h - 12}
                    rx="10"
                    fill={style.fill}
                    stroke="#475569"
                    strokeWidth="1.2"
                  />
                  {/* Subtle Interior Grid */}
                  <rect
                    x={x + 8}
                    y={y + 28}
                    width={w - 16}
                    height={h - 36}
                    rx="6"
                    fill="url(#bayGrid)"
                    opacity="0.85"
                  />

                  {/* Room Title Pill inside Top of Pod */}
                  <text
                    x={x + w / 2}
                    y={y + 22}
                    textAnchor="middle"
                    fill={isBridge ? '#D8FBE4' : style.stroke}
                    fontSize="11.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                    letterSpacing="0.8"
                  >
                    {room.name.toUpperCase()}
                  </text>

                  {/* Gold Storage Crate Grids inside Outer Warehouses (Colony AGI style) */}
                  {!isBridge && room.id !== 'factory1' && room.id !== 'factory2' && (
                    <g opacity={roomHalted ? 0.35 : 0.72}>
                      {[0, 1, 2].map((row) =>
                        [0, 1, 2, 3].map((col) => (
                          <rect
                            key={`rack-${row}-${col}`}
                            x={x + 26 + col * ((w - 64) / 3.4)}
                            y={y + h - 68 + row * 17}
                            width="22"
                            height="11"
                            rx="1.5"
                            fill="#292211"
                            stroke="#8B7332"
                            strokeWidth="1"
                          />
                        ))
                      )}
                    </g>
                  )}

                  {/* Factory 1 · Merch Conveyor Tracks + Crates */}
                  {room.id === 'factory1' && (
                    <g opacity={roomHalted ? 0.35 : 0.92}>
                      {[58, 108].map((offsetY, trackIdx) => {
                        const trackW = w - 64;
                        return (
                          <g key={trackIdx}>
                            <rect
                              x={x + 24}
                              y={y + offsetY}
                              width={w - 48}
                              height={15}
                              rx="2"
                              fill="#1C1406"
                              stroke="#F59E0B"
                              strokeOpacity="0.65"
                            />
                            <line
                              x1={x + 30}
                              y1={y + offsetY + 7.5}
                              x2={x + w - 30}
                              y2={y + offsetY + 7.5}
                              stroke="#FBBF24"
                              strokeWidth="2.5"
                              strokeDasharray="8 8"
                              className={!roomHalted && animateMotion ? 'animate-conveyor' : ''}
                            />
                            {!roomHalted &&
                              animateMotion &&
                              [0, 0.35, 0.7].map((slot, boxIdx) => {
                                const t = (phase * 0.008 * speedMul + slot + trackIdx * 0.2) % 1;
                                const bx = x + 32 + t * trackW;
                                return (
                                  <rect
                                    key={boxIdx}
                                    x={bx - 6}
                                    y={y + offsetY + 2}
                                    width="12"
                                    height="11"
                                    rx="1.5"
                                    fill={boxIdx % 2 === 0 ? '#FACC15' : '#FB923C'}
                                    stroke="#040C07"
                                    strokeWidth="1"
                                  />
                                );
                              })}
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {/* Factory 2 · Assets & Vibe Lab Production Lanes */}
                  {room.id === 'factory2' && (
                    <g opacity={roomHalted ? 0.35 : 0.92}>
                      {[56, 98].map((offsetY, laneIdx) => {
                        const laneW = w - 64;
                        return (
                          <g key={laneIdx}>
                            <rect
                              x={x + 24}
                              y={y + offsetY}
                              width={w - 48}
                              height={14}
                              rx="2"
                              fill="#200924"
                              stroke="#E879F9"
                              strokeOpacity="0.65"
                            />
                            <line
                              x1={x + 30}
                              y1={y + offsetY + 7}
                              x2={x + w - 30}
                              y2={y + offsetY + 7}
                              stroke="#F0ABFC"
                              strokeWidth="2.5"
                              strokeDasharray="6 6"
                              className={!roomHalted && animateMotion ? 'animate-conveyor' : ''}
                            />
                            {!roomHalted &&
                              animateMotion &&
                              [0, 0.5].map((slot, pktIdx) => {
                                const t = (phase * 0.009 * speedMul + slot + laneIdx * 0.25) % 1;
                                const bx = x + 30 + t * laneW;
                                return (
                                  <rect
                                    key={pktIdx}
                                    x={bx - 5}
                                    y={y + offsetY + 2}
                                    width="10"
                                    height="10"
                                    rx="1.5"
                                    fill={laneIdx === 1 ? '#38BDF8' : '#E879F9'}
                                    stroke="#040C07"
                                    strokeWidth="1"
                                  />
                                );
                              })}
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {/* CENTERED ULTRON COMMANDER POD (Robot Sprite + Calm QA Halo) */}
                  {isBridge && (
                    <g
                      transform={`translate(${x + w / 2}, ${y + h / 2 + 8})`}
                      opacity={roomHalted ? 0.45 : 1}
                    >
                      <circle
                        cx="0"
                        cy="-6"
                        r="48"
                        fill="none"
                        stroke={activeQaPackets.length > 0 ? '#38BDF8' : '#22FF7A'}
                        strokeOpacity={activeQaPackets.length > 0 ? '0.55' : '0.22'}
                        strokeDasharray="5 5"
                        className={!roomHalted && animateFull ? 'animate-radar' : ''}
                      />

                      {/* Standing Pixel Robot Ultron (faithful to screenshot center sprite) */}
                      {/* Antennae tips */}
                      <rect x="-15" y="-42" width="4" height="10" fill="#9CA3AF" />
                      <rect x="-15" y="-45" width="4" height="4" fill="#F43F5E" />
                      <rect x="11" y="-42" width="4" height="10" fill="#9CA3AF" />
                      <rect x="11" y="-45" width="4" height="4" fill="#F43F5E" />
                      {/* Head */}
                      <rect
                        x="-16"
                        y="-34"
                        width="32"
                        height="22"
                        rx="2"
                        fill="#CBD5E1"
                        stroke="#1E293B"
                        strokeWidth="1.5"
                      />
                      {/* Visor & Glowing Eyes */}
                      <rect x="-12" y="-26" width="24" height="7" fill="#0F172A" />
                      <rect
                        x="-9"
                        y="-24"
                        width="5"
                        height="3"
                        fill={halted ? '#F43F5E' : '#22FF7A'}
                        className={!halted && animateMotion ? 'animate-phosphor-pulse' : ''}
                      />
                      <rect
                        x="4"
                        y="-24"
                        width="5"
                        height="3"
                        fill={halted ? '#F43F5E' : '#22FF7A'}
                        className={!halted && animateMotion ? 'animate-phosphor-pulse' : ''}
                      />
                      {/* Shoulders & Torso */}
                      <rect
                        x="-22"
                        y="-10"
                        width="44"
                        height="26"
                        rx="2"
                        fill="#E2E8F0"
                        stroke="#1E293B"
                        strokeWidth="1.5"
                      />
                      <rect x="-8" y="-3" width="16" height="10" fill="#334155" />
                      <rect
                        x="-3"
                        y="0"
                        width="6"
                        height="4"
                        fill={activeQaPackets.length > 0 ? '#38BDF8' : '#F43F5E'}
                      />
                      {/* Arms */}
                      <rect x="-27" y="-8" width="6" height="22" fill="#94A3B8" />
                      <rect x="21" y="-8" width="6" height="22" fill="#94A3B8" />
                      {/* Legs */}
                      <rect x="-15" y="16" width="11" height="20" fill="#94A3B8" />
                      <rect x="4" y="16" width="11" height="20" fill="#94A3B8" />

                      {/* QA & Server AI Verification Compact Readout */}
                      <rect
                        x="-74"
                        y="46"
                        width="148"
                        height="19"
                        rx="3"
                        fill="#040B06"
                        stroke={activeServerVerifyPkts.length > 0 ? '#38BDF8' : '#22FF7A'}
                        strokeOpacity="0.55"
                      />
                      <text
                        x="0"
                        y="58.5"
                        textAnchor="middle"
                        fill={activeServerVerifyPkts.length > 0 ? '#38BDF8' : '#22FF7A'}
                        fontSize="8.2"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {activeServerVerifyPkts.length > 0
                          ? `SERVER VERIFY: ${activeServerVerifyPkts[0].code}`
                          : activeQaPackets.length > 0
                            ? `ULTRON QA: ${activeQaPackets[0].code}`
                            : `QA ${qaStats.approved} · ${
                                brain.linkMode === 'server-ai' && brain.connected
                                  ? 'SERVER AI'
                                  : brain.linkMode === 'open-source' && brain.connected
                                    ? 'OSS AI'
                                    : 'OFFLINE'
                              }`}
                      </text>
                    </g>
                  )}

                  {roomHalted && (
                    <text
                      x={x + w - 16}
                      y={y + 22}
                      textAnchor="end"
                      fill="#F59E0B"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                    >
                      HOLD
                    </text>
                  )}

                  {room.hasTerminal && (
                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTerminal(room.hasTerminal!);
                      }}
                    >
                      <rect
                        x={x + w - 84}
                        y={y + h - 25}
                        width="72"
                        height="16"
                        rx="3"
                        fill="#040C07"
                        stroke={style.stroke}
                        strokeOpacity="0.8"
                      />
                      <text
                        x={x + w - 48}
                        y={y + h - 14}
                        textAnchor="middle"
                        fill={style.stroke}
                        fontSize="8.2"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        OPEN ↗
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Streamlined Worker Units inside Outer Warehouses */}
            {agents
              .filter((a) => a.id !== 'ultron')
              .map((agent, idx) => {
                const room = rooms.find((r) => r.id === agent.roomId) ?? rooms[0];
                const { px, py } = agentCoords[agent.id] ?? { px: 500, py: 320 };
                const isSelected = agent.id === selectedAgentId;
                const isWorking = !halted && !room.paused && agent.status !== 'holding';
                const style = ACCENT_MAP[room.accent];

                return (
                  <g
                    key={agent.id}
                    transform={`translate(${px}, ${py})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectAgent(agent.id);
                      onSelectRoom(room.id);
                    }}
                    className="cursor-pointer transition-transform duration-700 ease-out"
                  >
                    {isSelected && (
                      <circle
                        cx="0"
                        cy="0"
                        r="13"
                        fill="none"
                        stroke="#22FF7A"
                        strokeWidth="1.4"
                        strokeDasharray="3 2"
                        className={animateMotion ? 'animate-halo' : ''}
                      />
                    )}

                    <g
                      className={isWorking && animateMotion ? 'animate-unit-bob' : ''}
                      style={
                        isWorking && animateMotion
                          ? { animationDelay: `${(idx % 6) * 0.25}s` }
                          : undefined
                      }
                    >
                      <rect
                        x="-6"
                        y="-7"
                        width="12"
                        height="11"
                        rx="2"
                        fill={!isWorking ? '#334155' : '#081810'}
                        stroke={isSelected ? '#22FF7A' : style.stroke}
                        strokeWidth="1.5"
                      />
                      <rect
                        x="-3"
                        y="-3"
                        width="2"
                        height="2"
                        fill={!isWorking ? '#F43F5E' : '#22FF7A'}
                      />
                      <rect
                        x="1"
                        y="-3"
                        width="2"
                        height="2"
                        fill={!isWorking ? '#F43F5E' : '#22FF7A'}
                      />
                      <rect x="-4" y="4" width="8" height="3.5" fill={style.stroke} fillOpacity="0.7" />
                    </g>

                      {/* Clean Cyan Callsign Tag matching Colony AGI screenshot */}
                    <rect
                      x="-21"
                      y="-21"
                      width="42"
                      height="11"
                      rx="2"
                      fill="#04151B"
                      stroke={agent.roomId !== agent.homeRoomId ? '#F59E0B' : '#38BDF8'}
                      strokeOpacity={isSelected ? '1' : '0.75'}
                      strokeWidth="0.9"
                    />
                    <text
                      x="0"
                      y="-13"
                      textAnchor="middle"
                      fill={
                        agent.roomId !== agent.homeRoomId
                          ? '#FBBF24'
                          : isSelected
                            ? '#22FF7A'
                            : '#E0F2FE'
                      }
                      fontSize="7.2"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                    >
                      {agent.name}
                    </text>
                    {agent.roomId !== agent.homeRoomId && (
                      <circle cx="20" cy="-21" r="2.8" fill="#F59E0B" />
                    )}
                  </g>
                );
              })}

            {/* Streamlined Visual Information Packets Flowing Along Pipes */}
            {packets.map((pkt) => {
              const pos = getPacketPosition(pkt);
              const pktStyle = PACKET_STYLE[pkt.packetType];
              const color = pkt.qaVerdict === 'revision' ? '#F43F5E' : pktStyle.color;
              const isFocused = focusedPacket?.id === pkt.id;
              const routeTag =
                pkt.stage === 'to_ultron'
                  ? `${pkt.fromAgentName}→ULTRON`
                  : pkt.stage === 'server_qa'
                    ? `SERVER AI:${pkt.code}`
                    : pkt.stage === 'qa_review'
                      ? `QA:${pkt.code}`
                      : `ULTRON→${pkt.toAgentName}`;

              return (
                <g
                  key={pkt.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onMouseEnter={() => setHoveredPacketId(pkt.id)}
                  onMouseLeave={() => setHoveredPacketId(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPacketId(pkt.id);
                    setSidebarTab('comms');
                  }}
                  className="cursor-pointer"
                >
                  {/* Subtle signal line only for hovered/focused packet */}
                  {isFocused && (
                    <circle
                      cx="0"
                      cy="0"
                      r="13"
                      fill={color}
                      fillOpacity="0.16"
                      stroke={color}
                      strokeWidth="1.2"
                    />
                  )}
                  <rect
                    x="-6"
                    y="-4.5"
                    width="12"
                    height="9"
                    rx="2"
                    fill="#040C07"
                    stroke={color}
                    strokeWidth="1.5"
                  />
                  <line x1="-4" y1="-1.5" x2="0" y2="1.8" stroke={color} strokeWidth="1.1" />
                  <line x1="4" y1="-1.5" x2="0" y2="1.8" stroke={color} strokeWidth="1.1" />
                  {/* Offline (emerald) / Online (cyan) dot */}
                  <circle
                    cx="6"
                    cy="-4.5"
                    r="2.4"
                    fill={pkt.directoryChannel === 'online' ? '#38BDF8' : '#34D399'}
                  />

                  {/* Show crisp label ONLY on the focused/hovered packet to keep the map uncluttered */}
                  {isFocused && (
                    <g transform="translate(0, -14)">
                      <rect
                        x="-52"
                        y="-11"
                        width="104"
                        height="13"
                        rx="2"
                        fill="#040D07"
                        fillOpacity="0.94"
                        stroke={color}
                        strokeWidth="0.9"
                      />
                      <text
                        x="0"
                        y="-2"
                        textAnchor="middle"
                        fill="#D8FBE4"
                        fontSize="7.2"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {routeTag} · {pktStyle.short}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Compact Mini-Map Overlay (Bottom Right) */}
          <div className="hidden sm:block absolute bottom-3 right-3 w-44 border border-[#164429] bg-[#040B06]/95 p-1.5 rounded">
            <div className="flex items-center justify-between text-[9px] font-mono-tabular text-[#6FA883] mb-1">
              <span>MINI-MAP</span>
              <span>PKTS {packets.length}</span>
            </div>
            <svg viewBox="0 0 1000 640" className="w-full h-20 bg-[#020604] border border-[#10301D]">
              {rooms.map((r) => {
                const style = ACCENT_MAP[r.accent];
                const isSel = r.id === selectedRoomId;
                return (
                  <rect
                    key={r.id}
                    x={r.rect.x}
                    y={r.rect.y}
                    width={r.rect.w}
                    height={r.rect.h}
                    rx="12"
                    fill={isSel ? style.stroke : style.fill}
                    fillOpacity={isSel ? 0.38 : 0.85}
                    stroke={style.stroke}
                    strokeWidth={isSel ? 14 : 7}
                    className="cursor-pointer"
                    onClick={() => onSelectRoom(r.id)}
                  />
                );
              })}
              {packets.map((pkt) => {
                const p = getPacketPosition(pkt);
                return (
                  <circle
                    key={`mm-${pkt.id}`}
                    cx={p.x}
                    cy={p.y}
                    r="16"
                    fill={PACKET_STYLE[pkt.packetType].color}
                  />
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Streamlined Right Packet Bus & Sector Sidebar */}
      <aside className="w-full xl:w-88 bg-[#050E08] flex flex-col shrink-0 overflow-y-auto divide-y divide-[#123721]">
        {/* Clean Mode Switch */}
        <div className="p-2.5 grid grid-cols-2 gap-1.5 text-[11px] font-mono-tabular bg-[#040B06]">
          <button
            onClick={() => setSidebarTab('comms')}
            className={`flex items-center justify-center gap-1.5 py-1.5 border cursor-pointer ${
              sidebarTab === 'comms'
                ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-bold'
                : 'border-[#164429] text-[#6FA883] hover:text-[#D8FBE4]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>PACKETS &amp; QA ({packets.length})</span>
          </button>
          <button
            onClick={() => setSidebarTab('sector')}
            className={`flex items-center justify-center gap-1.5 py-1.5 border cursor-pointer ${
              sidebarTab === 'sector'
                ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] font-bold'
                : 'border-[#164429] text-[#6FA883] hover:text-[#D8FBE4]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>SECTOR</span>
          </button>
        </div>

        {sidebarTab === 'comms' ? (
          <>
            {/* Dispatch Worker-to-Worker Packet via Ultron Center */}
            <form onSubmit={handleDispatchSubmit} className="p-3.5 space-y-2 text-xs font-mono-tabular">
              <div className="flex items-center justify-between text-[10px] text-[#6FA883]">
                <span>DISPATCH PACKET</span>
                <span className="text-[#22FF7A]">VIA ULTRON QA</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Sender worker"
                  value={fromAgentId}
                  onChange={(e) => setFromAgentId(e.target.value)}
                  className="w-full bg-[#040B06] border border-[#164429] px-2 py-1 text-[11px] text-[#D8FBE4]"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      FROM: {a.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Target worker"
                  value={toAgentId}
                  onChange={(e) => setToAgentId(e.target.value)}
                  className="w-full bg-[#040B06] border border-[#164429] px-2 py-1 text-[11px] text-[#D8FBE4]"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      TO: {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-12 gap-1.5">
                <select
                  aria-label="Vocabulary verb"
                  value={selectedVerb}
                  onChange={(e) => setSelectedVerb(e.target.value)}
                  className="col-span-7 bg-[#040B06] border border-[#164429] px-2 py-1 text-[11px] text-[#D8FBE4]"
                >
                  {vocabulary.map((v) => (
                    <option key={v.id} value={v.verb}>
                      {v.verb}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Directory channel"
                  value={packetChannel}
                  onChange={(e) => setPacketChannel(e.target.value as 'offline' | 'online')}
                  className="col-span-5 bg-[#040B06] border border-[#164429] px-2 py-1 text-[11px] text-[#34D399]"
                >
                  <option value="offline">OFFLINE DIR</option>
                  <option value="online">{brainConnected ? 'ONLINE DIR' : 'ONLINE STBY'}</option>
                </select>
              </div>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={packetNote}
                  onChange={(e) => setPacketNote(e.target.value)}
                  placeholder="Payload brief..."
                  className="flex-1 bg-[#040B06] border border-[#164429] px-2.5 py-1 text-[11px] text-[#D8FBE4] placeholder-[#4B7A5C]"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  SEND
                </button>
              </div>
            </form>

            {/* Quick Cross-Dept Worker Shifting & Access Shortcuts */}
            <div className="p-3.5 space-y-2 text-[10px] font-mono-tabular">
              <div className="flex items-center justify-between text-[#6FA883]">
                <span>CROSS-DEPT COMPUTE SHIFT</span>
                <span className="text-[#38BDF8]">
                  {brain.constantSync ? `SYNC #${brain.pulseCount}` : 'SYNC PAUSED'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onShiftWorkerAssist('cipher', 'factory2', 'youtube_thumbnails')}
                  className="px-2 py-1 border border-[#E879F9]/55 bg-[#E879F9]/10 text-[#E879F9] hover:bg-[#E879F9]/20 text-left truncate cursor-pointer"
                >
                  CIPHER → YT THUMBS
                </button>
                <button
                  type="button"
                  onClick={() => onShiftWorkerAssist('pixel', 'factory2', 'vibe_code_files')}
                  className="px-2 py-1 border border-[#C084FC]/55 bg-[#C084FC]/10 text-[#C084FC] hover:bg-[#C084FC]/20 text-left truncate cursor-pointer"
                >
                  PIXEL → VIBE FILES
                </button>
                <button
                  type="button"
                  onClick={() => onShiftWorkerAssist('prism', 'factory1', 'etsy_orders')}
                  className="px-2 py-1 border border-[#F59E0B]/55 bg-[#F59E0B]/10 text-[#F59E0B] hover:bg-[#F59E0B]/20 text-left truncate cursor-pointer"
                >
                  PRISM → ETSY ORDERS
                </button>
                <button
                  type="button"
                  onClick={() => onShiftWorkerAssist('muse', 'factory2', 'vibe_code_files')}
                  className="px-2 py-1 border border-[#34D399]/55 bg-[#34D399]/10 text-[#34D399] hover:bg-[#34D399]/20 text-left truncate cursor-pointer"
                >
                  MUSE → VIBE ASSETS
                </button>
              </div>
              {agents.some((a) => a.roomId !== a.homeRoomId) && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {agents
                    .filter((a) => a.roomId !== a.homeRoomId)
                    .map((a) => (
                      <button
                        key={`ret-${a.id}`}
                        type="button"
                        onClick={() => onReturnWorkerHome(a.id)}
                        className="px-1.5 py-0.5 border border-[#F59E0B]/60 bg-[#040B06] text-[#F59E0B] cursor-pointer"
                      >
                        ↩ RETURN {a.name}
                      </button>
                    ))}
                </div>
              )}
            </div>

            {/* In-Flight Packets List & Server AI Verification */}
            <div className="p-3.5 space-y-2 text-xs font-mono-tabular">
              <div className="flex items-center justify-between text-[10px] text-[#6FA883]">
                <span>ORDER &amp; PACKET QUEUE</span>
                <span>{qaStats.relayed} RELAYED</span>
              </div>

              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {packets.length === 0 ? (
                  <div className="border border-[#10301D] bg-[#040B06] p-2.5 text-[11px] text-[#5C9270]">
                    Queue clear — dispatch an order packet or turn on Autopilot.
                  </div>
                ) : (
                  packets.map((pkt) => {
                    const style = PACKET_STYLE[pkt.packetType];
                    const selected = focusedPacket?.id === pkt.id;
                    const accessBadge = pkt.requiredAccess
                      ? ACCESS_GRANT_META[pkt.requiredAccess].short
                      : null;
                    return (
                      <div
                        key={pkt.id}
                        onClick={() => setSelectedPacketId(pkt.id)}
                        className={`border p-2 cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#22FF7A] bg-[#071A0E]'
                            : 'border-[#10301D] bg-[#040B06] hover:border-[#256D43]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold" style={{ color: style.color }}>
                            {pkt.code} · {pkt.verb}
                          </span>
                          <span
                            className={
                              pkt.stage === 'server_qa'
                                ? 'text-[#38BDF8] font-bold'
                                : pkt.directoryChannel === 'online'
                                  ? 'text-[#38BDF8]'
                                  : 'text-[#34D399]'
                            }
                          >
                            {pkt.stage === 'server_qa'
                              ? 'SERVER AI...'
                              : accessBadge ?? pkt.directoryChannel.toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#D8FBE4] mt-0.5">
                          {pkt.fromAgentName} → ULTRON → {pkt.toAgentName}
                        </div>
                        <div className="text-[10px] text-[#87BA98] font-sans truncate">
                          {pkt.summary}
                        </div>

                        {pkt.serverVerification && pkt.serverVerification.status !== 'pending' && (
                          <div className="text-[9.5px] text-[#38BDF8] mt-1 truncate">
                            [{pkt.serverVerification.verifier}
                            {pkt.serverVerification.confidence
                              ? ` · ${pkt.serverVerification.confidence}%`
                              : ''}
                            ] {pkt.serverVerification.notes}
                          </div>
                        )}

                        {pkt.qaVerdict === 'pending' && (
                          <div className="flex gap-1.5 mt-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQaPacketDecision(pkt.id, 'approved');
                              }}
                              className="flex-1 flex items-center justify-center gap-1 py-0.5 border border-[#22FF7A]/70 bg-[#22FF7A]/10 text-[#22FF7A] text-[10px] hover:bg-[#22FF7A]/20 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>VERIFY PASS</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQaPacketDecision(pkt.id, 'revision');
                              }}
                              className="flex-1 flex items-center justify-center gap-1 py-0.5 border border-[#F43F5E]/70 bg-[#F43F5E]/10 text-[#F43F5E] text-[10px] hover:bg-[#F43F5E]/20 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>REVISE</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Selected Sector Summary */}
            <div className="p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono-tabular text-[#6FA883] tracking-wider">
                    SELECTED WAREHOUSE
                  </div>
                  <h2
                    className={`font-display text-base font-bold ${
                      ACCENT_MAP[selectedRoom.accent].text
                    }`}
                  >
                    {selectedRoom.name.toUpperCase()}
                  </h2>
                </div>
                {selectedRoom.hasTerminal && (
                  <button
                    onClick={() => onOpenTerminal(selectedRoom.hasTerminal!)}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono-tabular font-semibold border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 cursor-pointer whitespace-nowrap"
                  >
                    <span>TERMINAL</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-xs text-[#87BA98] mt-1 leading-relaxed">
                {selectedRoom.description}
              </p>
              <div className="mt-2 flex items-center gap-3 text-[11px] font-mono-tabular text-[#6FA883]">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#22FF7A]" />
                  {roomAgents.length} Units
                </span>
                <span>·</span>
                <span>Power {selectedRoom.power.toFixed(2)}×</span>
                <span>·</span>
                <span>Load {selectedRoom.load}%</span>
              </div>
            </div>

            {/* Mission Control Actions */}
            <div className="p-3.5 space-y-2">
              <button
                onClick={() => onSyncRoom(selectedRoom.id)}
                className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-mono-tabular border border-[#164429] bg-[#07150C] text-[#D8FBE4] hover:border-[#22FF7A] cursor-pointer"
              >
                <span>SYNC WITH ULTRON QA</span>
                <RefreshCw className="w-3.5 h-3.5 text-[#22FF7A]" />
              </button>

              <button
                onClick={() => onToggleRoomHold(selectedRoom.id)}
                className={`w-full flex items-center justify-between px-3 py-1.5 text-xs font-mono-tabular border cursor-pointer ${
                  selectedRoom.paused
                    ? 'border-[#22FF7A] bg-[#22FF7A]/10 text-[#22FF7A]'
                    : 'border-[#F59E0B]/60 bg-[#F59E0B]/10 text-[#F59E0B]'
                }`}
              >
                <span>{selectedRoom.paused ? 'RESUME WAREHOUSE' : 'HOLD WAREHOUSE'}</span>
                {selectedRoom.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>

              <div className="pt-1">
                <div className="text-[10px] font-mono-tabular text-[#6FA883] mb-1">
                  MOVE {selectedAgent.name} TO WAREHOUSE
                </div>
                <div className="flex gap-2">
                  <select
                    value={targetRoom}
                    onChange={(e) => setTargetRoom(e.target.value as RoomId)}
                    className="flex-1 bg-[#07150C] border border-[#164429] px-2 py-1.5 text-xs font-mono-tabular text-[#D8FBE4]"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => onReassignAgent(selectedAgent.id, targetRoom)}
                    className="px-3 py-1.5 text-xs font-mono-tabular font-semibold border border-[#22FF7A]/70 bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 cursor-pointer whitespace-nowrap"
                  >
                    MOVE
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Operations Feed */}
        <div className="p-3.5">
          <div className="text-[10px] font-mono-tabular tracking-wider text-[#6FA883] mb-2">
            OPERATIONS FEED
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {logs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="border border-[#10301D] bg-[#040B06] p-2 text-[11px] font-mono-tabular"
              >
                <div className="flex items-center justify-between text-[#5C9270]">
                  <span className="text-[#22FF7A] font-semibold">{log.agent}</span>
                  <span>{log.timestamp}</span>
                </div>
                <p className="text-[#C6F6D5] mt-0.5 font-sans leading-snug">{log.message}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Shift Objectives */}
        <div className="p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10px] font-mono-tabular tracking-wider text-[#6FA883]">
              SHIFT OBJECTIVES ({objectives.length})
            </span>
            {onClearCompletedObjectives &&
              objectives.some((o) => o.done || o.status === 'completed') && (
                <button
                  type="button"
                  onClick={onClearCompletedObjectives}
                  className="px-1.5 py-0.5 border border-[#22FF7A]/50 bg-[#22FF7A]/10 text-[9px] font-mono-tabular text-[#22FF7A] hover:bg-[#22FF7A]/20 cursor-pointer whitespace-nowrap"
                >
                  CLEAR DONE (
                  {objectives.filter((o) => o.done || o.status === 'completed').length})
                </button>
              )}
          </div>
          <div className="space-y-1">
            {objectives.length === 0 ? (
              <div className="text-[11px] font-mono-tabular text-[#5C9270] py-1">
                All objectives cleared.
              </div>
            ) : (
              objectives.map((obj) => (
                <div key={obj.id} className="flex items-start justify-between gap-1.5 group">
                  <button
                    onClick={() => onToggleObjective(obj.id)}
                    className="flex-1 flex items-start gap-2 text-left text-xs py-0.5 hover:text-[#22FF7A] cursor-pointer min-w-0"
                  >
                    {obj.done ? (
                      <CheckSquare className="w-3.5 h-3.5 text-[#22FF7A] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-[#5C9270] shrink-0 mt-0.5" />
                    )}
                    <span
                      className={
                        obj.done
                          ? 'line-through text-[#5C9270] break-words'
                          : 'text-[#C6F6D5] break-words'
                      }
                    >
                      {obj.label}
                    </span>
                  </button>
                  {onDeleteObjective && (
                    <button
                      type="button"
                      onClick={() => onDeleteObjective(obj.id)}
                      title="Delete task"
                      aria-label={`Delete ${obj.label}`}
                      className="p-0.5 text-[#5C9270] hover:text-[#F43F5E] shrink-0 mt-0.5 opacity-60 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Embedded Ultron Direction Chatbox */}
        <div className="mt-auto">
          <UltronChatBox
            variant="embedded"
            messages={chatMessages}
            brain={brain}
            deviceNet={deviceNet}
            sending={chatSending}
            halted={halted}
            predictedNext={predictedNext}
            onPredictInput={onPredictInput}
            onSendDirection={onRunCommand}
            onClearChat={onClearChat}
            onExpandDrawer={onExpandChatDrawer}
          />
        </div>
      </aside>
    </div>
  );
};
