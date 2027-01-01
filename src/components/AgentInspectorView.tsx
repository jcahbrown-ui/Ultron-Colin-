import React, { useState } from 'react';
import {
  ArrowUpRight,
  Cpu,
  Gauge,
  Pause,
  Play,
  Save,
  ShieldCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { Agent, Room, RoomId, WorkerAccessKey } from '../types/os';
import { ACCESS_GRANT_META } from '../utils/directoryBus';

interface AgentInspectorViewProps {
  agent: Agent;
  rooms: Room[];
  onUpdateAgent: (agentId: string, patch: Partial<Agent>) => void;
  onJumpToRoom: (roomId: RoomId) => void;
  onSetRoomPower: (roomId: RoomId, power: number) => void;
  onHireAgent: (roomId: RoomId, customName?: string) => void;
  onReleaseAgent: (agentId: string) => void;
  onShiftWorkerAssist: (agentId: string, targetRoomId: RoomId, grantAccess?: WorkerAccessKey) => void;
  onReturnWorkerHome: (agentId: string) => void;
  onSendPacketToUltron: (agent: Agent) => void;
}

const MODELS = ['GPT 5.4', 'GPT-Images-2', 'Claude 4.5', 'Gemini 2.5 Pro'];

const SUBSYSTEMS = [
  { id: 'core', label: 'NEURAL KERNEL', x: 150, y: 72, detail: 'Primary reasoning loop & context memory bus.' },
  { id: 'chest', label: 'ORCHESTRATION BUS', x: 150, y: 155, detail: 'Routes tasks across Factory 1, Factory 2, and Research.' },
  { id: 'arm', label: 'COMMERCE BRIDGE', x: 222, y: 185, detail: 'Printify, Etsy Shop API, and Fiverr delivery hooks.' },
  { id: 'legs', label: 'AUTONOMY SERVOS', x: 150, y: 295, detail: 'Execution scheduler & rate-limit protection guard.' },
];

export const AgentInspectorView: React.FC<AgentInspectorViewProps> = ({
  agent,
  rooms,
  onUpdateAgent,
  onJumpToRoom,
  onSetRoomPower,
  onHireAgent,
  onReleaseAgent,
  onShiftWorkerAssist,
  onReturnWorkerHome,
  onSendPacketToUltron,
}) => {
  const [directiveDraft, setDirectiveDraft] = useState(agent.directive);
  const [activeSubsystem, setActiveSubsystem] = useState(SUBSYSTEMS[0].id);
  const [hireRoom, setHireRoom] = useState<RoomId>(agent.roomId);
  const [hireName, setHireName] = useState('');

  React.useEffect(() => {
    setDirectiveDraft(agent.directive);
    setHireRoom(agent.roomId);
  }, [agent.id, agent.directive, agent.roomId]);

  const currentSubsystem = SUBSYSTEMS.find((s) => s.id === activeSubsystem) ?? SUBSYSTEMS[0];

  return (
    <div className="flex-1 overflow-y-auto p-5 crt-grid">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left/Center Dossier Column */}
          <div className="lg:col-span-7 border border-[#164429] bg-[#06120A]/95 p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-start justify-between gap-4 border-b border-[#164429] pb-4">
                <div>
                  <div className="text-[11px] font-mono-tabular tracking-[0.14em] text-[#6FA883]">
                    SYSTEM COMMAND · AGENT DOSSIER
                  </div>
                  <div className="flex items-baseline gap-3 mt-1">
                    <h1 className="font-display text-3xl font-bold tracking-[0.08em] text-[#22FF7A]">
                      {agent.name}
                    </h1>
                    <span className="text-xs font-mono-tabular font-bold text-[#F59E0B]">
                      LV {agent.lv} · {agent.xp} XP
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() =>
                      onUpdateAgent(agent.id, {
                        status: agent.status === 'holding' ? 'working' : 'holding',
                      })
                    }
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular border transition-colors cursor-pointer whitespace-nowrap ${
                      agent.status === 'holding'
                        ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A]'
                        : 'border-[#F59E0B]/60 bg-[#F59E0B]/10 text-[#F59E0B]'
                    }`}
                  >
                    {agent.status === 'holding' ? (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>RESUME UNIT</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>HOLD UNIT</span>
                      </>
                    )}
                  </button>

                  {agent.id !== 'ultron' && (
                    <button
                      onClick={() => onReleaseAgent(agent.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular border border-[#F43F5E]/60 bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E]/20 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>RELEASE</span>
                    </button>
                  )}

                  <button
                    onClick={() => onJumpToRoom(agent.roomId)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular border border-[#22FF7A]/50 bg-[#0A2213] text-[#D8FBE4] hover:border-[#22FF7A] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>ENTER SECTOR</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Structured Spec Table */}
              <dl className="mt-4 divide-y divide-[#10301D] border border-[#123721] bg-[#040B06] text-xs font-mono-tabular">
                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">AGENT CLASS</dt>
                  <dd className="col-span-8 text-[#D8FBE4] font-semibold">{agent.roleClass}</dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">SPECIALTY GENRES</dt>
                  <dd className="col-span-8 text-[#A3D9B5]">{agent.genres.join(' · ')}</dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">MODEL TIER</dt>
                  <dd className="col-span-8 flex flex-wrap gap-1.5">
                    {MODELS.map((m) => (
                      <button
                        key={m}
                        onClick={() => onUpdateAgent(agent.id, { model: m })}
                        className={`px-2 py-0.5 border text-[11px] transition-colors cursor-pointer ${
                          agent.model === m
                            ? 'border-[#22FF7A] bg-[#22FF7A]/20 text-[#22FF7A] font-semibold'
                            : 'border-[#164429] text-[#6FA883] hover:text-[#D8FBE4]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">ASSIGNED SECTOR</dt>
                  <dd className="col-span-8">
                    <select
                      value={agent.roomId}
                      onChange={(e) => {
                        const nextRoomId = e.target.value as RoomId;
                        const found = rooms.find((r) => r.id === nextRoomId);
                        if (found) {
                          onUpdateAgent(agent.id, {
                            roomId: found.id,
                            roomLabel: found.name,
                            thought: `Relocated to ${found.name}`,
                          });
                        }
                      }}
                      className="bg-[#07150C] border border-[#164429] px-2.5 py-1 text-xs text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                    >
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">DEPT ACCESS GRANTS</dt>
                  <dd className="col-span-8 flex flex-wrap gap-1.5">
                    {(Object.keys(ACCESS_GRANT_META) as WorkerAccessKey[]).map((key) => {
                      const meta = ACCESS_GRANT_META[key];
                      const active = agent.accessGrants.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          title={meta.label}
                          onClick={() => {
                            const nextGrants = active
                              ? agent.accessGrants.filter((g) => g !== key)
                              : [...agent.accessGrants, key];
                            onUpdateAgent(agent.id, { accessGrants: nextGrants });
                          }}
                          className="px-2 py-0.5 border text-[10px] font-semibold cursor-pointer transition-opacity"
                          style={{
                            borderColor: active ? meta.color : '#164429',
                            backgroundColor: active ? `${meta.color}22` : '#040B06',
                            color: active ? meta.color : '#5C9270',
                          }}
                        >
                          {active ? '✓ ' : '+ '}
                          {meta.short}
                        </button>
                      );
                    })}
                  </dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">CROSS-DEPT ASSIST</dt>
                  <dd className="col-span-8 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#D8FBE4]">
                      {agent.assistingRoomId
                        ? `Assisting ${agent.assistingRoomId.toUpperCase()} (${agent.computePower.toFixed(2)}×)`
                        : `Home: ${agent.homeRoomId.toUpperCase()} (${agent.computePower.toFixed(2)}×)`}
                    </span>
                    {agent.id !== 'ultron' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onShiftWorkerAssist(agent.id, 'factory1', 'etsy_orders')}
                          className="px-2 py-0.5 border border-[#F59E0B]/70 bg-[#F59E0B]/10 text-[#F59E0B] text-[10px] hover:bg-[#F59E0B]/20 cursor-pointer"
                        >
                          ASSIST ETSY ORDERS
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onShiftWorkerAssist(agent.id, 'factory2', 'youtube_thumbnails')
                          }
                          className="px-2 py-0.5 border border-[#E879F9]/70 bg-[#E879F9]/10 text-[#E879F9] text-[10px] hover:bg-[#E879F9]/20 cursor-pointer"
                        >
                          ASSIST YT THUMBS
                        </button>
                        <button
                          type="button"
                          onClick={() => onShiftWorkerAssist(agent.id, 'factory2', 'vibe_code_files')}
                          className="px-2 py-0.5 border border-[#C084FC]/70 bg-[#C084FC]/10 text-[#C084FC] text-[10px] hover:bg-[#C084FC]/20 cursor-pointer"
                        >
                          ASSIST VIBE FILES
                        </button>
                        {agent.roomId !== agent.homeRoomId && (
                          <button
                            type="button"
                            onClick={() => onReturnWorkerHome(agent.id)}
                            className="px-2 py-0.5 border border-[#34D399]/70 bg-[#34D399]/10 text-[#34D399] text-[10px] cursor-pointer"
                          >
                            RETURN HOME
                          </button>
                        )}
                      </>
                    )}
                  </dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">DIRECTORY ACCESS</dt>
                  <dd className="col-span-8 flex flex-wrap items-center gap-1.5">
                    {(['offline', 'both', 'online'] as const).map((sc) => (
                      <button
                        key={sc}
                        onClick={() => onUpdateAgent(agent.id, { directoryScope: sc })}
                        className={`px-2 py-0.5 border text-[10px] uppercase cursor-pointer ${
                          agent.directoryScope === sc
                            ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399] font-semibold'
                            : 'border-[#164429] text-[#6FA883]'
                        }`}
                      >
                        {sc === 'both' ? 'OFFLINE + ONLINE' : sc}
                      </button>
                    ))}
                  </dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">VOCABULARY VERBS</dt>
                  <dd className="col-span-8 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#38BDF8] text-[11px]">
                      {agent.vocabularyTags.join(' · ')}
                    </span>
                    {agent.id !== 'ultron' && (
                      <button
                        onClick={() => onSendPacketToUltron(agent)}
                        className="px-2 py-0.5 border border-[#22FF7A]/70 bg-[#22FF7A]/10 text-[#22FF7A] text-[10px] hover:bg-[#22FF7A]/20 cursor-pointer"
                      >
                        PACKET → ULTRON QA
                      </button>
                    )}
                  </dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3">
                  <dt className="col-span-4 text-[#6FA883]">MAIN FUNCTION</dt>
                  <dd className="col-span-8 text-[#C6F6D5] leading-relaxed">{agent.coreFunction}</dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3">
                  <dt className="col-span-4 text-[#6FA883]">PRIORITY GUARD</dt>
                  <dd className="col-span-8 text-[#C6F6D5] leading-relaxed">{agent.priorityRule}</dd>
                </div>

                <div className="grid grid-cols-12 px-3.5 py-2.5 gap-3 items-center">
                  <dt className="col-span-4 text-[#6FA883]">LIVE TELEMETRY</dt>
                  <dd className="col-span-8 flex items-center gap-3">
                    <div className="flex-1 h-2 bg-[#0A1F12] border border-[#164429] overflow-hidden">
                      <div
                        className="h-full bg-[#22FF7A] transition-all duration-300"
                        style={{ width: `${agent.progress}%` }}
                      />
                    </div>
                    <span className="text-[#22FF7A] font-semibold">{agent.progress}%</span>
                  </dd>
                </div>
              </dl>
            </div>

            {/* Editable Directive */}
            <div className="border-t border-[#164429] pt-4">
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="agent-directive"
                  className="text-xs font-mono-tabular tracking-wider text-[#6FA883]"
                >
                  ACTIVE SYSTEM DIRECTIVE
                </label>
                <button
                  onClick={() => onUpdateAgent(agent.id, { directive: directiveDraft })}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tabular border border-[#22FF7A]/60 bg-[#22FF7A]/10 text-[#22FF7A] hover:bg-[#22FF7A]/20 transition-colors cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  <span>APPLY DIRECTIVE</span>
                </button>
              </div>
              <textarea
                id="agent-directive"
                rows={3}
                value={directiveDraft}
                onChange={(e) => setDirectiveDraft(e.target.value)}
                className="w-full bg-[#040B06] border border-[#164429] p-3 text-sm text-[#D8FBE4] leading-relaxed focus:outline-none focus:border-[#22FF7A]"
              />
            </div>
          </div>

          {/* Right Column: Cybernetic Wireframe Chassis Schematic */}
          <div className="lg:col-span-5 border border-[#164429] bg-[#06120A]/95 p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-[#164429] pb-3">
              <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#6FA883]">
                <Cpu className="w-4 h-4 text-[#22FF7A]" />
                <span>CHASSIS WIREFRAME · {agent.name}</span>
              </div>
              <span className="text-xs font-mono-tabular text-[#22FF7A]">
                {agent.status.toUpperCase()}
              </span>
            </div>

            <div className="relative flex-1 flex items-center justify-center py-4">
              <svg
                viewBox="0 0 300 380"
                className="w-full max-w-[280px] h-auto drop-shadow-[0_0_12px_rgba(34,255,122,0.2)]"
                role="img"
                aria-label={`Wireframe schematic for ${agent.name}`}
              >
                <circle
                  cx="150"
                  cy="170"
                  r="128"
                  fill="none"
                  stroke="#164429"
                  strokeDasharray="4 4"
                />
                <circle cx="150" cy="170" r="88" fill="none" stroke="#10301D" />
                <line x1="20" y1="170" x2="280" y2="170" stroke="#10301D" />
                <line x1="150" y1="20" x2="150" y2="360" stroke="#10301D" />

                {/* Cybernetic Head */}
                <polygon
                  points="132,36 168,36 176,56 170,84 150,94 130,84 124,56"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.5"
                />
                <polygon points="135,58 147,62 145,67 134,64" fill="#22FF7A" />
                <polygon points="165,58 153,62 155,67 166,64" fill="#22FF7A" />
                <path d="M138,76 L162,76" stroke="#22FF7A" strokeWidth="1.2" />

                {/* Shoulders & Armor Collar */}
                <polygon
                  points="115,96 185,96 226,118 212,146 184,132 116,132 88,146 74,118"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.5"
                />

                {/* Torso & Core Reactor */}
                <polygon
                  points="116,132 184,132 174,218 126,218"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.5"
                />
                <polygon
                  points="150,144 166,158 150,174 134,158"
                  fill="#22FF7A"
                  fillOpacity="0.25"
                  stroke="#22FF7A"
                  strokeWidth="1.5"
                />
                <line x1="126" y1="184" x2="174" y2="184" stroke="#22FF7A" strokeOpacity="0.5" />
                <line x1="130" y1="198" x2="170" y2="198" stroke="#22FF7A" strokeOpacity="0.5" />

                {/* Left & Right Arms */}
                <polygon
                  points="88,146 108,148 96,216 74,212"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.3"
                />
                <polygon
                  points="74,216 96,218 88,266 68,262"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.3"
                />
                <polygon
                  points="212,146 192,148 204,216 226,212"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.3"
                />
                <polygon
                  points="226,216 204,218 212,266 232,262"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.3"
                />

                {/* Pelvis & Legs */}
                <polygon
                  points="126,218 174,218 180,248 150,256 120,248"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.4"
                />
                <polygon
                  points="120,250 144,256 138,342 112,342"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.4"
                />
                <polygon
                  points="180,250 156,256 162,342 188,342"
                  fill="#071B0E"
                  stroke="#22FF7A"
                  strokeWidth="1.4"
                />

                {SUBSYSTEMS.map((sub) => {
                  const selected = sub.id === activeSubsystem;
                  return (
                    <g
                      key={sub.id}
                      onClick={() => setActiveSubsystem(sub.id)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={sub.x}
                        cy={sub.y}
                        r={selected ? 11 : 7}
                        fill={selected ? 'rgba(34,255,122,0.28)' : 'rgba(34,255,122,0.1)'}
                        stroke="#22FF7A"
                        strokeWidth={selected ? 2 : 1}
                      />
                      <circle cx={sub.x} cy={sub.y} r="3" fill="#22FF7A" />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="border border-[#123721] bg-[#040B06] p-3 text-xs font-mono-tabular">
              <div className="flex items-center justify-between text-[#22FF7A] font-semibold">
                <span>{currentSubsystem.label}</span>
                <span>NOMINAL</span>
              </div>
              <p className="text-[#87BA98] mt-1 font-sans">{currentSubsystem.detail}</p>
            </div>
          </div>
        </div>

        {/* Colony AGI Controls: Department Power Sliders, Crew Hiring & Three Laws */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Department Power Allocation */}
          <div className="lg:col-span-5 border border-[#164429] bg-[#06120A]/95 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#164429] pb-2">
              <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#22FF7A] font-semibold">
                <Gauge className="w-4 h-4" />
                <span>DEPARTMENT POWER MULTIPLIERS</span>
              </div>
              <span className="text-[10px] font-mono-tabular text-[#6FA883]">0.25× – 3.00×</span>
            </div>

            <div className="space-y-2.5 text-xs font-mono-tabular">
              {rooms
                .filter((r) => r.id !== 'bridge')
                .map((room) => (
                  <div
                    key={room.id}
                    className="border border-[#123721] bg-[#040B06] px-3 py-2 flex items-center gap-3"
                  >
                    <span className="w-36 truncate text-[#D8FBE4]">{room.name}</span>
                    <input
                      type="range"
                      min="0.25"
                      max="3"
                      step="0.25"
                      value={room.power}
                      onChange={(e) => onSetRoomPower(room.id, parseFloat(e.target.value))}
                      className="flex-1 accent-[#22FF7A] cursor-pointer"
                    />
                    <span className="w-12 text-right font-bold text-[#22FF7A]">
                      {room.power.toFixed(2)}×
                    </span>
                  </div>
                ))}
            </div>
          </div>

          {/* Hire New Crew Member */}
          <div className="lg:col-span-4 border border-[#164429] bg-[#06120A]/95 p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-[#164429] pb-2 text-xs font-mono-tabular text-[#38BDF8] font-semibold">
              <UserPlus className="w-4 h-4" />
              <span>HIRE SPECIALIST WORKER</span>
            </div>

            <div className="space-y-2.5 text-xs font-mono-tabular">
              <div>
                <label className="block text-[10px] text-[#6FA883] mb-1">TARGET BAY</label>
                <select
                  value={hireRoom}
                  onChange={(e) => setHireRoom(e.target.value as RoomId)}
                  className="w-full bg-[#040B06] border border-[#164429] px-2.5 py-2 text-[#D8FBE4] focus:outline-none focus:border-[#38BDF8]"
                >
                  {rooms
                    .filter((r) => r.id !== 'bridge')
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-[#6FA883] mb-1">
                  CALLSIGN (BLANK = AUTO-PICK)
                </label>
                <input
                  type="text"
                  value={hireName}
                  onChange={(e) => setHireName(e.target.value)}
                  placeholder="e.g. SHERLOCK, NEO, MOZART..."
                  className="w-full bg-[#040B06] border border-[#164429] px-2.5 py-2 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <button
                onClick={() => {
                  onHireAgent(hireRoom, hireName.trim() || undefined);
                  setHireName('');
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 font-semibold cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>COMMISSION WORKER TO BAY</span>
              </button>
            </div>
          </div>

          {/* Three Laws of Robotics Safeguard */}
          <div className="lg:col-span-3 border border-[#164429] bg-[#06120A]/95 p-4 space-y-2.5">
            <div className="flex items-center gap-2 border-b border-[#164429] pb-2 text-xs font-mono-tabular text-[#F59E0B] font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>THREE LAWS KERNEL</span>
            </div>
            <ol className="space-y-2 text-[11px] text-[#C6F6D5] leading-snug list-decimal list-inside">
              <li>
                <span className="text-[#22FF7A] font-semibold">First Law:</span> Never harm the
                operator or permit non-compliant IP/financial risk.
              </li>
              <li>
                <span className="text-[#22FF7A] font-semibold">Second Law:</span> Obey all
                operator commands &amp; STOP ALL halts instantly unless conflicting with Law 1.
              </li>
              <li>
                <span className="text-[#22FF7A] font-semibold">Third Law:</span> Protect station
                uptime, research memory, and Library deliverables.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
