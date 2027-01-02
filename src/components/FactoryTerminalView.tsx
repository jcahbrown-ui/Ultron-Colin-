import React, { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Edit3,
  Gamepad2,
  Image as ImageIcon,
  Layers,
  Lock,
  Music,
  Package,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Agent,
  DepartmentSlotState,
  DesignCard,
  EtsyStore,
  InternalEngineId,
  LibraryItem,
  MechanicSpec,
  OutputChannel,
  ResearchFile,
  RoomId,
  SourceLicenseTag,
  VibeBotPacket,
  VibeCoderBot,
  VibePacketTemplateKind,
  WorkerAccessKey,
} from '../types/os';
import { ACCESS_GRANT_META, findEligibleCrossDeptHelpers } from '../utils/directoryBus';
import { DEPARTMENT_PROFILES } from '../utils/departmentProfiles';
import { PodArtwork } from './PodArtwork';
import { VibeCodingBotDeck } from './VibeCodingBotDeck';
import { MechanicHarvesterPanel } from './MechanicHarvesterPanel';

export type GeneratorKind = 'sprite' | 'thumbnail' | 'loop' | 'sfx' | 'game';

interface FactoryTerminalViewProps {
  mode: 'factory1' | 'factory2';
  etsyStores: EtsyStore[];
  activeEtsyStoreId: EtsyStore['id'];
  outputChannels: OutputChannel[];
  activeOutputChannelId: OutputChannel['id'];
  agents: Agent[];
  latestBuiltItem: LibraryItem | null;
  isPaused: boolean;
  onBackToMap: () => void;
  onOpenLibrary: () => void;
  onSelectEtsyStore: (id: EtsyStore['id']) => void;
  onSelectOutputChannel: (id: OutputChannel['id']) => void;
  onToggleHold: () => void;
  onBoost: () => void;
  onReroll: () => void;
  onUpdatePrompt: (prompt: string) => void;
  onPublishDesign: (design: DesignCard) => void;
  onShiftWorkerAssist: (agentId: string, targetRoomId: RoomId, grantAccess: WorkerAccessKey) => void;
  onReturnWorkerHome: (agentId: string) => void;
  onRunGenerator: (kind: GeneratorKind, brief: string, variant?: string) => Promise<void>;
  vibeBots?: VibeCoderBot[];
  vibePackets?: VibeBotPacket[];
  onToggleVibeBotAuto?: (botId: string) => void;
  onBuildVibePacket?: (botId: string, templateKind?: VibePacketTemplateKind, customTitle?: string) => void;
  onScreenVibePacket?: (packetId: string, reviewerName: string) => void;
  onUpdateVibePacket?: (packetId: string, title: string, codeSnippet: string, editorName: string) => void;
  onApproveVibePacket?: (packetId: string, reviewerName: string) => void;
  onPushVibePacketToQa?: (packetId: string, reviewerName: string) => void;
  onSendVibePacketToSale?: (packetId: string, reviewerName: string) => void;
  onDeleteVibePacket?: (packetId: string) => void;
  activeSlot?: DepartmentSlotState;
  onOpenDepartmentSwitcher?: () => void;
  mechanicSpecs?: MechanicSpec[];
  researchFiles?: ResearchFile[];
  onDistillManualMechanic?: (params: {
    title: string;
    sourceOrigin: string;
    sourceFileName: string;
    rawText: string;
    licenseTag: SourceLicenseTag;
    targetEngine: InternalEngineId;
  }) => { ok: boolean; error?: string };
  onDistillResearchMechanic?: (file: ResearchFile) => { ok: boolean; error?: string };
  onSynthesizeMechanicPacket?: (specId: string) => void;
  onBuildAssetFromMechanic?: (spec: MechanicSpec) => Promise<void>;
  onDeleteMechanicSpec?: (specId: string) => void;
}

export const FactoryTerminalView: React.FC<FactoryTerminalViewProps> = ({
  mode,
  etsyStores,
  activeEtsyStoreId,
  outputChannels,
  activeOutputChannelId,
  agents,
  latestBuiltItem,
  isPaused,
  onBackToMap,
  onOpenLibrary,
  onSelectEtsyStore,
  onSelectOutputChannel,
  onToggleHold,
  onBoost,
  onReroll,
  onUpdatePrompt,
  onPublishDesign,
  onShiftWorkerAssist,
  onReturnWorkerHome,
  onRunGenerator,
  vibeBots,
  vibePackets,
  onToggleVibeBotAuto,
  onBuildVibePacket,
  onScreenVibePacket,
  onUpdateVibePacket,
  onApproveVibePacket,
  onPushVibePacketToQa,
  onSendVibePacketToSale,
  onDeleteVibePacket,
  activeSlot,
  onOpenDepartmentSwitcher,
  mechanicSpecs,
  researchFiles,
  onDistillManualMechanic,
  onDistillResearchMechanic,
  onSynthesizeMechanicPacket,
  onBuildAssetFromMechanic,
  onDeleteMechanicSpec,
}) => {
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [showModifyModal, setShowModifyModal] = useState(false);
  const [selectedDesign, setSelectedDesign] = useState<DesignCard | null>(null);
  const [promptDraft, setPromptDraft] = useState('');
  const [buildBrief, setBuildBrief] = useState('');
  const [buildKind, setBuildKind] = useState<GeneratorKind>(
    mode === 'factory1' ? 'thumbnail' : 'sprite'
  );
  const [buildVariant, setBuildVariant] = useState('neon');
  const [building, setBuilding] = useState(false);

  const isFactory1 = mode === 'factory1';
  const activeStore = etsyStores.find((s) => s.id === activeEtsyStoreId) ?? etsyStores[0];
  const activeChannel =
    outputChannels.find((c) => c.id === activeOutputChannelId) ?? outputChannels[0];

  const totalRevenue = isFactory1
    ? etsyStores.reduce((s, item) => s + item.revenue, 0)
    : outputChannels.reduce((s, item) => s + item.revenue, 0);

  const totalOrders = isFactory1
    ? etsyStores.reduce((s, item) => s + item.orders, 0)
    : outputChannels.reduce((s, item) => s + item.orders, 0);

  const targetRoomId: RoomId = isFactory1 ? 'factory1' : 'factory2';
  const requiredAccess: WorkerAccessKey = isFactory1
    ? 'etsy_orders'
    : activeChannel.id === 'software' || activeChannel.id === 'assets'
      ? 'vibe_code_files'
      : 'youtube_thumbnails';

  const crewAgents = agents.filter(
    (a) => a.roomId === targetRoomId || a.assistingRoomId === targetRoomId
  );
  const crossDeptPool = findEligibleCrossDeptHelpers(agents, requiredAccess, targetRoomId).slice(
    0,
    4
  );
  const combinedCompute = crewAgents.reduce((sum, a) => sum + (a.computePower ?? 1), 0);

  const currentPrompt = isFactory1 ? activeStore.prompt : activeChannel.prompt;
  const currentSteps = isFactory1 ? activeStore.steps : activeChannel.steps;
  const currentDesigns = isFactory1 ? activeStore.designs : activeChannel.designs;

  const formatMoney = (v: number) =>
    v.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    });

  const openModify = () => {
    setPromptDraft(currentPrompt);
    setShowModifyModal(true);
  };

  const handleBuildSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackBrief = isFactory1
      ? `${activeStore.label} Limited Drop`
      : activeChannel.id === 'fiverr'
        ? 'I SURVIVED 72 HOURS'
        : activeChannel.id === 'music'
          ? 'Cyberphosphor Synth Loop'
          : activeChannel.id === 'software'
            ? 'Flappy Neon Drone'
            : 'Cyberpunk Drone Sprite Pack';
    setBuilding(true);
    try {
      await onRunGenerator(buildKind, buildBrief.trim() || fallbackBrief, buildVariant);
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 crt-grid">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Top Terminal Header */}
        <div className="border border-[#164429] bg-[#06120A] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono-tabular tracking-[0.14em] text-[#6FA883]">
                {isFactory1
                  ? 'FACTORY 1 / AUTONOMOUS COMMERCE BAY'
                  : 'FACTORY 2 / PRECISION BUSINESS BAY'}
              </div>
              <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-[0.06em] text-[#D8FBE4] mt-0.5">
                {isFactory1 ? 'ETSY PRODUCTION TERMINAL' : 'AUTONOMOUS OUTPUT TERMINAL'}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onOpenLibrary}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono-tabular border border-[#38BDF8]/60 bg-[#38BDF8]/10 text-[#38BDF8] hover:bg-[#38BDF8]/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Package className="w-3.5 h-3.5" />
                <span>PRODUCT LIBRARY</span>
              </button>
              <button
                onClick={onBackToMap}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-mono-tabular border border-[#22FF7A]/60 bg-[#0A2213] text-[#22FF7A] hover:bg-[#22FF7A]/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>MAP</span>
              </button>
            </div>
          </div>

          {/* Active Single-Bay Department Profile Strip */}
          {activeSlot && onOpenDepartmentSwitcher && (
            <div className="mt-3 border border-[#164429] bg-[#040B06] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                <span className="text-[#22FF7A] font-bold">
                  {DEPARTMENT_PROFILES[activeSlot.profileId].shortLabel}
                </span>
                <span className="text-[#87BA98] truncate">
                  {activeSlot.genre.replace(/_/g, ' ')} · {activeSlot.batchScale}× batch
                </span>
                <span className="hidden md:inline text-[#6FA883]">
                  {DEPARTMENT_PROFILES[activeSlot.profileId].outputSpec}
                </span>
                {activeSlot.locked && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] border border-[#F59E0B]/60 text-[#F59E0B]">
                    <Lock className="w-2.5 h-2.5" />
                    <span>PINNED</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenDepartmentSwitcher}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold border border-[#22FF7A]/70 bg-[#22FF7A]/10 text-[#22FF7A] hover:bg-[#22FF7A]/20 transition-colors cursor-pointer shrink-0"
              >
                <Layers className="w-3 h-3" />
                <span>SHIFT BAY</span>
              </button>
            </div>
          )}

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
            <div className="border border-[#123721] bg-[#040B06] px-3.5 py-2.5">
              <div className="text-[10px] font-mono-tabular text-[#6FA883]">REVENUE</div>
              <div className="text-xl lg:text-2xl font-mono-tabular font-bold text-[#D8FBE4] mt-0.5">
                {formatMoney(totalRevenue)}
              </div>
            </div>

            <div className="border border-[#123721] bg-[#040B06] px-3.5 py-2.5">
              <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                {isFactory1 ? 'CONFIDENCE' : 'ORDERS'}
              </div>
              <div className="text-xl lg:text-2xl font-mono-tabular font-bold text-[#22FF7A] mt-0.5">
                {isFactory1 ? '91%' : totalOrders}
              </div>
            </div>

            <div className="border border-[#123721] bg-[#040B06] px-3.5 py-2.5">
              <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                {isFactory1 ? 'ROOM CREW' : 'CONFIDENCE'}
              </div>
              <div className="text-xl lg:text-2xl font-mono-tabular font-bold text-[#D8FBE4] mt-0.5">
                {isFactory1 ? `${crewAgents.length} Agents` : '91%'}
              </div>
            </div>

            <div className="border border-[#123721] bg-[#040B06] px-3.5 py-2.5">
              <div className="text-[10px] font-mono-tabular text-[#6FA883]">ACTIVE WORKFLOWS</div>
              <div className="text-xl lg:text-2xl font-mono-tabular font-bold text-[#F59E0B] mt-0.5">
                {isFactory1 ? '9 Live' : '15 Live'}
              </div>
            </div>
          </div>

          {/* Sub-Store / Channel Selector Tabs */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {isFactory1
              ? etsyStores.map((store) => {
                  const selected = store.id === activeStore.id;
                  return (
                    <button
                      key={store.id}
                      onClick={() => onSelectEtsyStore(store.id)}
                      className={`p-3 text-left border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#22FF7A] bg-[#0B2615]'
                          : 'border-[#123721] bg-[#040B06] hover:border-[#256D43]'
                      }`}
                    >
                      <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                        {store.code}
                      </div>
                      <div className="text-xs font-semibold text-[#D8FBE4] truncate">
                        {store.label}
                      </div>
                      <div className="mt-1 flex items-baseline justify-between font-mono-tabular">
                        <span className="text-sm font-bold text-[#22FF7A]">
                          {formatMoney(store.revenue)}
                        </span>
                        <span className="text-[10px] text-[#6FA883]">{store.orders} ORDERS</span>
                      </div>
                    </button>
                  );
                })
              : outputChannels.map((ch) => {
                  const selected = ch.id === activeChannel.id;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => onSelectOutputChannel(ch.id)}
                      className={`p-2.5 text-left border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#E879F9] bg-[#220926]'
                          : 'border-[#123721] bg-[#040B06] hover:border-[#70277A]'
                      }`}
                    >
                      <div className="text-[10px] font-mono-tabular text-[#A3D9B5]">{ch.code}</div>
                      <div className="text-[11px] font-semibold text-[#D8FBE4] truncate">
                        {ch.label}
                      </div>
                      <div className="mt-1 font-mono-tabular text-xs font-bold text-[#E879F9]">
                        {formatMoney(ch.revenue)}
                      </div>
                    </button>
                  );
                })}
          </div>

          {/* Action Toolbar */}
          <div className="mt-3 pt-3 border-t border-[#123721] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onToggleHold}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular border transition-colors cursor-pointer whitespace-nowrap ${
                  isPaused
                    ? 'border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A]'
                    : 'border-[#F59E0B]/70 bg-[#F59E0B]/10 text-[#F59E0B]'
                }`}
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{isPaused ? 'RESUME' : 'HOLD'}</span>
              </button>

              <button
                onClick={onBoost}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>BOOST CYCLE</span>
              </button>

              <button
                onClick={onReroll}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular border border-[#164429] bg-[#040B06] text-[#D8FBE4] hover:border-[#22FF7A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>REROLL</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAuditModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular border border-[#164429] bg-[#040B06] text-[#D8FBE4] hover:border-[#22FF7A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#22FF7A]" />
                <span>AUDIT STATS</span>
              </button>

              <button
                onClick={openModify}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular border border-[#164429] bg-[#040B06] text-[#D8FBE4] hover:border-[#22FF7A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>MODIFY PROMPT</span>
              </button>
            </div>
          </div>

          {/* Cross-Department Access & Compute Assist Roster */}
          <div className="mt-3 pt-3 border-t border-[#123721] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#6FA883] mr-1">
                {ACCESS_GRANT_META[requiredAccess].short} ACCESS CREW ({combinedCompute.toFixed(1)}× CPU):
              </span>
              {crewAgents.map((w) => {
                const isShifted = w.roomId !== w.homeRoomId || w.assistingRoomId === targetRoomId;
                return (
                  <span
                    key={w.id}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 border ${
                      isShifted
                        ? 'border-[#38BDF8]/70 bg-[#38BDF8]/10 text-[#38BDF8]'
                        : 'border-[#164429] bg-[#040B06] text-[#D8FBE4]'
                    }`}
                  >
                    <span>{w.name}</span>
                    <span className="text-[9px] opacity-80">{w.computePower.toFixed(1)}×</span>
                    {w.roomId !== w.homeRoomId && (
                      <button
                        type="button"
                        onClick={() => onReturnWorkerHome(w.id)}
                        className="ml-0.5 text-[9px] text-[#F59E0B] hover:underline cursor-pointer"
                        title="Return worker to home department"
                      >
                        ↩
                      </button>
                    )}
                  </span>
                );
              })}
            </div>

            {crossDeptPool.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[#6FA883]">SHIFT CROSS-DEPT:</span>
                {crossDeptPool.map((helper) => (
                  <button
                    key={helper.id}
                    type="button"
                    onClick={() => onShiftWorkerAssist(helper.id, targetRoomId, requiredAccess)}
                    className="px-2 py-0.5 border border-[#22FF7A]/60 bg-[#22FF7A]/10 text-[#22FF7A] hover:bg-[#22FF7A]/20 text-[10px] cursor-pointer"
                    title={`Shift ${helper.name} from ${helper.roomLabel} with ${ACCESS_GRANT_META[requiredAccess].label}`}
                  >
                    + {helper.name} ({helper.homeRoomId.toUpperCase()})
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Live Colony AGI Build Studio */}
        <div className="border border-[#164429] bg-[#06120A] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#123721] pb-2">
            <div className="flex items-center gap-2 text-xs font-mono-tabular font-semibold text-[#22FF7A]">
              <Sparkles className="w-4 h-4" />
              <span>LIVE BUILD STUDIO · GENERATE SELLABLE DELIVERABLES TO LIBRARY</span>
            </div>
            <span className="text-[11px] font-mono-tabular text-[#6FA883]">
              LOCAL WEBGL / CANVAS / WEBAUDIO / HTML5 ENGINES
            </span>
          </div>

          <form onSubmit={handleBuildSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 text-xs font-mono-tabular">
            <select
              value={buildKind}
              onChange={(e) => {
                const k = e.target.value as GeneratorKind;
                setBuildKind(k);
                setBuildVariant(
                  k === 'sprite' ? 'creature' : k === 'loop' ? 'epic' : k === 'thumbnail' ? 'neon' : 'arcade'
                );
              }}
              className="lg:col-span-3 bg-[#040B06] border border-[#164429] px-2.5 py-2 text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
            >
              <option value="thumbnail">1280×720 Thumbnail / Poster (PNG)</option>
              <option value="sprite">PixelLab 8-Frame Sprite Sheet (PNG)</option>
              <option value="loop">Chiptune / Synth Music Loop (WAV)</option>
              <option value="sfx">Retro Game SFX Synth (WAV)</option>
              <option value="game">Vibe Coder Playable Game (HTML5)</option>
            </select>

            <input
              type="text"
              value={buildBrief}
              onChange={(e) => setBuildBrief(e.target.value)}
              placeholder={
                buildKind === 'sfx'
                  ? 'e.g. laser pew, coin pickup, jump, explosion...'
                  : buildKind === 'game'
                    ? 'e.g. flappy cyber drone, breakout neon, space shooter...'
                    : 'Enter headline, asset subject, or track title...'
              }
              className="lg:col-span-5 bg-[#040B06] border border-[#164429] px-3 py-2 text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#22FF7A]"
            />

            <select
              value={buildVariant}
              onChange={(e) => setBuildVariant(e.target.value)}
              className="lg:col-span-2 bg-[#040B06] border border-[#164429] px-2.5 py-2 text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
            >
              {buildKind === 'sprite' && (
                <>
                  <option value="creature">Creature</option>
                  <option value="hero">Hero</option>
                  <option value="enemy">Enemy</option>
                  <option value="item">Item</option>
                  <option value="tile">Tileset</option>
                </>
              )}
              {buildKind === 'thumbnail' && (
                <>
                  <option value="neon">Neon Contrast</option>
                  <option value="fire">Fire Red/Gold</option>
                  <option value="cyber">Cyber Magenta</option>
                  <option value="pastel">Pastel Etsy</option>
                  <option value="ice">Ice Blue</option>
                  <option value="forest">Forest</option>
                </>
              )}
              {buildKind === 'loop' && (
                <>
                  <option value="epic">Epic</option>
                  <option value="chill">Chill Lo-Fi</option>
                  <option value="dark">Dark Synth</option>
                  <option value="happy">Upbeat</option>
                  <option value="tense">Tense Boss</option>
                </>
              )}
              {(buildKind === 'sfx' || buildKind === 'game') && (
                <option value="arcade">Auto-Detect Mechanic</option>
              )}
            </select>

            <button
              type="submit"
              disabled={building}
              className="lg:col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 font-semibold cursor-pointer disabled:opacity-50"
            >
              {buildKind === 'loop' || buildKind === 'sfx' ? (
                <Music className="w-3.5 h-3.5" />
              ) : buildKind === 'game' ? (
                <Gamepad2 className="w-3.5 h-3.5" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5" />
              )}
              <span>{building ? 'RENDERING...' : 'BUILD TO LIBRARY'}</span>
            </button>
          </form>

          {latestBuiltItem && (
            <div className="border border-[#123721] bg-[#040B06] p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {latestBuiltItem.kind === 'png' && latestBuiltItem.dataUrl && (
                  <img
                    src={latestBuiltItem.dataUrl}
                    alt={latestBuiltItem.title}
                    className="w-24 h-14 object-contain border border-[#164429] bg-black [image-rendering:pixelated]"
                  />
                )}
                {latestBuiltItem.kind === 'wav' && latestBuiltItem.dataUrl && (
                  <audio controls src={latestBuiltItem.dataUrl} className="h-9 w-60" />
                )}
                <div className="min-w-0 text-xs font-mono-tabular">
                  <div className="text-[#22FF7A] font-bold truncate">
                    LATEST BUILD: {latestBuiltItem.title}
                  </div>
                  <div className="text-[#87BA98] text-[11px]">
                    {latestBuiltItem.agent} · {(latestBuiltItem.bytes / 1024).toFixed(1)} KB · +
                    {latestBuiltItem.xpAwarded} XP
                  </div>
                </div>
              </div>
              <button
                onClick={onOpenLibrary}
                className="px-3 py-1.5 text-[11px] font-mono-tabular border border-[#22FF7A]/70 text-[#22FF7A] hover:bg-[#22FF7A]/15 cursor-pointer"
              >
                INSPECT / EXPORT IN LIBRARY ↗
              </button>
            </div>
          )}
        </div>

        {/* Two-Step License-Quarantined Mechanic Harvester (Factory 2 · Vibe Coding) */}
        {!isFactory1 &&
          mechanicSpecs &&
          researchFiles &&
          onDistillManualMechanic &&
          onDistillResearchMechanic &&
          onSynthesizeMechanicPacket &&
          onBuildAssetFromMechanic &&
          onDeleteMechanicSpec && (
            <MechanicHarvesterPanel
              specs={mechanicSpecs}
              researchFiles={researchFiles}
              onDistillManual={onDistillManualMechanic}
              onDistillResearch={onDistillResearchMechanic}
              onSynthesizePacket={onSynthesizeMechanicPacket}
              onBuildAssetFromSpec={onBuildAssetFromMechanic}
              onDeleteSpec={onDeleteMechanicSpec}
            />
          )}

        {/* Dedicated Local Packet-Programmer Bots — Locked strictly to Vibe Coding (Factory 2) */}
        {!isFactory1 &&
          vibeBots &&
          vibePackets &&
          onToggleVibeBotAuto &&
          onBuildVibePacket &&
          onScreenVibePacket &&
          onUpdateVibePacket &&
          onApproveVibePacket &&
          onPushVibePacketToQa &&
          onSendVibePacketToSale &&
          onDeleteVibePacket && (
            <VibeCodingBotDeck
              bots={vibeBots}
              packets={vibePackets}
              vibeAgents={crewAgents.filter((a) => a.id !== 'ultron')}
              isPaused={isPaused}
              onToggleBotAuto={onToggleVibeBotAuto}
              onBuildPacket={onBuildVibePacket}
              onScreenPacket={onScreenVibePacket}
              onUpdatePacket={onUpdateVibePacket}
              onApprovePacket={onApproveVibePacket}
              onPushPacketToQa={onPushVibePacketToQa}
              onSendPacketToSale={onSendVibePacketToSale}
              onDeletePacket={onDeleteVibePacket}
            />
          )}

        {/* 3-Column Production Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Listing / Order Queue */}
          <div className="lg:col-span-4 border border-[#164429] bg-[#06120A] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#123721] pb-2">
              <span className="text-xs font-mono-tabular font-semibold tracking-wider text-[#6FA883]">
                {isFactory1 ? 'LISTING QUEUE' : 'THUMBNAIL QUEUE'}
              </span>
              <span className="text-[11px] font-mono-tabular text-[#22FF7A]">
                {isFactory1 ? activeStore.code : activeChannel.code}
              </span>
            </div>

            <p className="text-xs text-[#C6F6D5] bg-[#040B06] border border-[#10301D] p-3 leading-relaxed">
              {currentPrompt}
            </p>

            <div className="space-y-2.5">
              {currentSteps.map((step) => (
                <div
                  key={step.id}
                  className="border border-[#123721] bg-[#040B06] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
                    <span className="font-bold text-[#D8FBE4]">
                      {step.index} {step.title}
                    </span>
                    <span
                      className={
                        step.status === 'complete'
                          ? 'text-[#22FF7A]'
                          : step.status === 'active'
                            ? 'text-[#F59E0B]'
                            : 'text-[#5C9270]'
                      }
                    >
                      {step.progress}%
                    </span>
                  </div>
                  <p className="text-[11px] text-[#87BA98] leading-snug">{step.description}</p>
                  <div className="text-[10px] font-mono-tabular text-[#22FF7A] pt-0.5">
                    ACTIVE: {step.activeTag}
                  </div>
                  <div className="w-full h-1 bg-[#0B2214] overflow-hidden">
                    <div
                      className="h-full bg-[#22FF7A] transition-all duration-300"
                      style={{ width: `${step.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Center Column: Generation Window (2x2 Renders) */}
          <div className="lg:col-span-5 border border-[#164429] bg-[#06120A] p-4">
            <div className="flex items-center justify-between border-b border-[#123721] pb-2 mb-3">
              <span className="text-xs font-mono-tabular font-semibold tracking-wider text-[#6FA883]">
                {isFactory1 ? 'GENERATION WINDOW' : 'THUMBNAIL RENDERS'}
              </span>
              <span className="text-[11px] font-mono-tabular text-[#22FF7A]">GPT IMAGES 2</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentDesigns.map((design) => (
                <button
                  key={design.id}
                  onClick={() => setSelectedDesign(design)}
                  className="group border border-[#164429] bg-[#040B06] p-2.5 text-left hover:border-[#22FF7A] transition-colors cursor-pointer flex flex-col"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden border border-[#123721] bg-[#FAF6EE]">
                    <PodArtwork
                      artworkKey={design.artworkKey}
                      className="group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  </div>
                  <div className="mt-2.5">
                    <div className="font-mono-tabular text-xs font-bold text-[#D8FBE4] truncate">
                      {design.title}
                    </div>
                    <div className="text-[11px] text-[#6FA883] truncate mt-0.5">
                      {design.category}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-tabular">
                      <span className="text-[#22FF7A]">{design.confidence}% confidence</span>
                      <span className="text-[#F59E0B]">{design.orders} orders</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Room Crew */}
          <div className="lg:col-span-3 border border-[#164429] bg-[#06120A] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#123721] pb-2">
              <span className="text-xs font-mono-tabular font-semibold tracking-wider text-[#6FA883]">
                {isFactory1 ? 'ROOM CREW' : 'LINKED CREW'}
              </span>
              <span className="text-[11px] font-mono-tabular text-[#22FF7A]">
                {crewAgents.length} UNITS
              </span>
            </div>

            <div className="space-y-2.5">
              {crewAgents.map((agent) => (
                <div
                  key={agent.id}
                  className="border border-[#123721] bg-[#040B06] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between font-mono-tabular">
                    <span className="text-xs font-bold text-[#D8FBE4]">
                      {agent.name}{' '}
                      <span className="text-[10px] text-[#F59E0B]">LV {agent.lv}</span>
                    </span>
                    <span className="text-[11px] text-[#22FF7A]">{agent.progress}%</span>
                  </div>
                  <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                    {agent.roleClass} · {agent.model}
                  </div>
                  <p className="text-[11px] text-[#A3D9B5] leading-snug">{agent.thought}</p>
                  <div className="w-full h-1 bg-[#0B2214] overflow-hidden">
                    <div
                      className="h-full bg-[#22FF7A] transition-all duration-300"
                      style={{ width: `${agent.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Audit Stats Modal (Etsy Stats / Fiverr Order Ledger) */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl border border-[#22FF7A] bg-[#06120A] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#164429] pb-3">
              <div>
                <div className="text-[11px] font-mono-tabular text-[#6FA883]">
                  EXTERNAL STOREFRONT TELEMETRY
                </div>
                <h3 className="font-display text-xl font-bold text-[#D8FBE4]">
                  {isFactory1
                    ? `${activeStore.code} · ${activeStore.label}`
                    : `${activeChannel.code} · ${activeChannel.label}`}
                </h3>
              </div>
              <button
                onClick={() => setShowAuditModal(false)}
                className="p-1.5 border border-[#164429] text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isFactory1 ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
                  <div className="border border-[#123721] bg-[#040B06] p-3">
                    <div className="text-[10px] text-[#6FA883]">VISITS</div>
                    <div className="text-lg font-bold text-[#D8FBE4]">
                      {(activeStore.visits / 1000).toFixed(1)}K
                    </div>
                  </div>
                  <div className="border border-[#123721] bg-[#040B06] p-3">
                    <div className="text-[10px] text-[#6FA883]">ORDERS</div>
                    <div className="text-lg font-bold text-[#D8FBE4]">{activeStore.orders}</div>
                  </div>
                  <div className="border border-[#123721] bg-[#040B06] p-3">
                    <div className="text-[10px] text-[#6FA883]">CONVERSION</div>
                    <div className="text-lg font-bold text-[#F59E0B]">
                      {activeStore.conversionRate}%
                    </div>
                  </div>
                  <div className="border border-[#123721] bg-[#040B06] p-3">
                    <div className="text-[10px] text-[#6FA883]">REVENUE</div>
                    <div className="text-lg font-bold text-[#22FF7A]">
                      {formatMoney(activeStore.revenue)}
                    </div>
                  </div>
                </div>

                {/* Growth Curve SVG */}
                <div className="border border-[#123721] bg-[#040B06] p-4">
                  <div className="text-[11px] font-mono-tabular text-[#6FA883] mb-2">
                    60-DAY REVENUE TRAJECTORY (MAR – MAY 2026)
                  </div>
                  <svg viewBox="0 0 500 120" className="w-full h-28">
                    <polyline
                      fill="none"
                      stroke="#22FF7A"
                      strokeWidth="2.5"
                      points="10,104 80,96 160,82 240,66 320,52 400,32 490,14"
                    />
                    <polygon
                      fill="rgba(34,255,122,0.12)"
                      points="10,115 10,104 80,96 160,82 240,66 320,52 400,32 490,14 490,115"
                    />
                  </svg>
                </div>
              </>
            ) : (
              <div className="border border-[#123721] bg-[#040B06] overflow-x-auto">
                <table className="w-full text-left text-xs font-mono-tabular">
                  <thead className="border-b border-[#123721] text-[#6FA883]">
                    <tr>
                      <th className="px-3 py-2">ORDER DATE</th>
                      <th className="px-3 py-2">DUE ON</th>
                      <th className="px-3 py-2">DELIVERABLE</th>
                      <th className="px-3 py-2 text-right">TOTAL</th>
                      <th className="px-3 py-2 text-right">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#10301D] text-[#D8FBE4]">
                    {[
                      { date: 'May 31', due: 'June 1', item: 'Storm Cabin Thumbnail', total: '$20' },
                      { date: 'May 31', due: 'June 1', item: 'Money Leak Split-Screen', total: '$20' },
                      { date: 'May 31', due: 'June 1', item: '$1 Dinner Challenge', total: '$20' },
                      { date: 'May 31', due: 'June 1', item: 'Subway Secret Vlog', total: '$20' },
                    ].map((row, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2.5">{row.date}</td>
                        <td className="px-3 py-2.5">{row.due}</td>
                        <td className="px-3 py-2.5 font-sans">{row.item}</td>
                        <td className="px-3 py-2.5 text-right text-[#22FF7A]">{row.total}</td>
                        <td className="px-3 py-2.5 text-right text-[#E879F9]">IN PROGRESS</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modify Prompt Modal */}
      {showModifyModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg border border-[#22FF7A] bg-[#06120A] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#164429] pb-3">
              <h3 className="font-display text-lg font-bold text-[#D8FBE4]">
                MODIFY PIPELINE NICHE BRIEF
              </h3>
              <button
                onClick={() => setShowModifyModal(false)}
                className="p-1.5 border border-[#164429] text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={4}
              value={promptDraft}
              onChange={(e) => setPromptDraft(e.target.value)}
              className="w-full bg-[#040B06] border border-[#164429] p-3 text-sm text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowModifyModal(false)}
                className="px-3.5 py-1.5 text-xs font-mono-tabular border border-[#164429] text-[#6FA883] cursor-pointer"
              >
                CANCEL
              </button>
              <button
                onClick={() => {
                  onUpdatePrompt(promptDraft);
                  setShowModifyModal(false);
                }}
                className="px-4 py-1.5 text-xs font-mono-tabular font-semibold border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] cursor-pointer"
              >
                SAVE BRIEF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Design Mockup & Publish Modal */}
      {selectedDesign && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl border border-[#22FF7A] bg-[#06120A] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#164429] pb-3">
              <div>
                <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                  {selectedDesign.category}
                </div>
                <h3 className="font-display text-xl font-bold text-[#D8FBE4]">
                  {selectedDesign.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedDesign(null)}
                className="p-1.5 border border-[#164429] text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="aspect-[4/3] border border-[#164429] bg-[#FAF6EE] p-2">
                <PodArtwork artworkKey={selectedDesign.artworkKey} />
              </div>

              <div className="space-y-3 text-xs font-mono-tabular">
                <div className="border border-[#123721] bg-[#040B06] p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#6FA883]">UNIT PRICE</span>
                    <span className="text-[#D8FBE4] font-bold">
                      {formatMoney(selectedDesign.price)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6FA883]">CONFIDENCE</span>
                    <span className="text-[#22FF7A] font-bold">{selectedDesign.confidence}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6FA883]">ORDERS FULFILLED</span>
                    <span className="text-[#F59E0B] font-bold">{selectedDesign.orders}</span>
                  </div>
                </div>

                <div>
                  <div className="text-[#6FA883] mb-1">SEO LONG-TAIL TAGS</div>
                  <p className="text-[#C6F6D5] font-sans">
                    {selectedDesign.tags.join(' · ')}
                  </p>
                </div>

                <button
                  onClick={() => {
                    onPublishDesign(selectedDesign);
                    setSelectedDesign(null);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 transition-colors cursor-pointer font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>DISPATCH BATCH ORDER (+1 SALE)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
